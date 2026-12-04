import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Flame,
  HelpCircle,
  RefreshCw,
  Search,
  Shuffle,
  Volume2,
  X,
} from 'lucide-react';
import {CURRICULUM_UNITS, VOCAB_ITEMS} from '../data/curriculum';
import {formatVocabFrench} from '../data/vocab/helpers';
import {GenderCode, LearningProgress, VocabItem} from '../types/learning';
import {
  playCorrectSound,
  playHalfMistakeSound,
  playWrongSound,
} from '../utils/sounds';
import {
  AnswerStatus,
  buildWordMaskHint,
  evaluateFrenchAnswer,
  evaluateGermanVocabAnswer,
  speakFrench,
} from '../utils/speech';
import {AccentBar} from './AccentBar';

interface VocabTrainerProps {
  progress: LearningProgress;
  initialUnitId?: string;
  onMarkVocab: (vocabId: string, status: AnswerStatus, xpEarned: number) => void;
  onBonusXp: (xpEarned: number) => void;
}

type VocabMode = 'de_to_fr' | 'fr_to_de' | 'context' | 'sorter' | 'memory' | 'list';
type StatusFilter = 'all' | 'open' | 'weak';

const GENDER_LABEL: Record<GenderCode, string> = {
  m: 'Nomen maskulin (le / un)',
  f: 'Nomen feminin (la / une)',
  pl: 'Nomen Plural (les / des)',
  v: 'Verb',
  expr: 'Ausdruck / Adjektiv',
};

interface MemoryCard {
  uid: string;
  vocabId: string;
  lang: 'fr' | 'de';
  text: string;
}

function buildMemoryDeck(items: VocabItem[]): MemoryCard[] {
  const pool = [...items].sort(() => Math.random() - 0.5).slice(0, 6);
  const cards: MemoryCard[] = [];
  for (const item of pool) {
    cards.push({
      uid: `${item.id}-fr`,
      vocabId: item.id,
      lang: 'fr',
      text: formatVocabFrench(item),
    });
    cards.push({uid: `${item.id}-de`, vocabId: item.id, lang: 'de', text: item.german});
  }
  return cards.sort(() => Math.random() - 0.5);
}

function stripOptionalAnnotations(text: string): string {
  return text
    .replace(/\([^)]*\)/g, '')
    .replace(/\bqn\/qc\b/gi, '')
    .replace(/\.\.\.|…/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildFrenchVocabCandidates(item: VocabItem): string[] {
  const rawList = new Set<string>();
  const articles = item.article
    ? item.article
        .split('/')
        .map((a) => a.trim())
        .filter(Boolean)
    : [];

  const addVariant = (fr: string) => {
    const trimmed = fr.trim();
    if (!trimmed) return;
    rawList.add(trimmed);
    const cleaned = stripOptionalAnnotations(trimmed);
    if (cleaned) rawList.add(cleaned);

    const withoutLeadingArt = trimmed
      .replace(/^(le |la |les |un |une |des |l'|l’)/i, '')
      .trim();
    if (withoutLeadingArt && withoutLeadingArt !== trimmed) {
      rawList.add(withoutLeadingArt);
      const cleanNoArt = stripOptionalAnnotations(withoutLeadingArt);
      if (cleanNoArt) rawList.add(cleanNoArt);
    }

    for (const art of articles) {
      const joined = art.endsWith("'") ? `${art}${trimmed}` : `${art} ${trimmed}`;
      rawList.add(joined);
      if (cleaned) {
        const joinedClean = art.endsWith("'")
          ? `${art}${cleaned}`
          : `${art} ${cleaned}`;
        rawList.add(joinedClean);
      }
    }
  };

  addVariant(item.french);
  for (const part of item.french.split('/')) {
    addVariant(part);
  }

  return Array.from(rawList);
}

function buildContextCandidates(item: VocabItem): string[] {
  if (!item.contextAnswer) return [];
  const list = new Set<string>();
  const base = item.contextAnswer.trim();
  if (base) list.add(base);
  for (const part of base.split('/')) {
    const t = stripOptionalAnnotations(part);
    if (t) list.add(t);
  }
  return Array.from(list);
}

export const VocabTrainer: React.FC<VocabTrainerProps> = ({
  progress,
  initialUnitId,
  onMarkVocab,
  onBonusXp,
}) => {
  const [selectedUnit, setSelectedUnit] = useState<string>(initialUnitId ?? 'all');
  const [selectedSubsection, setSelectedSubsection] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [shuffledOrder, setShuffledOrder] = useState<string[] | null>(null);
  const [autoAudio, setAutoAudio] = useState<boolean>(true);
  const [mode, setMode] = useState<VocabMode>('de_to_fr');
  const [searchQuery, setSearchQuery] = useState('');
  const [cardIndex, setCardIndex] = useState(0);

  // Typing drill state (both DE -> FR and FR -> DE)
  const [typedAnswer, setTypedAnswer] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [writeFeedback, setWriteFeedback] = useState<{
    status: AnswerStatus;
    expected: string;
    reasonDe?: string;
    skipped?: boolean;
  } | null>(null);
  const [typingCombo, setTypingCombo] = useState(0);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const nextBtnRef = useRef<HTMLButtonElement | null>(null);

  const unitSubsections = useMemo(() => {
    if (selectedUnit === 'all') return [];
    const seen = new Set<string>();
    for (const v of VOCAB_ITEMS) {
      if (v.unitId === selectedUnit && v.subsection) {
        seen.add(v.subsection);
      }
    }
    return Array.from(seen);
  }, [selectedUnit]);

  const isWeakVocab = (id: string) =>
    progress.halfMistakeVocabIds.includes(id) ||
    (progress.practicedVocabIds.includes(id) &&
      !progress.masteredVocabIds.includes(id));

  const weakCountInUnit = useMemo(
    () =>
      VOCAB_ITEMS.filter(
        (v) =>
          (selectedUnit === 'all' || v.unitId === selectedUnit) &&
          isWeakVocab(v.id)
      ).length,
    [selectedUnit, progress.halfMistakeVocabIds, progress.practicedVocabIds, progress.masteredVocabIds]
  );

  // Artikel-Sortierer state
  const nounItems = useMemo(
    () =>
      VOCAB_ITEMS.filter(
        (v) =>
          (selectedUnit === 'all' || v.unitId === selectedUnit) &&
          (selectedSubsection === 'all' || v.subsection === selectedSubsection) &&
          Boolean(v.article) &&
          v.article !== 'le/la' &&
          (v.gender === 'm' || v.gender === 'f' || v.gender === 'pl')
      ),
    [selectedUnit, selectedSubsection]
  );
  const [sorterIndex, setSorterIndex] = useState(0);
  const [sorterFeedback, setSorterFeedback] = useState<{
    correct: boolean;
    chosen: GenderCode;
    expected: GenderCode;
  } | null>(null);
  const [sorterCombo, setSorterCombo] = useState(0);

  // Memory game state
  const [memoryDeck, setMemoryDeck] = useState<MemoryCard[]>(() =>
    buildMemoryDeck(VOCAB_ITEMS)
  );
  const [selectedMemoryUids, setSelectedMemoryUids] = useState<string[]>([]);
  const [matchedVocabIds, setMatchedVocabIds] = useState<string[]>([]);
  const [memoryMoves, setMemoryMoves] = useState(0);
  const [memoryLock, setMemoryLock] = useState(false);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = VOCAB_ITEMS.filter((item) => {
      if (selectedUnit !== 'all' && item.unitId !== selectedUnit) return false;
      if (
        selectedSubsection !== 'all' &&
        item.subsection !== selectedSubsection
      ) {
        return false;
      }
      if (statusFilter === 'open' && progress.masteredVocabIds.includes(item.id)) {
        return false;
      }
      if (statusFilter === 'weak' && !isWeakVocab(item.id)) {
        return false;
      }
      if (!q) return true;
      return (
        item.french.toLowerCase().includes(q) ||
        item.german.toLowerCase().includes(q)
      );
    });

    if (!shuffledOrder) return base;
    const rank = new Map<string, number>();
    shuffledOrder.forEach((id, idx) => rank.set(id, idx));
    return [...base].sort((a, b) => (rank.get(a.id) ?? 9999) - (rank.get(b.id) ?? 9999));
  }, [
    selectedUnit,
    selectedSubsection,
    statusFilter,
    searchQuery,
    shuffledOrder,
    progress.masteredVocabIds,
    progress.halfMistakeVocabIds,
    progress.practicedVocabIds,
  ]);

  const contextItems = useMemo(
    () =>
      filteredItems.filter((item) =>
        Boolean(item.contextGapFr && item.contextAnswer)
      ),
    [filteredItems]
  );

  const activeTypingItems = mode === 'context' ? contextItems : filteredItems;

  const safeIndex =
    activeTypingItems.length > 0
      ? Math.min(cardIndex, activeTypingItems.length - 1)
      : 0;
  const currentItem: VocabItem | undefined = activeTypingItems[safeIndex];

  const safeSorterIndex =
    nounItems.length > 0 ? sorterIndex % nounItems.length : 0;
  const currentNoun: VocabItem | undefined = nounItems[safeSorterIndex];

  // Auto-focus next button when feedback appears, or input when moving to next card
  useEffect(() => {
    if (writeFeedback) {
      requestAnimationFrame(() => nextBtnRef.current?.focus());
    } else if (
      mode === 'de_to_fr' ||
      mode === 'fr_to_de' ||
      mode === 'context'
    ) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [writeFeedback, safeIndex, mode]);

  const resetTypingState = () => {
    setTypedAnswer('');
    setShowHint(false);
    setWriteFeedback(null);
  };

  const refreshMemoryForSelection = (unitId: string, sub: string) => {
    const pool = VOCAB_ITEMS.filter(
      (v) =>
        (unitId === 'all' || v.unitId === unitId) &&
        (sub === 'all' || v.subsection === sub)
    );
    setMemoryDeck(buildMemoryDeck(pool.length >= 6 ? pool : VOCAB_ITEMS));
    setSelectedMemoryUids([]);
    setMatchedVocabIds([]);
    setMemoryMoves(0);
  };

  const handleUnitChange = (unitId: string) => {
    setSelectedUnit(unitId);
    setSelectedSubsection('all');
    setShuffledOrder(null);
    setCardIndex(0);
    setSorterIndex(0);
    setSorterFeedback(null);
    resetTypingState();
    refreshMemoryForSelection(unitId, 'all');
  };

  const handleSubsectionChange = (sub: string) => {
    setSelectedSubsection(sub);
    setShuffledOrder(null);
    setCardIndex(0);
    setSorterIndex(0);
    setSorterFeedback(null);
    resetTypingState();
    refreshMemoryForSelection(selectedUnit, sub);
  };

  const handleModeChange = (nextMode: VocabMode) => {
    setMode(nextMode);
    resetTypingState();
    setSorterFeedback(null);
    if (nextMode === 'memory') {
      refreshMemoryForSelection(selectedUnit, selectedSubsection);
    }
  };

  const handleToggleShuffle = () => {
    if (shuffledOrder) {
      setShuffledOrder(null);
    } else {
      const ids = activeTypingItems
        .map((i) => i.id)
        .sort(() => Math.random() - 0.5);
      setShuffledOrder(ids);
    }
    setCardIndex(0);
    resetTypingState();
  };

  const handleNextCard = () => {
    if (activeTypingItems.length === 0) return;
    const nextIdx = (safeIndex + 1) % activeTypingItems.length;
    setCardIndex(nextIdx);
    resetTypingState();
    const nextWord = activeTypingItems[nextIdx];
    if (autoAudio && mode === 'fr_to_de' && nextWord) {
      speakFrench(formatVocabFrench(nextWord));
    }
  };

  const handlePrevCard = () => {
    if (activeTypingItems.length === 0) return;
    const prevIdx =
      (safeIndex - 1 + activeTypingItems.length) % activeTypingItems.length;
    setCardIndex(prevIdx);
    resetTypingState();
    const prevWord = activeTypingItems[prevIdx];
    if (autoAudio && mode === 'fr_to_de' && prevWord) {
      speakFrench(formatVocabFrench(prevWord));
    }
  };

  const handleCheckTyped = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentItem || writeFeedback) return;

    const fullFr = formatVocabFrench(currentItem);

    if (mode === 'de_to_fr') {
      const candidates = buildFrenchVocabCandidates(currentItem);
      const evaluation = evaluateFrenchAnswer(typedAnswer, candidates);

      setWriteFeedback({
        status: evaluation.status,
        expected: fullFr,
        reasonDe: evaluation.reasonDe,
      });

      if (evaluation.status === 'correct') {
        playCorrectSound();
        setTypingCombo((c) => c + 1);
        onMarkVocab(currentItem.id, 'correct', 15);
        if (autoAudio) {
          setTimeout(() => speakFrench(fullFr), 240);
        }
      } else if (evaluation.status === 'half') {
        playHalfMistakeSound();
        onMarkVocab(currentItem.id, 'half', 7);
        if (autoAudio) {
          setTimeout(() => speakFrench(fullFr), 320);
        }
      } else {
        playWrongSound();
        setTypingCombo(0);
        onMarkVocab(currentItem.id, 'wrong', 2);
      }
    } else if (mode === 'context' && currentItem.contextAnswer) {
      const candidates = buildContextCandidates(currentItem);
      const evaluation = evaluateFrenchAnswer(typedAnswer, candidates);

      setWriteFeedback({
        status: evaluation.status,
        expected: currentItem.contextAnswer,
        reasonDe: evaluation.reasonDe,
      });

      if (evaluation.status === 'correct') {
        playCorrectSound();
        setTypingCombo((c) => c + 1);
        onMarkVocab(currentItem.id, 'correct', 15);
        if (autoAudio) {
          setTimeout(() => speakFrench(currentItem.exampleFr), 240);
        }
      } else if (evaluation.status === 'half') {
        playHalfMistakeSound();
        onMarkVocab(currentItem.id, 'half', 7);
        if (autoAudio) {
          setTimeout(() => speakFrench(currentItem.exampleFr), 320);
        }
      } else {
        playWrongSound();
        setTypingCombo(0);
        onMarkVocab(currentItem.id, 'wrong', 2);
      }
    } else if (mode === 'fr_to_de') {
      const evaluation = evaluateGermanVocabAnswer(
        typedAnswer,
        currentItem.german
      );

      setWriteFeedback({
        status: evaluation.status,
        expected: currentItem.german,
        reasonDe: evaluation.reasonDe,
      });

      if (evaluation.status === 'correct') {
        playCorrectSound();
        setTypingCombo((c) => c + 1);
        onMarkVocab(currentItem.id, 'correct', 15);
      } else if (evaluation.status === 'half') {
        playHalfMistakeSound();
        onMarkVocab(currentItem.id, 'half', 7);
      } else {
        playWrongSound();
        setTypingCombo(0);
        onMarkVocab(currentItem.id, 'wrong', 2);
      }
    }
  };

  const handleGiveUpCard = () => {
    if (!currentItem || writeFeedback) return;
    const expected =
      mode === 'de_to_fr'
        ? formatVocabFrench(currentItem)
        : mode === 'context'
          ? currentItem.contextAnswer ?? formatVocabFrench(currentItem)
          : currentItem.german;
    playWrongSound();
    setTypingCombo(0);
    onMarkVocab(currentItem.id, 'wrong', 0);
    setWriteFeedback({
      status: 'wrong',
      expected,
      skipped: true,
    });
    if (autoAudio && mode === 'de_to_fr') {
      setTimeout(() => speakFrench(formatVocabFrench(currentItem)), 260);
    } else if (autoAudio && mode === 'context') {
      setTimeout(() => speakFrench(currentItem.exampleFr), 260);
    }
  };

  const handleSorterPick = (chosen: GenderCode) => {
    if (!currentNoun || sorterFeedback) return;
    const isCorrect = chosen === currentNoun.gender;
    setSorterFeedback({
      correct: isCorrect,
      chosen,
      expected: currentNoun.gender,
    });
    if (isCorrect) {
      playCorrectSound();
      setSorterCombo((c) => c + 1);
      onMarkVocab(currentNoun.id, 'correct', 10);
      if (autoAudio) {
        setTimeout(() => speakFrench(formatVocabFrench(currentNoun)), 220);
      }
    } else {
      playWrongSound();
      setSorterCombo(0);
      onMarkVocab(currentNoun.id, 'wrong', 2);
    }
  };

  const handleMemoryCardClick = (card: MemoryCard) => {
    if (
      memoryLock ||
      matchedVocabIds.includes(card.vocabId) ||
      selectedMemoryUids.includes(card.uid)
    ) {
      return;
    }

    if (card.lang === 'fr') {
      speakFrench(card.text);
    }

    const nextSelected = [...selectedMemoryUids, card.uid];
    setSelectedMemoryUids(nextSelected);

    if (nextSelected.length === 2) {
      setMemoryMoves((m) => m + 1);
      const [firstUid, secondUid] = nextSelected;
      const firstCard = memoryDeck.find((c) => c.uid === firstUid);
      const secondCard = memoryDeck.find((c) => c.uid === secondUid);

      if (
        firstCard &&
        secondCard &&
        firstCard.vocabId === secondCard.vocabId &&
        firstCard.lang !== secondCard.lang
      ) {
        playCorrectSound();
        const nextMatched = [...matchedVocabIds, firstCard.vocabId];
        setMatchedVocabIds(nextMatched);
        setSelectedMemoryUids([]);
        if (nextMatched.length === 6) {
          onBonusXp(35);
        } else {
          onBonusXp(8);
        }
      } else {
        playWrongSound();
        setMemoryLock(true);
        setTimeout(() => {
          setSelectedMemoryUids([]);
          setMemoryLock(false);
        }, 700);
      }
    }
  };

  const progressItems = mode === 'context' ? contextItems : filteredItems;
  const masteredInSelection = progressItems.filter((item) =>
    progress.masteredVocabIds.includes(item.id)
  ).length;
  const halfInSelection = progressItems.filter((item) =>
    progress.halfMistakeVocabIds.includes(item.id)
  ).length;

  return (
    <div className="space-y-6">
      {/* Header & Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs text-slate-500">
            Cornelsen À plus! 1 · Vollständiger Buchwortschatz ({VOCAB_ITEMS.length} Einträge) &amp; Kontextsätze
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            Vokabeltrainer: Tippen &amp; Festigen
          </h1>
        </div>

        <div
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg self-start"
          role="tablist"
          aria-label="Vokabel-Lernmodus"
        >
          {(
            [
              {id: 'de_to_fr', label: 'Deutsch → Französisch'},
              {id: 'fr_to_de', label: 'Französisch → Deutsch'},
              {id: 'context', label: 'Kontext-Lückentext'},
              {id: 'sorter', label: 'Artikel-Sortierer'},
              {id: 'memory', label: 'Vokabel-Memory'},
              {id: 'list', label: 'Wortliste'},
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={mode === tab.id}
              onClick={() => handleModeChange(tab.id)}
              className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Unit Filter Tabs & Search */}
      <div className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Cornelsen Einheiten filtern">
            <button
              type="button"
              onClick={() => handleUnitChange('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedUnit === 'all'
                  ? 'bg-blue-700 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              Alle ({VOCAB_ITEMS.length})
            </button>
            {CURRICULUM_UNITS.map((unit) => (
              <button
                key={unit.id}
                type="button"
                onClick={() => handleUnitChange(unit.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  selectedUnit === unit.id
                    ? 'bg-blue-700 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {unit.number}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-64 shrink-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCardIndex(0);
                resetTypingState();
              }}
              placeholder="Vokabel suchen..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        {/* Subsection (Volet / Module) & QoL Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {unitSubsections.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Unterkapitel filtern">
              <span className="text-xs text-slate-500 mr-1">Teil:</span>
              <button
                type="button"
                onClick={() => handleSubsectionChange('all')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  selectedSubsection === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Alle Teile
              </button>
              {unitSubsections.map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => handleSubsectionChange(sub)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    selectedSubsection === sub
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>
          ) : (
            <div />
          )}

          {/* Status & QoL Action Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center bg-white border border-slate-200 rounded-lg p-0.5 text-xs">
              {(
                [
                  {id: 'all', label: 'Alle'},
                  {id: 'open', label: 'Noch offen'},
                  {
                    id: 'weak',
                    label:
                      weakCountInUnit > 0
                        ? `Fehler & ½ (${weakCountInUnit})`
                        : 'Fehler & ½',
                  },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setStatusFilter(f.id);
                    setCardIndex(0);
                    resetTypingState();
                  }}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                    statusFilter === f.id
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {(mode === 'de_to_fr' || mode === 'fr_to_de' || mode === 'context') && (
              <>
                <button
                  type="button"
                  onClick={handleToggleShuffle}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border inline-flex items-center gap-1.5 transition-colors ${
                    shuffledOrder
                      ? 'bg-blue-50 border-blue-300 text-blue-800'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>{shuffledOrder ? 'Gemischt' : 'Mischen'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAutoAudio((v) => !v)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border inline-flex items-center gap-1.5 transition-colors ${
                    autoAudio
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Auto-Audio: {autoAudio ? 'An' : 'Aus'}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Progress Line */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-4 py-2.5">
        <span>
          Auswahl:{' '}
          <strong className="text-slate-900 tabular-nums">
            {progressItems.length}
          </strong>{' '}
          {mode === 'context' ? 'Kontextsätze' : 'Vokabeln'}
        </span>
        <div className="flex flex-wrap items-center gap-4">
          {(mode === 'de_to_fr' || mode === 'fr_to_de' || mode === 'context') && (
            <span className="inline-flex items-center gap-1 text-amber-700 font-semibold tabular-nums">
              <Flame className="w-3.5 h-3.5" />
              Serie: {typingCombo}×
            </span>
          )}
          {halfInSelection > 0 && (
            <span className="tabular-nums text-amber-700 font-medium">
              Halbe Fehler: <strong>{halfInSelection}</strong>
            </span>
          )}
          <span className="tabular-nums">
            Sicher gelernt:{' '}
            <strong className="text-emerald-700">{masteredInSelection}</strong> /{' '}
            {progressItems.length}
          </span>
        </div>
      </div>

      {(mode === 'context' ? contextItems.length === 0 : filteredItems.length === 0) ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="font-display font-semibold text-slate-900">
            {mode === 'context'
              ? 'Keine Kontext-Lückentexte in dieser Auswahl'
              : 'Keine Vokabel in dieser Auswahl'}
          </p>
          <p className="text-sm text-slate-600">
            {statusFilter === 'weak'
              ? 'Super — du hast aktuell keine offenen Fehler oder halben Fehler in diesem Bereich!'
              : statusFilter === 'open'
                ? 'Alle Vokabeln dieser Auswahl sind schon sicher gelernt!'
                : 'Probiere einen anderen Suchbegriff oder wähle „Alle“ Einheiten aus.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setStatusFilter('all');
              setSelectedSubsection('all');
            }}
            className="px-4 py-2 text-xs font-semibold bg-slate-100 text-slate-800 rounded-lg hover:bg-slate-200"
          >
            Filter zurücksetzen
          </button>
        </div>
      ) : (mode === 'de_to_fr' || mode === 'fr_to_de' || mode === 'context') &&
        currentItem ? (
        /* TYPING MODES: DE -> FR, FR -> DE, KONTEXT */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                {mode === 'de_to_fr'
                  ? 'Modus: Deutsch → Französisch'
                  : mode === 'context'
                    ? 'Modus: Kontext-Lückentext'
                    : 'Modus: Französisch → Deutsch'}{' '}
                · {mode === 'context' ? 'Satz' : 'Wort'}{' '}
                <strong className="text-slate-900 tabular-nums">
                  {safeIndex + 1}
                </strong>{' '}
                von{' '}
                <span className="tabular-nums">{activeTypingItems.length}</span>
                {currentItem.subsection ? ` · ${currentItem.subsection}` : ''}
              </span>
              <span>
                {currentItem.wordType
                  ? `Wortart: ${currentItem.wordType}`
                  : GENDER_LABEL[currentItem.gender]}
              </span>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-3">
              {mode === 'de_to_fr' ? (
                <>
                  <p className="text-xs text-slate-500">
                    Übersetze &amp; tippe auf Französisch ein:
                  </p>
                  <p className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                    {currentItem.german}
                  </p>
                  {currentItem.article && (
                    <p className="text-xs text-slate-500">
                      Tipp: Du kannst das Wort mit oder ohne Artikel ({currentItem.article}) eintippen.
                    </p>
                  )}
                </>
              ) : mode === 'context' && currentItem.contextGapFr ? (
                <>
                  <p className="text-xs text-slate-500">
                    Ergänze das fehlende französische Wort im Cornelsen-Kontextsatz:
                  </p>
                  <p className="font-display text-xl sm:text-2xl font-bold text-slate-900 leading-relaxed">
                    {currentItem.contextGapFr.split('~').map((part, idx, arr) => (
                      <React.Fragment key={idx}>
                        {part}
                        {idx < arr.length - 1 && (
                          <span
                            className={`inline-block min-w-[5rem] px-2 py-0.5 mx-1 rounded border text-center font-mono text-lg sm:text-xl align-baseline ${
                              writeFeedback
                                ? writeFeedback.status === 'correct'
                                  ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                                  : writeFeedback.status === 'half'
                                    ? 'bg-amber-50 border-amber-400 text-amber-800'
                                    : 'bg-rose-50 border-rose-400 text-rose-800'
                                : 'bg-white border-blue-400 text-blue-700'
                            }`}
                          >
                            {writeFeedback
                              ? currentItem.contextAnswer
                              : '_____'}
                          </span>
                        )}
                      </React.Fragment>
                    ))}
                  </p>
                  <p className="text-sm text-slate-600">
                    Deutsch: {currentItem.exampleDe}
                  </p>
                </>
              ) : (
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-slate-500">
                      Übersetze &amp; tippe auf Deutsch ein:
                    </p>
                    <p className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
                      {formatVocabFrench(currentItem)}
                    </p>
                    {currentItem.phoneticHint ? (
                      <p className="text-xs font-mono text-slate-500 mt-2">
                        Aussprache: {currentItem.phoneticHint}
                      </p>
                    ) : (
                      <p className="text-xs text-slate-500 mt-2">
                        {GENDER_LABEL[currentItem.gender]}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => speakFrench(formatVocabFrench(currentItem))}
                    className="px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-lg text-blue-700 hover:bg-blue-50 inline-flex items-center gap-1.5 shrink-0"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Anhören</span>
                  </button>
                </div>
              )}

              {showHint && !writeFeedback && (
                <p className="text-xs font-mono text-blue-800 bg-blue-50 border border-blue-200 rounded-md px-3 py-2">
                  Hinweis:{' '}
                  {mode === 'de_to_fr'
                    ? buildWordMaskHint(formatVocabFrench(currentItem))
                    : mode === 'context'
                      ? `${buildWordMaskHint(currentItem.contextAnswer ?? '')} (Vokabel: ${currentItem.german})`
                      : `Beispielsatz: ${currentItem.exampleFr}`}
                </p>
              )}
            </div>

            <form onSubmit={handleCheckTyped} className="space-y-4">
              <input
                ref={inputRef}
                type="text"
                value={typedAnswer}
                onChange={(e) => setTypedAnswer(e.target.value)}
                disabled={writeFeedback !== null}
                autoFocus
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                placeholder={
                  mode === 'de_to_fr'
                    ? 'Französische Vokabel eintippen...'
                    : mode === 'context'
                      ? 'Fehlendes französisches Wort eintippen...'
                      : 'Deutsche Bedeutung eintippen...'
                }
                className="w-full px-4 py-3 text-base sm:text-lg bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600"
              />

              {(mode === 'de_to_fr' || mode === 'context') && (
                <AccentBar
                  disabled={writeFeedback !== null}
                  inputRef={inputRef}
                  currentValue={typedAnswer}
                  onChangeValue={setTypedAnswer}
                  onInsert={(char) => setTypedAnswer((prev) => prev + char)}
                />
              )}

              {writeFeedback && (
                <div
                  className={`p-4 rounded-xl border space-y-2 ${
                    writeFeedback.status === 'correct'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : writeFeedback.status === 'half'
                        ? 'bg-amber-50 border-amber-300 text-amber-950'
                        : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-sm flex items-center gap-1.5">
                      {writeFeedback.status === 'correct' ? (
                        <>
                          <Check className="w-4 h-4" />
                          <span>Perfekt! (+15 XP)</span>
                        </>
                      ) : writeFeedback.status === 'half' ? (
                        <>
                          <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                          <span>
                            Halber Fehler (+7 XP) – Richtig: {writeFeedback.expected}
                          </span>
                        </>
                      ) : (
                        <>
                          <X className="w-4 h-4 shrink-0" />
                          <span>
                            {writeFeedback.skipped ? 'Lösung: ' : 'Leider falsch – Lösung: '}
                            {writeFeedback.expected}
                          </span>
                        </>
                      )}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        speakFrench(
                          mode === 'context'
                            ? currentItem.exampleFr
                            : formatVocabFrench(currentItem)
                        )
                      }
                      className="px-2.5 py-1 text-xs font-medium bg-white border border-slate-200 rounded text-slate-800 inline-flex items-center gap-1 shrink-0"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Hören</span>
                    </button>
                  </div>
                  {writeFeedback.reasonDe && (
                    <p className="text-xs font-medium text-amber-900">
                      {writeFeedback.reasonDe}
                    </p>
                  )}
                  <p className="text-xs opacity-90">
                    {mode === 'context'
                      ? `Vokabel: ${formatVocabFrench(currentItem)} = ${currentItem.german}`
                      : `Beispiel: ${currentItem.exampleFr} (${currentItem.exampleDe})`}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex flex-wrap items-center gap-2">
                  {!writeFeedback ? (
                    <>
                      <button
                        type="submit"
                        disabled={!typedAnswer.trim()}
                        className="px-5 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-40 transition-colors"
                      >
                        Antwort prüfen
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowHint((v) => !v)}
                        className="px-3.5 py-2.5 bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-200 inline-flex items-center gap-1.5"
                      >
                        <Eye className="w-4 h-4" />
                        <span>Tipp</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleGiveUpCard}
                        className="px-3 py-2.5 text-slate-500 hover:text-slate-800 text-xs font-medium inline-flex items-center gap-1"
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                        <span>Lösung zeigen</span>
                      </button>
                    </>
                  ) : (
                    <button
                      ref={nextBtnRef}
                      type="button"
                      onClick={handleNextCard}
                      className="px-5 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                    >
                      {mode === 'context' ? 'Nächster Satz (Enter)' : 'Nächste Vokabel (Enter)'}
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrevCard}
                    aria-label="Vorherige Vokabel"
                    className="p-2 border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-100"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextCard}
                    aria-label="Nächste Vokabel"
                    className="p-2 border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-100"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* Study Helper Sidebar */}
          <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900">
              Lernregeln &amp; halbe Fehler
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {mode === 'context'
                ? 'Fülle den originalen Cornelsen-Kontextsatz aus! Kleine Fehler wie fehlende Akzente (é, è, à, ç) oder Groß-/Kleinschreibung zählen nur als halber Fehler (+7 XP).'
                : mode === 'de_to_fr'
                  ? 'Kleine Flüchtigkeitsfehler wie fehlende Akzente (é, è, à, ç) oder Groß-/Kleinschreibung zählen nur als halber Fehler (+7 XP)!'
                  : 'Achte im Deutschen auf Großschreibung bei Nomen (z. B. Heft statt heft) — sonst zählt es als halber Fehler.'}
            </p>
            <div className="border-t border-slate-100 pt-3 space-y-2 text-xs text-slate-600">
              <p>
                Status dieser Vokabel:{' '}
                <strong
                  className={
                    progress.masteredVocabIds.includes(currentItem.id)
                      ? 'text-emerald-700'
                      : progress.halfMistakeVocabIds.includes(currentItem.id)
                        ? 'text-amber-700'
                        : 'text-slate-800'
                  }
                >
                  {progress.masteredVocabIds.includes(currentItem.id)
                    ? 'Sicher eingetippt'
                    : progress.halfMistakeVocabIds.includes(currentItem.id)
                      ? 'Halber Fehler (nochmal üben)'
                      : 'Noch offen'}
                </strong>
              </p>
              <button
                type="button"
                onClick={() =>
                  handleModeChange(mode === 'de_to_fr' ? 'fr_to_de' : 'de_to_fr')
                }
                className="text-blue-700 font-semibold hover:underline"
              >
                {mode === 'context'
                  ? 'Zum Einzelwort-Training (DE → FR)'
                  : `Richtung wechseln (${mode === 'de_to_fr' ? 'FR → DE' : 'DE → FR'})`}
              </button>
            </div>
          </aside>
        </div>
      ) : mode === 'sorter' ? (
        /* ARTIKEL-SORTIERER */
        <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Artikel-Sortierer · Cornelsen Nomen</span>
            <span className="inline-flex items-center gap-1 text-amber-700 font-semibold tabular-nums">
              <Flame className="w-3.5 h-3.5" />
              Serie: {sorterCombo}×
            </span>
          </div>

          {currentNoun ? (
            <>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 text-center space-y-2">
                <p className="text-xs text-slate-500">Welcher Artikel gehört zu diesem Nomen?</p>
                <p className="font-display text-3xl font-bold text-slate-900">
                  ___ {currentNoun.french.replace(/^(le |la |les |un |une |des |l'|l’)/i, '')}
                </p>
                <p className="text-sm text-slate-600">({currentNoun.german})</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(
                  [
                    {code: 'm', title: 'le / un', sub: 'maskulin (m.)'},
                    {code: 'f', title: 'la / une', sub: 'feminin (f.)'},
                    {code: 'pl', title: 'les / des', sub: 'Plural (Pl.)'},
                  ] as const
                ).map((opt) => {
                  let cls =
                    'bg-white border-slate-200 text-slate-900 hover:border-blue-600 hover:bg-blue-50/40';
                  if (sorterFeedback) {
                    if (opt.code === sorterFeedback.expected) {
                      cls = 'bg-emerald-50 border-emerald-500 text-emerald-900';
                    } else if (opt.code === sorterFeedback.chosen) {
                      cls = 'bg-rose-50 border-rose-400 text-rose-900';
                    } else {
                      cls = 'bg-slate-50 border-slate-200 text-slate-400';
                    }
                  }
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      disabled={sorterFeedback !== null}
                      onClick={() => handleSorterPick(opt.code)}
                      className={`p-4 border rounded-xl text-center transition-colors ${cls}`}
                    >
                      <p className="font-display text-lg font-bold">{opt.title}</p>
                      <p className="text-xs opacity-80 mt-0.5">{opt.sub}</p>
                    </button>
                  );
                })}
              </div>

              {sorterFeedback && (
                <div
                  className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    sorterFeedback.correct
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  <p className="text-sm font-semibold">
                    {sorterFeedback.correct
                      ? `Richtig! ${formatVocabFrench(currentNoun)} (+10 XP)`
                      : `Richtig ist: ${formatVocabFrench(currentNoun)} (${GENDER_LABEL[currentNoun.gender]})`}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSorterIndex((i) => i + 1);
                      setSorterFeedback(null);
                    }}
                    className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 shrink-0"
                  >
                    Nächstes Nomen
                  </button>
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-slate-600">Keine Nomen in dieser Auswahl.</p>
          )}
        </div>
      ) : mode === 'memory' ? (
        /* VOKABEL-MEMORY */
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Vokabel-Memory (6 Paare finden)
              </h2>
              <p className="text-xs text-slate-600">
                Finde zusammengehörende französische und deutsche Karten.
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="font-mono tabular-nums text-slate-700">
                Züge: <strong>{memoryMoves}</strong> · Paare:{' '}
                <strong>{matchedVocabIds.length}/6</strong>
              </span>
              <button
                type="button"
                onClick={() => handleModeChange('memory')}
                className="px-3 py-1.5 bg-slate-100 text-slate-800 font-semibold rounded-lg hover:bg-slate-200 inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Neu mischen</span>
              </button>
            </div>
          </div>

          {matchedVocabIds.length === 6 && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 flex items-center justify-between gap-3">
              <p className="text-sm font-semibold">
                Alle 6 Vokabel-Paare in {memoryMoves} Zügen gefunden! (+35 Bonus-XP)
              </p>
              <button
                type="button"
                onClick={() => handleModeChange('memory')}
                className="px-3.5 py-1.5 bg-emerald-700 text-white text-xs font-semibold rounded-lg hover:bg-emerald-800"
              >
                Neue Runde
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {memoryDeck.map((card) => {
              const isMatched = matchedVocabIds.includes(card.vocabId);
              const isSelected = selectedMemoryUids.includes(card.uid);
              return (
                <button
                  key={card.uid}
                  type="button"
                  disabled={isMatched}
                  onClick={() => handleMemoryCardClick(card)}
                  className={`min-h-[88px] p-3 rounded-xl border text-center flex flex-col items-center justify-center gap-1 transition-all ${
                    isMatched
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : isSelected
                        ? 'bg-blue-50 border-blue-600 ring-1 ring-blue-600 text-blue-900'
                        : 'bg-slate-50 border-slate-200 text-slate-900 hover:border-blue-400 hover:bg-white'
                  }`}
                >
                  <span className="text-[11px] font-mono text-slate-400">
                    {card.lang === 'fr' ? 'FR' : 'DE'}
                  </span>
                  <span className="text-sm font-semibold leading-snug">{card.text}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* WORTLISTE */
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Französisch</th>
                  <th className="py-3 px-4">Deutsch</th>
                  <th className="py-3 px-4 hidden md:table-cell">Beispielsatz</th>
                  <th className="py-3 px-4 text-right">Status & Audio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredItems.map((item) => {
                  const mastered = progress.masteredVocabIds.includes(item.id);
                  const half = progress.halfMistakeVocabIds.includes(item.id);
                  const fullFr = formatVocabFrench(item);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 align-top">
                        <p className="font-semibold text-slate-900">{fullFr}</p>
                        {item.phoneticHint && (
                          <p className="text-xs font-mono text-slate-500 mt-0.5">
                            {item.phoneticHint}
                          </p>
                        )}
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {[item.subsection, item.wordType].filter(Boolean).join(' · ')}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 align-top text-slate-700">
                        <p>{item.german}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{GENDER_LABEL[item.gender]}</p>
                      </td>
                      <td className="py-3.5 px-4 align-top hidden md:table-cell">
                        <p className="text-slate-800">{item.exampleFr}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{item.exampleDe}</p>
                      </td>
                      <td className="py-3.5 px-4 align-top text-right">
                        <div className="inline-flex items-center gap-2">
                          <span
                            className={`text-xs font-medium ${
                              mastered
                                ? 'text-emerald-700'
                                : half
                                  ? 'text-amber-700'
                                  : 'text-slate-400'
                            }`}
                          >
                            {mastered ? 'Sicher' : half ? 'Halber Fehler' : 'Offen'}
                          </span>
                          <button
                            type="button"
                            onClick={() => speakFrench(fullFr)}
                            aria-label={`${fullFr} anhören`}
                            className="p-2 border border-slate-200 rounded-md text-blue-700 hover:bg-blue-50"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
