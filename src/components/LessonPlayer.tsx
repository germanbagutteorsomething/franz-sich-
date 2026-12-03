import React, {useRef, useState} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Eye,
  EyeOff,
  Volume2,
  X,
} from 'lucide-react';
import {CURRICULUM_UNITS} from '../data/curriculum';
import {LessonDefinition} from '../types/learning';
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

interface LessonPlayerProps {
  lesson: LessonDefinition;
  nextLesson?: LessonDefinition;
  alreadyCompleted: boolean;
  onCompleteLesson: (lessonId: string, xpEarned: number) => void;
  onOpenLesson: (lesson: LessonDefinition) => void;
  onPracticeUnitVocab: (unitId: string) => void;
  onBack: () => void;
}

type LessonStep = 'dialogue' | 'rule' | 'practice' | 'done';

export const LessonPlayer: React.FC<LessonPlayerProps> = ({
  lesson,
  nextLesson,
  alreadyCompleted,
  onCompleteLesson,
  onOpenLesson,
  onPracticeUnitVocab,
  onBack,
}) => {
  const [step, setStep] = useState<LessonStep>('dialogue');
  const [showTranslations, setShowTranslations] = useState(true);
  const [taskIndex, setTaskIndex] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [taskFeedback, setTaskFeedback] = useState<{
    status: AnswerStatus;
    expected: string;
    reasonDe?: string;
  } | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const unit = CURRICULUM_UNITS.find((u) => u.id === lesson.unitId);
  const currentTask = lesson.tasks[taskIndex];

  const handlePlayAllDialogue = (slow = false) => {
    const fullText = lesson.dialogueLines.map((l) => l.fr).join(' ');
    speakFrench(fullText, slow);
  };

  const handleCheckTask = (value: string) => {
    if (!currentTask || taskFeedback) return;
    const validAnswers = [
      currentTask.answer,
      ...(currentTask.acceptableAnswers ?? []),
    ];

    let status: AnswerStatus;
    let reasonDe: string | undefined;

    if (currentTask.type === 'choice') {
      const normUser = normalizeFrenchAnswer(value);
      const isMatch = validAnswers.some(
        (ans) => normalizeFrenchAnswer(ans) === normUser
      );
      status = isMatch ? 'correct' : 'wrong';
    } else {
      const evaluation = evaluateFrenchAnswer(value, validAnswers);
      status = evaluation.status;
      reasonDe = evaluation.reasonDe;
    }

    if (status === 'correct') {
      playCorrectSound();
      setCorrectCount((prev) => prev + 1);
      speakFrench(currentTask.answer);
    } else if (status === 'half') {
      playHalfMistakeSound();
      setCorrectCount((prev) => prev + 0.5);
      speakFrench(currentTask.answer);
    } else {
      playWrongSound();
    }

    setTaskFeedback({status, expected: currentTask.answer, reasonDe});
  };

  const handleNextTask = () => {
    if (taskIndex + 1 < lesson.tasks.length) {
      setTaskIndex((prev) => prev + 1);
      setSelectedChoice(null);
      setTypedAnswer('');
      setTaskFeedback(null);
    } else {
      setStep('done');
      const xp = alreadyCompleted ? 15 : Math.round(35 + correctCount * 5);
      onCompleteLesson(lesson.id, xp);
    }
  };

  const stepOrder: {id: LessonStep; label: string}[] = [
    {id: 'dialogue', label: '1. Dialog'},
    {id: 'rule', label: '2. Regel'},
    {id: 'practice', label: `3. Üben (${lesson.tasks.length})`},
    {id: 'done', label: '4. Abschluss'},
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="text-sm font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Zurück zu {unit?.number ?? 'den Lektionen'}</span>
        </button>
        <span className="text-xs font-mono text-slate-500">
          {unit?.cornelsenRef} · ca. {lesson.durationMin} Min.
        </span>
      </div>

      {/* Lesson Title + Progress Steps */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {lesson.title}
          </h1>
          <p className="text-sm text-slate-600">{lesson.subtitleDe}</p>
        </div>

        <div className="grid grid-cols-4 gap-2" role="tablist" aria-label="Lektionsschritte">
          {stepOrder.map((s) => {
            const active = step === s.id;
            return (
              <button
                key={s.id}
                type="button"
                disabled={s.id === 'done' && step !== 'done'}
                onClick={() => {
                  if (s.id !== 'done') setStep(s.id);
                }}
                className={`py-2 px-2 text-xs font-semibold rounded-lg border text-center transition-colors ${
                  active
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 disabled:opacity-50'
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* STEP 1: DIALOGUE */}
      {step === 'dialogue' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <p className="text-xs text-slate-500">Schritt 1 · Einstieg & Zuhören</p>
              <h2 className="font-display text-xl font-bold text-slate-900">
                {lesson.dialogueTitle}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handlePlayAllDialogue(false)}
                className="px-3.5 py-2 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800 inline-flex items-center gap-1.5"
              >
                <Volume2 className="w-4 h-4" />
                <span>Dialog anhören</span>
              </button>
              <button
                type="button"
                onClick={() => handlePlayAllDialogue(true)}
                className="px-3 py-2 bg-slate-100 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-200"
              >
                0.7× Langsam
              </button>
              <button
                type="button"
                onClick={() => setShowTranslations((v) => !v)}
                className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
              >
                {showTranslations ? (
                  <EyeOff className="w-3.5 h-3.5" />
                ) : (
                  <Eye className="w-3.5 h-3.5" />
                )}
                <span>{showTranslations ? 'Deutsch ausblenden' : 'Deutsch zeigen'}</span>
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {lesson.dialogueLines.map((line, idx) => (
              <div
                key={idx}
                className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-xs font-mono font-semibold text-blue-800">
                    {line.speaker}
                  </p>
                  <p className="text-base font-medium text-slate-900">{line.fr}</p>
                  {showTranslations && (
                    <p className="text-xs sm:text-sm text-slate-600">{line.de}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => speakFrench(line.fr)}
                  aria-label={`${line.speaker} anhören`}
                  className="p-2 bg-white border border-slate-200 rounded-lg text-blue-700 hover:bg-blue-50 shrink-0"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => setStep('rule')}
              className="px-5 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 inline-flex items-center gap-2"
            >
              <span>Weiter zur Regel</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: RULE */}
      {step === 'rule' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <p className="text-xs text-slate-500">Schritt 2 · Verstehen</p>
            <h2 className="font-display text-xl font-bold text-slate-900 mt-0.5">
              {lesson.ruleTitle}
            </h2>
          </div>

          <p className="text-base text-slate-700 leading-relaxed">
            {lesson.ruleExplanationDe}
          </p>

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
            {lesson.ruleHighlights.map((item) => (
              <div
                key={item.fr}
                className="p-4 bg-slate-50/70 flex items-center justify-between gap-4"
              >
                <div className="space-y-0.5">
                  <p className="font-mono text-sm sm:text-base font-semibold text-blue-900">
                    {item.fr}
                  </p>
                  <p className="text-xs sm:text-sm text-slate-600">{item.de}</p>
                </div>
                <button
                  type="button"
                  onClick={() => speakFrench(item.fr.replace(/·/g, ','))}
                  aria-label="Beispiel anhören"
                  className="p-2 bg-white border border-slate-200 rounded-lg text-blue-700 hover:bg-blue-50 shrink-0"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep('dialogue')}
              className="px-4 py-2 bg-slate-100 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-200"
            >
              Zurück zum Dialog
            </button>
            <button
              type="button"
              onClick={() => {
                setTaskIndex(0);
                setSelectedChoice(null);
                setTypedAnswer('');
                setTaskFeedback(null);
                setCorrectCount(0);
                setStep('practice');
              }}
              className="px-5 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 inline-flex items-center gap-2"
            >
              <span>Jetzt üben ({lesson.tasks.length} Aufgaben)</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: PRACTICE */}
      {step === 'practice' && currentTask && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Schritt 3 · Aufgabe{' '}
              <strong className="text-slate-900 tabular-nums">{taskIndex + 1}</strong> von{' '}
              {lesson.tasks.length}
            </span>
            <span className="tabular-nums">Richtig: {correctCount}</span>
          </div>

          <div className="space-y-2">
            <p className="text-sm text-slate-600">{currentTask.promptDe}</p>
            <p className="font-display text-xl sm:text-2xl font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl p-4">
              {currentTask.sentenceFr}
            </p>
          </div>

          {currentTask.type === 'choice' && currentTask.options ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {currentTask.options.map((opt) => {
                let cls =
                  'bg-white border-slate-200 text-slate-900 hover:border-blue-600';
                if (taskFeedback) {
                  if (
                    normalizeFrenchAnswer(opt) ===
                    normalizeFrenchAnswer(currentTask.answer)
                  ) {
                    cls = 'bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold';
                  } else if (opt === selectedChoice) {
                    cls = 'bg-rose-50 border-rose-400 text-rose-900';
                  } else {
                    cls = 'bg-slate-50 border-slate-200 text-slate-400';
                  }
                }
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={taskFeedback !== null}
                    onClick={() => {
                      setSelectedChoice(opt);
                      handleCheckTask(opt);
                    }}
                    className={`p-4 text-left text-base border rounded-xl transition-colors ${cls}`}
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
                handleCheckTask(typedAnswer);
              }}
              className="space-y-4"
            >
              <input
                ref={inputRef}
                type="text"
                value={typedAnswer}
                disabled={taskFeedback !== null}
                autoFocus
                onChange={(e) => setTypedAnswer(e.target.value)}
                placeholder="Französische Lösung eintippen..."
                className="w-full px-4 py-3 text-base font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600 focus:bg-white"
              />
              <AccentBar
                disabled={taskFeedback !== null}
                inputRef={inputRef}
                currentValue={typedAnswer}
                onChangeValue={setTypedAnswer}
                onInsert={(c) => setTypedAnswer((prev) => prev + c)}
              />
              {!taskFeedback && (
                <button
                  type="submit"
                  disabled={!typedAnswer.trim()}
                  className="px-5 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-40"
                >
                  Antwort prüfen
                </button>
              )}
            </form>
          )}

          {taskFeedback && (
            <div
              className={`p-4 rounded-xl border space-y-2 ${
                taskFeedback.status === 'correct'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : taskFeedback.status === 'half'
                    ? 'bg-amber-50 border-amber-300 text-amber-950'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              <p className="text-sm font-semibold flex items-center gap-1.5">
                {taskFeedback.status === 'correct' ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Richtig!</span>
                  </>
                ) : taskFeedback.status === 'half' ? (
                  <>
                    <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>
                      Halber Fehler – gemeint &amp; richtig geschrieben:{' '}
                      <strong>{taskFeedback.expected}</strong>
                    </span>
                  </>
                ) : (
                  <>
                    <X className="w-4 h-4" />
                    <span>Richtig wäre: {taskFeedback.expected}</span>
                  </>
                )}
              </p>
              {taskFeedback.reasonDe && (
                <p className="text-xs font-medium text-amber-900">
                  {taskFeedback.reasonDe}
                </p>
              )}
              <p className="text-xs leading-relaxed">{currentTask.explanationDe}</p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleNextTask}
                  className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800"
                >
                  {taskIndex + 1 < lesson.tasks.length
                    ? 'Nächste Aufgabe'
                    : 'Lektion abschließen'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* STEP 4: DONE */}
      {step === 'done' && (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-5">
          <div className="w-14 h-14 bg-emerald-100 text-emerald-700 rounded-xl flex items-center justify-center mx-auto">
            <Award className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Bravo ! Lektion abgeschlossen
            </h2>
            <p className="text-sm text-slate-600">
              Du hast <strong>{correctCount}</strong> von{' '}
              <strong>{lesson.tasks.length}</strong> Übungen richtig gelöst und{' '}
              <strong className="text-blue-700">
                +{alreadyCompleted ? 15 : Math.round(35 + correctCount * 5)} XP
              </strong>{' '}
              gesammelt.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {nextLesson && (
              <button
                type="button"
                onClick={() => {
                  setStep('dialogue');
                  setTaskIndex(0);
                  setSelectedChoice(null);
                  setTypedAnswer('');
                  setTaskFeedback(null);
                  setCorrectCount(0);
                  onOpenLesson(nextLesson);
                }}
                className="px-5 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 inline-flex items-center gap-2"
              >
                <span>Nächste Lektion: {nextLesson.title}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onPracticeUnitVocab(lesson.unitId)}
              className="px-4 py-2.5 bg-slate-100 text-slate-800 text-sm font-semibold rounded-lg hover:bg-slate-200"
            >
              Vokabeln dieser Unité tippen
            </button>
            <button
              type="button"
              onClick={onBack}
              className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900"
            >
              Zur Lektions-Übersicht
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
