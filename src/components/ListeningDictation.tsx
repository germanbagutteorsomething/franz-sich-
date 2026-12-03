import React, {useRef, useState} from 'react';
import {AlertCircle, Check, Eye, EyeOff, Volume2, X} from 'lucide-react';
import {LISTENING_PASSAGES} from '../data/curriculum';
import {LearningProgress} from '../types/learning';
import {
  playCorrectSound,
  playHalfMistakeSound,
  playWrongSound,
} from '../utils/sounds';
import {evaluateFrenchAnswer, speakFrench} from '../utils/speech';
import {AccentBar} from './AccentBar';

interface ListeningDictationProps {
  progress: LearningProgress;
  onCompletePassage: (passageId: string, xpEarned: number) => void;
}

export const ListeningDictation: React.FC<ListeningDictationProps> = ({
  progress,
  onCompletePassage,
}) => {
  const [selectedId, setSelectedId] = useState(LISTENING_PASSAGES[0].id);
  const [showTranscript, setShowTranscript] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [dicteeInput, setDicteeInput] = useState('');
  const [checked, setChecked] = useState(false);
  const dicteeRef = useRef<HTMLInputElement | null>(null);

  const passage =
    LISTENING_PASSAGES.find((p) => p.id === selectedId) ?? LISTENING_PASSAGES[0];

  const handleSelectPassage = (id: string) => {
    setSelectedId(id);
    setShowTranscript(false);
    setAnswers({});
    setDicteeInput('');
    setChecked(false);
  };

  const allQuestionsAnswered = passage.questions.every((q) => Boolean(answers[q.id]));
  const canSubmit = allQuestionsAnswered && dicteeInput.trim().length > 0;

  const dicteeEvaluation = evaluateFrenchAnswer(dicteeInput, [passage.dicteeAnswer]);

  const handleEvaluate = () => {
    if (!canSubmit || checked) return;
    setChecked(true);

    const correctQ = passage.questions.filter(
      (q) => answers[q.id] === q.answer
    ).length;

    const dicteeXp =
      dicteeEvaluation.status === 'correct'
        ? 20
        : dicteeEvaluation.status === 'half'
          ? 12
          : 5;

    if (
      correctQ === passage.questions.length &&
      dicteeEvaluation.status === 'correct'
    ) {
      playCorrectSound();
    } else if (
      correctQ === 0 &&
      dicteeEvaluation.status === 'wrong'
    ) {
      playWrongSound();
    } else {
      playHalfMistakeSound();
    }

    const xp = correctQ * 10 + dicteeXp;
    onCompletePassage(passage.id, xp);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <aside className="lg:col-span-4 space-y-2.5">
        {LISTENING_PASSAGES.map((p, idx) => {
          const active = p.id === passage.id;
          const done = progress.listeningCompletedIds.includes(p.id);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => handleSelectPassage(p.id)}
              className={`w-full text-left p-4 rounded-xl border transition-colors flex items-start justify-between gap-3 ${
                active
                  ? 'bg-white border-blue-700 ring-1 ring-blue-700'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div>
                <p className="font-display text-sm font-bold text-slate-900">
                  0{idx + 1}. {p.title}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">{p.unitRef}</p>
              </div>
              <span
                className={`text-xs font-medium shrink-0 ${
                  done ? 'text-emerald-700' : 'text-slate-400'
                }`}
              >
                {done ? 'Fertig' : 'Offen'}
              </span>
            </button>
          );
        })}
      </aside>

      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="border-b border-slate-100 pb-4 space-y-2">
          <p className="text-xs text-slate-500">{passage.unitRef}</p>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            {passage.title}
          </h2>
          <p className="text-sm text-slate-600">{passage.contextDe}</p>
        </div>

        {/* Audio Player Bar */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => speakFrench(passage.audioTextFr, false)}
                className="px-4 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 inline-flex items-center gap-2"
              >
                <Volume2 className="w-4 h-4" />
                <span>Dialog anhören (Normal)</span>
              </button>
              <button
                type="button"
                onClick={() => speakFrench(passage.audioTextFr, true)}
                className="px-3.5 py-2.5 bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-100"
              >
                Langsam (0.7×)
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowTranscript((v) => !v)}
              className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5"
            >
              {showTranscript ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              <span>{showTranscript ? 'Text ausblenden' : 'Text mitlesen'}</span>
            </button>
          </div>

          {showTranscript && (
            <p className="text-sm text-slate-800 bg-white border border-slate-200 rounded-lg p-4 leading-relaxed">
              {passage.audioTextFr}
            </p>
          )}
        </div>

        {/* Comprehension Questions */}
        <div className="space-y-4">
          <h3 className="font-display text-base font-bold text-slate-900">
            1. Hörverstehen-Fragen
          </h3>
          {passage.questions.map((q, idx) => (
            <div key={q.id} className="space-y-2 border border-slate-200 rounded-xl p-4">
              <p className="text-sm font-semibold text-slate-900">
                {idx + 1}. {q.promptDe}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {q.options.map((opt) => {
                  const isPicked = answers[q.id] === opt;
                  let cls =
                    'bg-white border-slate-200 text-slate-700 hover:border-blue-500';
                  if (checked) {
                    if (opt === q.answer) {
                      cls = 'bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold';
                    } else if (isPicked) {
                      cls = 'bg-rose-50 border-rose-400 text-rose-900';
                    }
                  } else if (isPicked) {
                    cls = 'bg-blue-50 border-blue-600 text-blue-900 font-semibold';
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={checked}
                      onClick={() =>
                        setAnswers((prev) => ({...prev, [q.id]: opt}))
                      }
                      className={`p-2.5 text-left text-xs sm:text-sm border rounded-lg transition-colors ${cls}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Mini-Dictée */}
        <div className="space-y-3 border-t border-slate-100 pt-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-slate-900">
              2. Mini-Diktat (Dictée)
            </h3>
            <button
              type="button"
              onClick={() =>
                speakFrench(
                  `${passage.dicteeSentenceBefore}${passage.dicteeAnswer}${passage.dicteeSentenceAfter}`,
                  true
                )
              }
              className="px-3 py-1.5 text-xs font-semibold bg-slate-100 text-slate-800 rounded-lg hover:bg-slate-200 inline-flex items-center gap-1.5"
            >
              <Volume2 className="w-3.5 h-3.5 text-blue-700" />
              <span>Satz einzeln hören</span>
            </button>
          </div>

          <p className="text-xs text-slate-500">{passage.dicteeHintDe}</p>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-2 text-base font-medium text-slate-900">
            <span>{passage.dicteeSentenceBefore}</span>
            <input
              ref={dicteeRef}
              type="text"
              value={dicteeInput}
              onChange={(e) => setDicteeInput(e.target.value)}
              disabled={checked}
              placeholder="Lücke eintippen..."
              className="px-3 py-1.5 w-44 font-mono text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
            <span>{passage.dicteeSentenceAfter}</span>
          </div>

          <AccentBar
            disabled={checked}
            inputRef={dicteeRef}
            currentValue={dicteeInput}
            onChangeValue={setDicteeInput}
            onInsert={(c) => setDicteeInput((prev) => prev + c)}
          />

          {checked && (
            <div
              className={`p-4 rounded-xl border text-sm space-y-1 ${
                dicteeEvaluation.status === 'correct'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : dicteeEvaluation.status === 'half'
                    ? 'bg-amber-50 border-amber-300 text-amber-950'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              {dicteeEvaluation.status === 'correct' ? (
                <p className="font-semibold flex items-center gap-1.5">
                  <Check className="w-4 h-4" />
                  <span>Diktat perfekt geschrieben!</span>
                </p>
              ) : dicteeEvaluation.status === 'half' ? (
                <>
                  <p className="font-semibold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>
                      Halber Fehler – richtig geschrieben: „{passage.dicteeAnswer}“
                    </span>
                  </p>
                  {dicteeEvaluation.reasonDe && (
                    <p className="text-xs text-amber-900">{dicteeEvaluation.reasonDe}</p>
                  )}
                </>
              ) : (
                <p className="font-semibold flex items-center gap-1.5">
                  <X className="w-4 h-4" />
                  <span>Richtige Schreibweise: „{passage.dicteeAnswer}“</span>
                </p>
              )}
            </div>
          )}
        </div>

        <div className="pt-2 flex items-center justify-between">
          {!checked ? (
            <button
              type="button"
              disabled={!canSubmit}
              onClick={handleEvaluate}
              className="px-5 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-40"
            >
              Auswerten
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setAnswers({});
                setDicteeInput('');
                setChecked(false);
              }}
              className="px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800"
            >
              Übung wiederholen
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
