import React, {useMemo, useRef, useState} from 'react';
import {AlertCircle, Check, Flame, RefreshCw, Volume2, X} from 'lucide-react';
import {VERB_ENTRIES} from '../data/curriculum';
import {LearningProgress, VerbEntry, VerbForm} from '../types/learning';
import {
  playCorrectSound,
  playHalfMistakeSound,
  playWrongSound,
} from '../utils/sounds';
import {AnswerStatus, evaluateFrenchAnswer, speakFrench} from '../utils/speech';
import {AccentBar} from './AccentBar';

interface ConjugationLabProps {
  progress: LearningProgress;
  onVerbCorrect: (verbId: string, xpEarned: number) => void;
}

type LabMode = 'explore' | 'sprint';

interface DrillTask {
  verb: VerbEntry;
  form: VerbForm;
}

function buildRandomTask(verbFilter: string): DrillTask {
  const pool =
    verbFilter === 'all'
      ? VERB_ENTRIES
      : VERB_ENTRIES.filter((v) => v.id === verbFilter);
  const verb = pool[Math.floor(Math.random() * pool.length)] ?? VERB_ENTRIES[0];
  const form = verb.forms[Math.floor(Math.random() * verb.forms.length)];
  return {verb, form};
}

export const ConjugationLab: React.FC<ConjugationLabProps> = ({
  progress,
  onVerbCorrect,
}) => {
  const [selectedVerbId, setSelectedVerbId] = useState<string>(VERB_ENTRIES[0].id);
  const [mode, setMode] = useState<LabMode>('explore');

  // Sprint state
  const [sprintFilter, setSprintFilter] = useState<string>('all');
  const [currentTask, setCurrentTask] = useState<DrillTask>(() =>
    buildRandomTask('all')
  );
  const [userInput, setUserInput] = useState('');
  const [combo, setCombo] = useState(0);
  const [feedback, setFeedback] = useState<{
    status: AnswerStatus;
    expected: string;
    reasonDe?: string;
  } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const activeVerb = useMemo(
    () => VERB_ENTRIES.find((v) => v.id === selectedVerbId) ?? VERB_ENTRIES[0],
    [selectedVerbId]
  );

  const handleStartNextTask = (nextFilter = sprintFilter) => {
    setCurrentTask(buildRandomTask(nextFilter));
    setUserInput('');
    setFeedback(null);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const handleSubmitSprint = (e: React.FormEvent) => {
    e.preventDefault();
    if (feedback) return;

    const expectedVerbOnly = `${currentTask.form.stem}${currentTask.form.ending}`;
    const expectedFull = currentTask.form.full;
    const evaluation = evaluateFrenchAnswer(userInput, [expectedVerbOnly, expectedFull]);

    if (evaluation.status === 'correct') {
      playCorrectSound();
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      const xp = nextCombo >= 3 ? 15 : 10;
      onVerbCorrect(currentTask.verb.id, xp);
      speakFrench(expectedFull);
      setFeedback({status: 'correct', expected: expectedFull});
    } else if (evaluation.status === 'half') {
      playHalfMistakeSound();
      onVerbCorrect(currentTask.verb.id, 6);
      speakFrench(expectedFull);
      setFeedback({
        status: 'half',
        expected: expectedFull,
        reasonDe: evaluation.reasonDe,
      });
    } else {
      playWrongSound();
      setCombo(0);
      setFeedback({status: 'wrong', expected: expectedFull});
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs text-slate-500">
            être · avoir · faire · aller · regelmäßige Verben auf -er
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            Verben konjugieren (La conjugaison)
          </h1>
        </div>

        <div
          className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg self-start"
          role="tablist"
          aria-label="Konjugationsmodus"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'explore'}
            onClick={() => setMode('explore')}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              mode === 'explore'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Endungen entdecken
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'sprint'}
            onClick={() => {
              setMode('sprint');
              handleStartNextTask(sprintFilter);
            }}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              mode === 'sprint'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Konjugations-Sprint
          </button>
        </div>
      </div>

      {mode === 'explore' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Verb Selector List */}
          <div className="lg:col-span-4 space-y-2.5">
            {VERB_ENTRIES.map((verb) => {
              const active = verb.id === activeVerb.id;
              const hits = progress.verbCorrectCount[verb.id] ?? 0;
              return (
                <button
                  key={verb.id}
                  type="button"
                  onClick={() => setSelectedVerbId(verb.id)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors flex items-center justify-between gap-3 ${
                    active
                      ? 'bg-white border-blue-700 ring-1 ring-blue-700'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div>
                    <p className="font-display text-base font-bold text-slate-900">
                      {verb.infinitive}{' '}
                      <span className="font-normal text-slate-500 text-sm">
                        ({verb.german})
                      </span>
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {verb.group} · {verb.unitRef}
                    </p>
                  </div>
                  <span className="text-xs font-mono text-slate-500 tabular-nums shrink-0">
                    {hits}× ok
                  </span>
                </button>
              );
            })}
          </div>

          {/* Interactive Conjugation Workbench */}
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-900">
                  {activeVerb.infinitive} – {activeVerb.german}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {activeVerb.group} · {activeVerb.unitRef}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  speakFrench(activeVerb.forms.map((f) => f.full).join('. '))
                }
                className="px-3.5 py-2 text-xs font-semibold bg-blue-50 text-blue-800 border border-blue-200 rounded-lg hover:bg-blue-100 inline-flex items-center gap-1.5 self-start sm:self-auto"
              >
                <Volume2 className="w-4 h-4" />
                <span>Alle Formen anhören</span>
              </button>
            </div>

            {/* Table with Stem / Ending Split */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <th className="py-2.5 pr-4">Pronomen</th>
                    <th className="py-2.5 pr-4">Konjugierte Form (Stamm + Endung)</th>
                    <th className="py-2.5 pr-4 hidden sm:table-cell">Deutsch</th>
                    <th className="py-2.5 pr-4 hidden md:table-cell">Beispiel</th>
                    <th className="py-2.5 text-right">Audio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {activeVerb.forms.map((form) => (
                    <tr key={form.pronounKey} className="hover:bg-slate-50">
                      <td className="py-3 pr-4 font-mono text-slate-600 whitespace-nowrap">
                        {form.pronoun}
                      </td>
                      <td className="py-3 pr-4 font-mono text-base font-semibold whitespace-nowrap">
                        <span className="text-slate-900">{form.stem}</span>
                        <span className="text-blue-700 underline decoration-blue-300 underline-offset-4">
                          {form.ending}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-slate-600 hidden sm:table-cell">
                        {form.german}
                      </td>
                      <td className="py-3 pr-4 text-slate-700 hidden md:table-cell">
                        {form.exampleFr}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => speakFrench(form.full)}
                          aria-label={`${form.full} anhören`}
                          className="p-2 rounded-md border border-slate-200 text-blue-700 hover:bg-blue-50"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-sm text-slate-700">
              <strong className="text-slate-900">Merkregel für Klasse 7:</strong>{' '}
              {activeVerb.usageTip}
            </div>
          </div>
        </div>
      ) : (
        /* Sprint Mode */
        <div className="max-w-2xl mx-auto space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4">
            <div className="flex items-center gap-2">
              <label htmlFor="verb-filter" className="text-xs font-medium text-slate-600">
                Verbauswahl:
              </label>
              <select
                id="verb-filter"
                value={sprintFilter}
                onChange={(e) => {
                  const val = e.target.value;
                  setSprintFilter(val);
                  handleStartNextTask(val);
                }}
                className="text-sm bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 text-slate-900"
              >
                <option value="all">Alle 6 Verben gemischt</option>
                {VERB_ENTRIES.map((v) => (
                  <option key={v.id} value={v.id}>
                    Nur {v.infinitive} ({v.german})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 text-xs font-semibold text-amber-700">
              <Flame className="w-4 h-4" />
              <span className="tabular-nums">Combo: {combo}× in Folge</span>
            </div>
          </div>

          <form
            onSubmit={handleSubmitSprint}
            className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
          >
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>
                Infinitiv: <strong className="text-slate-900">{currentTask.verb.infinitive}</strong> ({currentTask.verb.german})
              </span>
              <span>{currentTask.verb.group}</span>
            </div>

            <div className="space-y-2">
              <p className="text-sm text-slate-600">
                Ergänze die richtige Verbform für{' '}
                <strong className="text-slate-900">„{currentTask.form.german}“</strong>:
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <span className="font-mono text-2xl font-bold text-blue-700">
                  {currentTask.form.pronoun}
                </span>
                <input
                  ref={inputRef}
                  type="text"
                  value={userInput}
                  onChange={(e) => setUserInput(e.target.value)}
                  disabled={feedback !== null}
                  placeholder="Verbform..."
                  autoFocus
                  className="flex-1 min-w-[180px] px-4 py-2.5 text-lg font-mono bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>
            </div>

            <AccentBar
              disabled={feedback !== null}
              inputRef={inputRef}
              currentValue={userInput}
              onChangeValue={setUserInput}
              onInsert={(c) => setUserInput((prev) => prev + c)}
            />

            {feedback && (
              <div
                className={`p-4 rounded-lg border space-y-2 ${
                  feedback.status === 'correct'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : feedback.status === 'half'
                      ? 'bg-amber-50 border-amber-300 text-amber-950'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-sm flex items-center gap-1.5">
                    {feedback.status === 'correct' ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Super! „{feedback.expected}“ ist genau richtig.</span>
                      </>
                    ) : feedback.status === 'half' ? (
                      <>
                        <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                        <span>Halber Fehler – „{feedback.expected}“ (+6 XP)</span>
                      </>
                    ) : (
                      <>
                        <X className="w-4 h-4" />
                        <span>Richtig wäre: „{feedback.expected}“</span>
                      </>
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => speakFrench(feedback.expected)}
                    className="px-2.5 py-1 text-xs font-medium bg-white border border-slate-200 rounded text-slate-800 inline-flex items-center gap-1"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Hören</span>
                  </button>
                </div>
                {feedback.reasonDe && (
                  <p className="text-xs font-medium text-amber-900">{feedback.reasonDe}</p>
                )}
                <p className="text-xs opacity-90">
                  Beispiel: {currentTask.form.exampleFr}
                </p>
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              {!feedback ? (
                <button
                  type="submit"
                  disabled={!userInput.trim()}
                  className="px-5 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-40 transition-colors"
                >
                  Prüfen
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleStartNextTask()}
                  className="px-5 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 inline-flex items-center gap-2 transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Nächstes Verb</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => handleStartNextTask()}
                className="text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                Neue Aufgabe
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
