import React, {useMemo, useState} from 'react';
import {ArrowLeft, Check, Trophy, Volume2, X} from 'lucide-react';
import {GRAMMAR_TOPICS, VERB_ENTRIES, VOCAB_ITEMS} from '../data/curriculum';
import {formatVocabFrench} from '../data/vocab/helpers';
import {playCorrectSound, playWrongSound} from '../utils/sounds';
import {speakFrench} from '../utils/speech';

interface DailyMissionProps {
  missionDoneToday: boolean;
  onCompleteMission: (correctCount: number, totalCount: number, xpEarned: number) => void;
  onExit: () => void;
}

interface MissionItem {
  id: string;
  category: string;
  promptDe: string;
  questionMain: string;
  options: string[];
  answer: string;
  explanationDe: string;
  speakText?: string;
}

function buildMissionDeck(): MissionItem[] {
  const vocabShuffled = [...VOCAB_ITEMS].sort(() => Math.random() - 0.5).slice(0, 2);
  const vocabTasks: MissionItem[] = vocabShuffled.map((v) => {
    const distractors = VOCAB_ITEMS.filter((other) => other.id !== v.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map((d) => d.german);
    const options = [v.german, ...distractors].sort(() => Math.random() - 0.5);
    const frLabel = formatVocabFrench(v);
    return {
      id: `m-v-${v.id}`,
      category: 'Vokabel-Check',
      promptDe: 'Was bedeutet dieses französische Wort?',
      questionMain: frLabel,
      options,
      answer: v.german,
      explanationDe: `Beispiel: ${v.exampleFr} (${v.exampleDe})`,
      speakText: frLabel,
    };
  });

  const verbShuffled = [...VERB_ENTRIES].sort(() => Math.random() - 0.5).slice(0, 2);
  const verbTasks: MissionItem[] = verbShuffled.map((verb) => {
    const form = verb.forms[Math.floor(Math.random() * verb.forms.length)];
    const otherForms = verb.forms
      .filter((f) => f.full !== form.full)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map((f) => f.full);
    const options = [form.full, ...otherForms].sort(() => Math.random() - 0.5);
    return {
      id: `m-verb-${verb.id}-${form.pronounKey}`,
      category: 'Konjugation',
      promptDe: `Wähle die richtige Form von „${verb.infinitive}“ für: ${form.german}`,
      questionMain: `${form.pronoun} ___`,
      options,
      answer: form.full,
      explanationDe: `Beispiel: ${form.exampleFr}`,
      speakText: form.full,
    };
  });

  const grammarChoicePool = GRAMMAR_TOPICS.flatMap((t) =>
    t.questions
      .filter((q) => q.type === 'choice' && q.options && q.options.length > 0)
      .map((q) => ({topicTitle: t.title, q}))
  );
  const grammarPicked = grammarChoicePool
    .sort(() => Math.random() - 0.5)
    .slice(0, 2);
  const grammarTasks: MissionItem[] = grammarPicked.map(({topicTitle, q}) => ({
    id: `m-gram-${q.id}`,
    category: `Grammatik · ${topicTitle}`,
    promptDe: q.promptDe,
    questionMain: q.sentenceFr,
    options: q.options ?? [],
    answer: q.answer,
    explanationDe: q.explanationDe,
  }));

  return [...vocabTasks, ...verbTasks, ...grammarTasks];
}

export const DailyMission: React.FC<DailyMissionProps> = ({
  missionDoneToday,
  onCompleteMission,
  onExit,
}) => {
  const [deck, setDeck] = useState<MissionItem[]>(() => buildMissionDeck());
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);

  const current = deck[index];
  const progressPct = useMemo(
    () => Math.round(((index + (selected ? 1 : 0)) / deck.length) * 100),
    [index, selected, deck.length]
  );

  const handlePick = (option: string) => {
    if (selected || !current) return;
    setSelected(option);
    if (option === current.answer) {
      playCorrectSound();
      setCorrectCount((prev) => prev + 1);
    } else {
      playWrongSound();
    }
  };

  const handleNext = () => {
    if (index + 1 < deck.length) {
      setIndex((prev) => prev + 1);
      setSelected(null);
    } else {
      setFinished(true);
      const xp = correctCount * 12 + (missionDoneToday ? 15 : 40);
      onCompleteMission(correctCount, deck.length, xp);
    }
  };

  const handleRestart = () => {
    setDeck(buildMissionDeck());
    setIndex(0);
    setSelected(null);
    setCorrectCount(0);
    setFinished(false);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onExit}
          className="text-sm font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Zurück zur Übersicht</span>
        </button>
        <span className="text-xs font-mono text-slate-500">
          {missionDoneToday ? 'Extra-Sprint' : 'Tagesmission (+40 Bonus-XP)'}
        </span>
      </div>

      {!finished && current ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{current.category}</span>
              <span className="tabular-nums">
                Aufgabe {index + 1} / {deck.length}
              </span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-700 transition-all duration-300"
                style={{width: `${progressPct}%`}}
              />
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-sm text-slate-600">{current.promptDe}</p>
            <div className="flex items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-5">
              <p className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                {current.questionMain}
              </p>
              {current.speakText && (
                <button
                  type="button"
                  onClick={() => speakFrench(current.speakText ?? '')}
                  aria-label="Vorlesen"
                  className="p-2 bg-white border border-slate-200 rounded-lg text-blue-700 hover:bg-blue-50 shrink-0"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {current.options.map((opt) => {
              let style =
                'bg-white border-slate-200 text-slate-800 hover:border-blue-600 hover:bg-blue-50/40';
              if (selected !== null) {
                if (opt === current.answer) {
                  style =
                    'bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold';
                } else if (opt === selected) {
                  style = 'bg-rose-50 border-rose-400 text-rose-900';
                } else {
                  style = 'bg-slate-50 border-slate-200 text-slate-400';
                }
              }

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={selected !== null}
                  onClick={() => handlePick(opt)}
                  className={`p-4 text-left text-sm sm:text-base font-medium border rounded-xl transition-colors ${style}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {selected !== null && (
            <div
              className={`p-4 rounded-xl border space-y-2 ${
                selected === current.answer
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              <p className="text-sm font-semibold flex items-center gap-1.5">
                {selected === current.answer ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Stark! (+12 XP)</span>
                  </>
                ) : (
                  <>
                    <X className="w-4 h-4" />
                    <span>Richtig lautet es: {current.answer}</span>
                  </>
                )}
              </p>
              <p className="text-xs">{current.explanationDe}</p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleNext}
                  className="px-5 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800"
                >
                  {index + 1 < deck.length ? 'Weiter' : 'Mission abschließen'}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-5">
          <div className="w-14 h-14 bg-amber-100 text-amber-700 rounded-xl flex items-center justify-center mx-auto">
            <Trophy className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Mission Accomplie !
            </h1>
            <p className="text-sm text-slate-600">
              Du hast <strong className="text-slate-900">{correctCount}</strong> von{' '}
              <strong className="text-slate-900">{deck.length}</strong> Aufgaben richtig gelöst
              und dafür <strong className="text-blue-700">+{correctCount * 12 + (missionDoneToday ? 15 : 40)} XP</strong> gesammelt.
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleRestart}
              className="px-5 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800"
            >
              Noch eine Runde
            </button>
            <button
              type="button"
              onClick={onExit}
              className="px-5 py-2.5 bg-slate-100 text-slate-800 text-sm font-semibold rounded-lg hover:bg-slate-200"
            >
              Zur Übersicht
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
