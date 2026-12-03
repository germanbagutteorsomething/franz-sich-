import React, {useMemo, useState} from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Flame,
  RefreshCw,
  Search,
  Volume2,
  X,
} from 'lucide-react';
import {CURRICULUM_UNITS, VOCAB_ITEMS} from '../data/curriculum';
import {GenderCode, LearningProgress, VocabItem} from '../types/learning';
import {
  matchesGermanVocabAnswer,
  normalizeFrenchAnswer,
  speakFrench,
} from '../utils/speech';
import {AccentBar} from './AccentBar';

interface VocabTrainerProps {
  progress: LearningProgress;
  initialUnitId?: string;
  onMarkVocab: (vocabId: string, mastered: boolean, xpEarned: number) => void;
  onBonusXp: (xpEarned: number) => void;
}

type VocabMode = 'de_to_fr' | 'fr_to_de' | 'sorter' | 'memory' | 'list';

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
    const frText = item.article ? `${item.article} ${item.french}` : item.french;
    cards.push({uid: `${item.id}-fr`, vocabId: item.id, lang: 'fr', text: frText});
    cards.push({uid: `${item.id}-de`, vocabId: item.id, lang: 'de', text: item.german});
  }
  return cards.sort(() => Math.random() - 0.5);
}

export const VocabTrainer: React.FC<VocabTrainerProps> = ({
  progress,
  initialUnitId,
  onMarkVocab,
  onBonusXp,
}) => {
  const [selectedUnit, setSelectedUnit] = useState<string>(initialUnitId ?? 'all');
  const [mode, setMode] = useState<VocabMode>('de_to_fr');
  const [searchQuery, setSearchQuery] = useState('');
  const [cardIndex, setCardIndex] = useState(0);

  // Typing drill state (both DE -> FR and FR -> DE)
  const [typedAnswer, setTypedAnswer] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [writeFeedback, setWriteFeedback] = useState<{
    correct: boolean;
    expected: string;
  } | null>(null);
  const [typingCombo, setTypingCombo] = useState(0);

  // Artikel-Sortierer state
  const nounItems = useMemo(
    () =>
      VOCAB_ITEMS.filter(
        (v) =>
          (selectedUnit === 'all' || v.unitId === selectedUnit) &&
          (v.gender === 'm' || v.gender === 'f' || v.gender === 'pl')
      ),
    [selectedUnit]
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
    return VOCAB_ITEMS.filter((item) => {
      const unitMatch = selectedUnit === 'all' || item.unitId === selectedUnit;
      if (!unitMatch) return false;
      if (!q) return true;
      return (
        item.french.toLowerCase().includes(q) ||
        item.german.toLowerCase().includes(q)
      );
    });
  }, [selectedUnit, searchQuery]);

  const safeIndex =
    filteredItems.length > 0 ? Math.min(cardIndex, filteredItems.length - 1) : 0;
  const currentItem: VocabItem | undefined = filteredItems[safeIndex];

  const safeSorterIndex =
    nounItems.length > 0 ? sorterIndex % nounItems.length : 0;
  const currentNoun: VocabItem | undefined = nounItems[safeSorterIndex];

  const resetTypingState = () => {
    setTypedAnswer('');
    setShowHint(false);
    setWriteFeedback(null);
  };

  const handleUnitChange = (unitId: string) => {
    setSelectedUnit(unitId);
    setCardIndex(0);
    setSorterIndex(0);
    setSorterFeedback(null);
    resetTypingState();
    const pool =
      unitId === 'all'
        ? VOCAB_ITEMS
        : VOCAB_ITEMS.filter((v) => v.unitId === unitId);
    setMemoryDeck(buildMemoryDeck(pool.length >= 6 ? pool : VOCAB_ITEMS));
    setSelectedMemoryUids([]);
    setMatchedVocabIds([]);
    setMemoryMoves(0);
  };

  const handleModeChange = (nextMode: VocabMode) => {
    setMode(nextMode);
    resetTypingState();
    setSorterFeedback(null);
    if (nextMode === 'memory') {
      const pool =
        selectedUnit === 'all'
          ? VOCAB_ITEMS
          : VOCAB_ITEMS.filter((v) => v.unitId === selectedUnit);
      setMemoryDeck(buildMemoryDeck(pool.length >= 6 ? pool : VOCAB_ITEMS));
      setSelectedMemoryUids([]);
      setMatchedVocabIds([]);
      setMemoryMoves(0);
    }
  };

  const handleNextCard = () => {
    if (filteredItems.length === 0) return;
    setCardIndex((prev) => (prev + 1) % filteredItems.length);
    resetTypingState();
  };

  const handlePrevCard = () => {
    if (filteredItems.length === 0) return;
    setCardIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
    resetTypingState();
  };

  const handleCheckTyped = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentItem || writeFeedback) return;

    if (mode === 'de_to_fr') {
      const fullWithArticle = currentItem.article
        ? `${currentItem.article} ${currentItem.french}`
        : currentItem.french;

      const normalizedUser = normalizeFrenchAnswer(typedAnswer);
      const candidates = [
        normalizeFrenchAnswer(currentItem.french),
        normalizeFrenchAnswer(fullWithArticle),
        normalizeFrenchAnswer(currentItem.french.split('/')[0]),
      ];

      const isCorrect = candidates.some((c) => c === normalizedUser);
      setWriteFeedback({correct: isCorrect, expected: fullWithArticle});
      if (isCorrect) {
        setTypingCombo((c) => c + 1);
        onMarkVocab(currentItem.id, true, 15);
        speakFrench(fullWithArticle);
      } else {
        setTypingCombo(0);
        onMarkVocab(currentItem.id, false, 2);
      }
    } else if (mode === 'fr_to_de') {
      const isCorrect = matchesGermanVocabAnswer(typedAnswer, currentItem.german);
      setWriteFeedback({correct: isCorrect, expected: currentItem.german});
      if (isCorrect) {
        setTypingCombo((c) => c + 1);
        onMarkVocab(currentItem.id, true, 15);
      } else {
        setTypingCombo(0);
        onMarkVocab(currentItem.id, false, 2);
      }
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
      setSorterCombo((c) => c + 1);
      onMarkVocab(currentNoun.id, true, 10);
      const full = currentNoun.article
        ? `${currentNoun.article} ${currentNoun.french}`
        : currentNoun.french;
      speakFrench(full);
    } else {
      setSorterCombo(0);
      onMarkVocab(currentNoun.id, false, 2);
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
        const nextMatched = [...matchedVocabIds, firstCard.vocabId];
        setMatchedVocabIds(nextMatched);
        setSelectedMemoryUids([]);
        if (nextMatched.length === 6) {
          onBonusXp(35);
        } else {
          onBonusXp(8);
        }
      } else {
        setMemoryLock(true);
        setTimeout(() => {
          setSelectedMemoryUids([]);
          setMemoryLock(false);
        }, 700);
      }
    }
  };

  const masteredInSelection = filteredItems.filter((item) =>
    progress.masteredVocabIds.includes(item.id)
  ).length;

  return (
    <div className="space-y-8">
      {/* Header & Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs text-slate-500">
            Cornelsen À plus! 1 · Eingabe-Training (Tippen) & Lernspiele
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            Vokabeltrainer: Tippen & Festigen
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
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Cornelsen Lektionen filtern">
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
              {unit.number}: {unit.title.replace(' !', '')}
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

      {/* Progress Line */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-4 py-2.5">
        <span>
          Auswahl: <strong className="text-slate-900 tabular-nums">{filteredItems.length}</strong> Vokabeln
        </span>
        <div className="flex items-center gap-4">
          {(mode === 'de_to_fr' || mode === 'fr_to_de') && (
            <span className="inline-flex items-center gap-1 text-amber-700 font-semibold tabular-nums">
              <Flame className="w-3.5 h-3.5" />
              Serie: {typingCombo}×
            </span>
          )}
          <span className="tabular-nums">
            Sicher gelernt: <strong className="text-emerald-700">{masteredInSelection}</strong> / {filteredItems.length}
          </span>
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="font-display font-semibold text-slate-900">Keine Vokabel gefunden</p>
          <p className="text-sm text-slate-600">
            Probiere einen anderen Suchbegriff oder wähle „Alle“ Lektionen aus.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              handleUnitChange('all');
            }}
            className="px-4 py-2 text-xs font-semibold bg-slate-100 text-slate-800 rounded-lg hover:bg-slate-200"
          >
            Filter zurücksetzen
          </button>
        </div>
      ) : (mode === 'de_to_fr' || mode === 'fr_to_de') && currentItem ? (
        /* TYPING MODES: DE -> FR and FR -> DE */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>
                {mode === 'de_to_fr' ? 'Modus: Deutsch → Französisch' : 'Modus: Französisch → Deutsch'} · Wort{' '}
                <strong className="text-slate-900 tabular-nums">{safeIndex + 1}</strong> von{' '}
                <span className="tabular-nums">{filteredItems.length}</span>
              </span>
              <span>{GENDER_LABEL[currentItem.gender]}</span>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-3">
              {mode === 'de_to_fr' ? (
                <>
                  <p className="text-xs text-slate-500">Übersetze & tippe auf Französisch ein:</p>
                  <p className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                    {currentItem.german}
                  </p>
                  {currentItem.article && (
                    <p className="text-xs text-slate-500">
                      Tipp: Du kannst das Wort mit oder ohne Artikel ({currentItem.article}) eintippen.
                    </p>
                  )}
                </>
              ) : (
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-slate-500">Übersetze & tippe auf Deutsch ein:</p>
                    <p className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
                      {currentItem.article && (
                        <span className="text-blue-700 mr-2">{currentItem.article}</span>
                      )}
                      {currentItem.french}
                    </p>
                    <p className="text-xs font-mono text-slate-500 mt-2">
                      Aussprache: {currentItem.phoneticHint}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      speakFrench(
                        currentItem.article
                          ? `${currentItem.article} ${currentItem.french}`
                          : currentItem.french
                      )
                    }
                    className="px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-lg text-blue-700 hover:bg-blue-50 inline-flex items-center gap-1.5 shrink-0"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Anhören</span>
                  </button>
                </div>
              )}

              {showHint && !writeFeedback && (
                <p className="text-xs font-mono text-blue-800 bg-blue-50 border border-blue-200 rounded-md px-3 py-1.5">
                  Hinweis:{' '}
                  {mode === 'de_to_fr'
                    ? `Beginnt mit „${currentItem.french.slice(0, 2)}...“ (${currentItem.french.length} Buchstaben)`
                    : `Beispielsatz: ${currentItem.exampleFr}`}
                </p>
              )}
            </div>

            <form onSubmit={handleCheckTyped} className="space-y-4">
              <input
                type="text"
                value={typedAnswer}
                onChange={(e) => setTypedAnswer(e.target.value)}
                disabled={writeFeedback !== null}
                autoFocus
                placeholder={
                  mode === 'de_to_fr'
                    ? 'Französische Vokabel eintippen...'
                    : 'Deutsche Bedeutung eintippen...'
                }
                className="w-full px-4 py-3 text-base sm:text-lg bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600"
              />

              {mode === 'de_to_fr' && (
                <AccentBar
                  disabled={writeFeedback !== null}
                  onInsert={(char) => setTypedAnswer((prev) => prev + char)}
                />
              )}

              {writeFeedback && (
                <div
                  className={`p-4 rounded-xl border space-y-2 ${
                    writeFeedback.correct
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-sm flex items-center gap-1.5">
                      {writeFeedback.correct ? (
                        <>
                          <Check className="w-4 h-4" />
                          <span>Richtig! (+15 XP)</span>
                        </>
                      ) : (
                        <>
                          <X className="w-4 h-4" />
                          <span>Lösung: {writeFeedback.expected}</span>
                        </>
                      )}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        speakFrench(
                          currentItem.article
                            ? `${currentItem.article} ${currentItem.french}`
                            : currentItem.french
                        )
                      }
                      className="px-2.5 py-1 text-xs font-medium bg-white border border-slate-200 rounded text-slate-800 inline-flex items-center gap-1"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Hören</span>
                    </button>
                  </div>
                  <p className="text-xs opacity-90">
                    Beispiel: {currentItem.exampleFr} ({currentItem.exampleDe})
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-2">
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
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={handleNextCard}
                      className="px-5 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition-colors"
                    >
                      Nächste Vokabel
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
              Tipps für Cornelsen À plus! 1
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {mode === 'de_to_fr'
                ? 'Nutze für Sonderzeichen wie é, è, ç oder œ einfach die Buttons unter dem Eingabefeld. Akzente entscheiden im Französischen oft über die Bedeutung!'
                : 'Im Modus Französisch → Deutsch reicht die Kernbedeutung (z. B. „Heft“ oder „ein Heft“). Höre dir jedes Wort laut an, damit du stumme Endbuchstaben erkennst.'}
            </p>
            <div className="border-t border-slate-100 pt-3 space-y-2 text-xs text-slate-600">
              <p>
                Status dieser Vokabel:{' '}
                <strong
                  className={
                    progress.masteredVocabIds.includes(currentItem.id)
                      ? 'text-emerald-700'
                      : 'text-slate-800'
                  }
                >
                  {progress.masteredVocabIds.includes(currentItem.id)
                    ? 'Sicher eingetippt'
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
                Richtung wechseln ({mode === 'de_to_fr' ? 'FR → DE' : 'DE → FR'})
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
                  ___ {currentNoun.french}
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
                      ? `Richtig! ${currentNoun.article ?? ''} ${currentNoun.french} (+10 XP)`
                      : `Richtig ist: ${currentNoun.article ?? ''} ${currentNoun.french} (${GENDER_LABEL[currentNoun.gender]})`}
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
            <p className="text-sm text-slate-600">Keine Nomen in dieser Lektion.</p>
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
                  const fullFr = item.article
                    ? `${item.article} ${item.french}`
                    : item.french;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 align-top">
                        <p className="font-semibold text-slate-900">
                          {item.article && (
                            <span className="text-blue-700 mr-1.5">{item.article}</span>
                          )}
                          {item.french}
                        </p>
                        <p className="text-xs font-mono text-slate-500 mt-0.5">
                          {item.phoneticHint}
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
                              mastered ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {mastered ? 'Sicher' : 'Offen'}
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
