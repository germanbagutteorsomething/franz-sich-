import React, {useMemo, useRef, useState} from 'react';
import {AlertCircle, Check, RefreshCw, Volume2, X} from 'lucide-react';
import {GRAMMAR_TOPICS} from '../data/curriculum';
import {GrammarTopic, LearningProgress} from '../types/learning';
import {
  playCorrectSound,
  playHalfMistakeSound,
  playWrongSound,
} from '../utils/sounds';
import {
  AnswerStatus,
  evaluateFrenchAnswer,
  normalizeFrenchAnswer,
  speakFrench,
} from '../utils/speech';
import {AccentBar} from './AccentBar';

interface GrammarQuizzesProps {
  progress: LearningProgress;
  onCompleteQuiz: (topicId: string, scorePct: number, xpEarned: number) => void;
}

export const GrammarQuizzes: React.FC<GrammarQuizzesProps> = ({
  progress,
  onCompleteQuiz,
}) => {
  const [selectedTopicId, setSelectedTopicId] = useState<string>(
    GRAMMAR_TOPICS[0].id
  );
  const [quizStarted, setQuizStarted] = useState(false);
  const [questionIdx, setQuestionIdx] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [typedInput, setTypedInput] = useState('');
  const [answered, setAnswered] = useState<{
    status: AnswerStatus;
    expected: string;
    reasonDe?: string;
  } | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [finishedScore, setFinishedScore] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const topic: GrammarTopic = useMemo(
    () =>
      GRAMMAR_TOPICS.find((t) => t.id === selectedTopicId) ?? GRAMMAR_TOPICS[0],
    [selectedTopicId]
  );

  const resetQuizState = () => {
    setQuestionIdx(0);
    setSelectedChoice(null);
    setTypedInput('');
    setAnswered(null);
    setCorrectCount(0);
    setFinishedScore(null);
  };

  const handleSelectTopic = (id: string) => {
    setSelectedTopicId(id);
    setQuizStarted(false);
    resetQuizState();
  };

  const activeQuestion = topic.questions[questionIdx];

  const handleCheckAnswer = (userValue: string) => {
    if (!activeQuestion || answered) return;

    const acceptable = [
      activeQuestion.answer,
      ...(activeQuestion.acceptableAnswers ?? []),
    ];

    let status: AnswerStatus;
    let reasonDe: string | undefined;

    if (activeQuestion.type === 'choice') {
      const normalizedUser = normalizeFrenchAnswer(userValue);
      const isMatch = acceptable.some(
        (ans) => normalizeFrenchAnswer(ans) === normalizedUser
      );
      status = isMatch ? 'correct' : 'wrong';
    } else {
      const evaluation = evaluateFrenchAnswer(userValue, acceptable);
      status = evaluation.status;
      reasonDe = evaluation.reasonDe;
    }

    if (status === 'correct') {
      playCorrectSound();
      setCorrectCount((prev) => prev + 1);
    } else if (status === 'half') {
      playHalfMistakeSound();
      setCorrectCount((prev) => prev + 0.5);
    } else {
      playWrongSound();
    }

    setAnswered({status, expected: activeQuestion.answer, reasonDe});
  };

  const handleNextQuestion = () => {
    if (questionIdx + 1 < topic.questions.length) {
      setQuestionIdx((prev) => prev + 1);
      setSelectedChoice(null);
      setTypedInput('');
      setAnswered(null);
    } else {
      const scorePct = Math.round((correctCount / topic.questions.length) * 100);
      setFinishedScore(scorePct);
      const xp = Math.max(10, Math.round(correctCount * 12));
      onCompleteQuiz(topic.id, scorePct, xp);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="border-b border-slate-200 pb-6">
        <p className="text-xs text-slate-500">
          Cornelsen À plus! 1 · Découvertes 1 · Regeln & interaktive Tests
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
          Grammatik-Werkstatt & Quizze
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Topic Selector Sidebar */}
        <aside className="lg:col-span-4 space-y-2.5">
          {GRAMMAR_TOPICS.map((t, index) => {
            const active = t.id === topic.id;
            const best = progress.grammarBestScores[t.id];
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleSelectTopic(t.id)}
                className={`w-full text-left p-4 rounded-xl border transition-colors flex items-start justify-between gap-3 ${
                  active
                    ? 'bg-white border-blue-700 ring-1 ring-blue-700'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div>
                  <p className="font-display text-sm font-bold text-slate-900">
                    0{index + 1}. {t.title}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">{t.curriculumNote}</p>
                </div>
                <span
                  className={`text-xs font-mono shrink-0 tabular-nums ${
                    typeof best === 'number' && best >= 80
                      ? 'text-emerald-700 font-semibold'
                      : 'text-slate-400'
                  }`}
                >
                  {typeof best === 'number' ? `${best} %` : 'Neu'}
                </span>
              </button>
            );
          })}
        </aside>

        {/* Main Content: Rule Reference + Interactive Quiz */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
            <div>
              <p className="text-xs text-slate-500">{topic.curriculumNote}</p>
              <h2 className="font-display text-2xl font-bold text-slate-900 mt-0.5">
                {topic.title}
              </h2>
            </div>

            {!quizStarted ? (
              <button
                type="button"
                onClick={() => {
                  resetQuizState();
                  setQuizStarted(true);
                }}
                className="px-5 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                Quiz starten ({topic.questions.length} Fragen)
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setQuizStarted(false);
                  resetQuizState();
                }}
                className="px-3.5 py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-200 whitespace-nowrap shrink-0"
              >
                Zurück zur Regel
              </button>
            )}
          </div>

          {!quizStarted ? (
            /* Rule Summary View */
            <div className="space-y-6">
              <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                {topic.summaryDe}
              </p>

              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                {topic.rules.map((rule) => (
                  <div key={rule.label} className="p-4 sm:p-5 bg-slate-50/50 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <h3 className="font-display text-sm font-bold text-slate-900">
                        {rule.label}
                      </h3>
                      <span className="font-mono text-xs text-blue-800 font-medium">
                        {rule.pattern}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 pt-1">
                      <div className="text-sm">
                        <p className="font-medium text-slate-900">{rule.exampleFr}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{rule.exampleDe}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => speakFrench(rule.exampleFr)}
                        aria-label="Beispiel anhören"
                        className="p-2 bg-white border border-slate-200 rounded-md text-blue-700 hover:bg-blue-50 shrink-0"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : finishedScore !== null ? (
            /* Quiz Finished Summary */
            <div className="py-6 text-center space-y-5 max-w-md mx-auto">
              <p className="text-xs font-mono text-slate-500">Ergebnis · {topic.title}</p>
              <p className="font-display text-4xl font-bold text-slate-900 tabular-nums">
                {finishedScore} %
              </p>
              <p className="text-sm text-slate-600">
                Du hast <strong className="text-slate-900">{correctCount}</strong> von{' '}
                <strong className="text-slate-900">{topic.questions.length}</strong> Fragen
                richtig beantwortet
                {finishedScore >= 80
                  ? ' und das Thema erfolgreich gemeistert!'
                  : '. Schau dir die Regel noch einmal kurz an und probiere es erneut.'}
              </p>
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    resetQuizState();
                    setQuizStarted(true);
                  }}
                  className="px-4 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Nochmal spielen</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQuizStarted(false);
                    resetQuizState();
                  }}
                  className="px-4 py-2.5 bg-slate-100 text-slate-800 text-sm font-semibold rounded-lg hover:bg-slate-200"
                >
                  Regeln ansehen
                </button>
              </div>
            </div>
          ) : activeQuestion ? (
            /* Active Quiz Question */
            <div className="space-y-6">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  Frage{' '}
                  <strong className="text-slate-900 tabular-nums">
                    {questionIdx + 1}
                  </strong>{' '}
                  von {topic.questions.length}
                </span>
                <span className="tabular-nums">Richtig bisher: {correctCount}</span>
              </div>

              <div className="space-y-2">
                <p className="text-sm text-slate-600">{activeQuestion.promptDe}</p>
                <p className="font-display text-xl sm:text-2xl font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl p-4">
                  {activeQuestion.sentenceFr}
                </p>
              </div>

              {activeQuestion.type === 'choice' && activeQuestion.options ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeQuestion.options.map((opt) => {
                    const isSelected = selectedChoice === opt;
                    const isCorrectOpt =
                      normalizeFrenchAnswer(opt) ===
                      normalizeFrenchAnswer(activeQuestion.answer);

                    let btnStyle =
                      'bg-white border-slate-200 text-slate-800 hover:border-blue-600 hover:bg-blue-50/40';
                    if (answered) {
                      if (isCorrectOpt) {
                        btnStyle =
                          'bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold';
                      } else if (isSelected) {
                        btnStyle = 'bg-rose-50 border-rose-400 text-rose-900';
                      } else {
                        btnStyle = 'bg-slate-50 border-slate-200 text-slate-400';
                      }
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={answered !== null}
                        onClick={() => {
                          setSelectedChoice(opt);
                          handleCheckAnswer(opt);
                        }}
                        className={`p-4 text-left text-base font-medium border rounded-xl transition-colors ${btnStyle}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleCheckAnswer(typedInput);
                  }}
                  className="space-y-4"
                >
                  <input
                    ref={inputRef}
                    type="text"
                    value={typedInput}
                    onChange={(e) => setTypedInput(e.target.value)}
                    disabled={answered !== null}
                    placeholder="Lösung eingeben..."
                    className="w-full px-4 py-3 text-base font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600 focus:bg-white"
                  />
                  <AccentBar
                    disabled={answered !== null}
                    inputRef={inputRef}
                    currentValue={typedInput}
                    onChangeValue={setTypedInput}
                    onInsert={(c) => setTypedInput((prev) => prev + c)}
                  />
                  {!answered && (
                    <button
                      type="submit"
                      disabled={!typedInput.trim()}
                      className="px-5 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-40"
                    >
                      Antwort prüfen
                    </button>
                  )}
                </form>
              )}

              {answered && (
                <div
                  className={`p-4 rounded-xl border space-y-2 ${
                    answered.status === 'correct'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : answered.status === 'half'
                        ? 'bg-amber-50 border-amber-300 text-amber-950'
                        : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  <p className="text-sm font-semibold flex items-center gap-1.5">
                    {answered.status === 'correct' ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Richtig!</span>
                      </>
                    ) : answered.status === 'half' ? (
                      <>
                        <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                        <span>
                          Halber Fehler – gemeint &amp; richtig geschrieben:{' '}
                          <strong>{answered.expected}</strong>
                        </span>
                      </>
                    ) : (
                      <>
                        <X className="w-4 h-4" />
                        <span>Richtig wäre: {answered.expected}</span>
                      </>
                    )}
                  </p>
                  {answered.reasonDe && (
                    <p className="text-xs font-medium text-amber-900">
                      {answered.reasonDe}
                    </p>
                  )}
                  <p className="text-xs leading-relaxed">{activeQuestion.explanationDe}</p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={handleNextQuestion}
                      className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800"
                    >
                      {questionIdx + 1 < topic.questions.length
                        ? 'Nächste Frage'
                        : 'Ergebnis anzeigen'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
