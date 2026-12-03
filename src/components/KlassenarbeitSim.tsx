import React, {useRef, useState} from 'react';
import {AlertCircle, Award, Check, ClipboardCheck, Volume2, X} from 'lucide-react';
import {KLASSENARBEIT_EXAMS} from '../data/curriculum';
import {LearningProgress} from '../types/learning';
import {
  playCorrectSound,
  playHalfMistakeSound,
  playWrongSound,
} from '../utils/sounds';
import {evaluateFrenchAnswer, speakFrench} from '../utils/speech';
import {AccentBar, insertCharAtCursor} from './AccentBar';

interface KlassenarbeitSimProps {
  progress: LearningProgress;
  onCompleteExam: (examId: string, scorePct: number, xpEarned: number) => void;
}

function getGermanGradeLabel(pct: number): string {
  if (pct >= 88) return 'Sehr gut (Note 1)';
  if (pct >= 75) return 'Gut (Note 2)';
  if (pct >= 60) return 'Befriedigend (Note 3)';
  if (pct >= 45) return 'Ausreichend (Note 4)';
  return 'Weiter üben';
}

export const KlassenarbeitSim: React.FC<KlassenarbeitSimProps> = ({
  progress,
  onCompleteExam,
}) => {
  const [selectedExamId, setSelectedExamId] = useState(KLASSENARBEIT_EXAMS[0].id);
  const [listeningAnswers, setListeningAnswers] = useState<Record<string, string>>({});
  const [readingAnswers, setReadingAnswers] = useState<Record<string, string>>({});
  const [grammarAnswers, setGrammarAnswers] = useState<Record<string, string>>({});
  const [activeGrammarInputId, setActiveGrammarInputId] = useState<string | null>(null);
  const [writingText, setWritingText] = useState('');
  const [checkedChecklist, setCheckedChecklist] = useState<Record<number, boolean>>({});
  const [submittedScore, setSubmittedScore] = useState<{
    points: number;
    maxPoints: number;
    pct: number;
  } | null>(null);

  const grammarInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const exam =
    KLASSENARBEIT_EXAMS.find((e) => e.id === selectedExamId) ?? KLASSENARBEIT_EXAMS[0];

  const resetExam = (nextId: string) => {
    setSelectedExamId(nextId);
    setListeningAnswers({});
    setReadingAnswers({});
    setGrammarAnswers({});
    setActiveGrammarInputId(null);
    setWritingText('');
    setCheckedChecklist({});
    setSubmittedScore(null);
  };

  const wordCount = writingText.trim()
    ? writingText.trim().split(/\s+/).length
    : 0;

  const handleSubmitExam = () => {
    if (submittedScore) return;

    let points = 0;
    const listeningMax = exam.listeningQuestions.length;
    const readingMax = exam.readingQuestions.length;
    const grammarMax = exam.grammarItems.length;
    const writingMax = exam.writingChecklistDe.length;
    const maxPoints = listeningMax + readingMax + grammarMax + writingMax;

    for (const q of exam.listeningQuestions) {
      if (listeningAnswers[q.id] === q.answer) points += 1;
    }
    for (const q of exam.readingQuestions) {
      if (readingAnswers[q.id] === q.answer) points += 1;
    }
    for (const g of exam.grammarItems) {
      const evalRes = evaluateFrenchAnswer(grammarAnswers[g.id] ?? '', [
        g.answer,
        ...(g.acceptableAnswers ?? []),
      ]);
      if (evalRes.status === 'correct') points += 1;
      else if (evalRes.status === 'half') points += 0.5;
    }
    if (wordCount >= 12) {
      exam.writingChecklistDe.forEach((_, idx) => {
        if (checkedChecklist[idx]) points += 1;
      });
    }

    const pct = Math.round((points / maxPoints) * 100);
    if (pct >= 75) {
      playCorrectSound();
    } else if (pct >= 45) {
      playHalfMistakeSound();
    } else {
      playWrongSound();
    }

    setSubmittedScore({points, maxPoints, pct});
    onCompleteExam(exam.id, pct, Math.max(20, Math.round(points * 8)));
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Cornelsen À plus! 1 · Klassenarbeiten-Training für Gymnasium NRW
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            Fit für die Klassenarbeit
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          {KLASSENARBEIT_EXAMS.map((ex, idx) => {
            const active = ex.id === exam.id;
            const best = progress.examBestScores[ex.id];
            return (
              <button
                key={ex.id}
                type="button"
                onClick={() => resetExam(ex.id)}
                className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg border transition-colors ${
                  active
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                Klassenarbeit {idx + 1}
                {typeof best === 'number' ? ` (${best} %)` : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* Exam Meta Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">{exam.title}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {exam.unitRange} · {exam.durationHint}
          </p>
        </div>
        {submittedScore && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-2 text-right">
            <p className="font-display text-lg font-bold text-blue-900 tabular-nums">
              {submittedScore.points} / {submittedScore.maxPoints} Punkte ({submittedScore.pct} %)
            </p>
            <p className="text-xs font-medium text-blue-800">
              {getGermanGradeLabel(submittedScore.pct)}
            </p>
          </div>
        )}
      </div>

      {/* Teil 1: Hörverstehen */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-lg font-bold text-slate-900">
            {exam.listeningTitle}
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => speakFrench(exam.listeningAudioFr, false)}
              className="px-3.5 py-2 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800 inline-flex items-center gap-1.5"
            >
              <Volume2 className="w-4 h-4" />
              <span>Anhören</span>
            </button>
            <button
              type="button"
              onClick={() => speakFrench(exam.listeningAudioFr, true)}
              className="px-3 py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-200"
            >
              Langsam
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {exam.listeningQuestions.map((q) => (
            <div key={q.id} className="border border-slate-200 rounded-lg p-4 space-y-2.5">
              <p className="text-sm font-semibold text-slate-900">{q.promptDe}</p>
              <div className="space-y-1.5">
                {q.options.map((opt) => {
                  const picked = listeningAnswers[q.id] === opt;
                  let cls = 'bg-white border-slate-200 text-slate-700 hover:border-blue-500';
                  if (submittedScore) {
                    if (opt === q.answer) cls = 'bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold';
                    else if (picked) cls = 'bg-rose-50 border-rose-400 text-rose-900';
                  } else if (picked) {
                    cls = 'bg-blue-50 border-blue-600 text-blue-900 font-semibold';
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={submittedScore !== null}
                      onClick={() =>
                        setListeningAnswers((prev) => ({...prev, [q.id]: opt}))
                      }
                      className={`w-full text-left px-3 py-2 text-xs sm:text-sm border rounded-md transition-colors ${cls}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Teil 2: Leseverstehen */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <h3 className="font-display text-lg font-bold text-slate-900">
          {exam.readingTitle}
        </h3>
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-sm sm:text-base text-slate-900 leading-relaxed">
          {exam.readingTextFr}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {exam.readingQuestions.map((q) => (
            <div key={q.id} className="border border-slate-200 rounded-lg p-4 space-y-2.5">
              <p className="text-sm font-semibold text-slate-900">{q.promptDe}</p>
              <div className="space-y-1.5">
                {q.options.map((opt) => {
                  const picked = readingAnswers[q.id] === opt;
                  let cls = 'bg-white border-slate-200 text-slate-700 hover:border-blue-500';
                  if (submittedScore) {
                    if (opt === q.answer) cls = 'bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold';
                    else if (picked) cls = 'bg-rose-50 border-rose-400 text-rose-900';
                  } else if (picked) {
                    cls = 'bg-blue-50 border-blue-600 text-blue-900 font-semibold';
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={submittedScore !== null}
                      onClick={() =>
                        setReadingAnswers((prev) => ({...prev, [q.id]: opt}))
                      }
                      className={`w-full text-left px-3 py-2 text-xs border rounded-md transition-colors ${cls}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Teil 3: Grammatik & Wortschatz */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <h3 className="font-display text-lg font-bold text-slate-900">
          Teil 3: Grammatik & Wortschatz (Lückentext)
        </h3>

        <AccentBar
          disabled={submittedScore !== null || !activeGrammarInputId}
          onInsert={(char) => {
            if (!activeGrammarInputId) return;
            const el = grammarInputRefs.current[activeGrammarInputId];
            const cur = grammarAnswers[activeGrammarInputId] ?? '';
            insertCharAtCursor(el, cur, char, (nextVal) => {
              setGrammarAnswers((prev) => ({
                ...prev,
                [activeGrammarInputId]: nextVal,
              }));
            });
          }}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {exam.grammarItems.map((g, idx) => {
            const userVal = grammarAnswers[g.id] ?? '';
            const evalRes =
              submittedScore !== null
                ? evaluateFrenchAnswer(userVal, [
                    g.answer,
                    ...(g.acceptableAnswers ?? []),
                  ])
                : null;

            return (
              <div key={g.id} className="border border-slate-200 rounded-lg p-4 space-y-2.5">
                <p className="text-xs text-slate-500">
                  {idx + 1}. {g.promptDe}
                </p>
                <p className="text-sm font-semibold text-slate-900">{g.sentenceFr}</p>
                <input
                  ref={(el) => {
                    grammarInputRefs.current[g.id] = el;
                  }}
                  type="text"
                  value={userVal}
                  disabled={submittedScore !== null}
                  onFocus={() => setActiveGrammarInputId(g.id)}
                  onChange={(e) =>
                    setGrammarAnswers((prev) => ({...prev, [g.id]: e.target.value}))
                  }
                  placeholder="Lösung eintippen..."
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:border-blue-600 focus:bg-white"
                />
                {evalRes && (
                  <p
                    className={`text-xs font-medium flex items-start gap-1.5 ${
                      evalRes.status === 'correct'
                        ? 'text-emerald-700'
                        : evalRes.status === 'half'
                          ? 'text-amber-800'
                          : 'text-rose-700'
                    }`}
                  >
                    {evalRes.status === 'correct' ? (
                      <Check className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                    ) : evalRes.status === 'half' ? (
                      <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                    ) : (
                      <X className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                    )}
                    <span>
                      {evalRes.status === 'correct'
                        ? 'Richtig!'
                        : evalRes.status === 'half'
                          ? `Halber Fehler (${g.answer}): ${evalRes.reasonDe ?? ''} `
                          : `Lösung: ${g.answer}. `}
                      {g.explanationDe}
                    </span>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Teil 4: Freies Schreiben + Selbstcheck */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg font-bold text-slate-900">
            Teil 4: Textproduktion (Schreiben)
          </h3>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            Wörter: {wordCount} (Empfehlung: mind. 20)
          </span>
        </div>

        <p className="text-sm text-slate-700">{exam.writingPromptDe}</p>

        <div className="flex flex-wrap gap-1.5">
          <span className="text-xs text-slate-500 mr-1 self-center">Redemittel-Hilfe:</span>
          {exam.writingHelpersFr.map((helper) => (
            <button
              key={helper}
              type="button"
              disabled={submittedScore !== null}
              onClick={() =>
                setWritingText((prev) => (prev ? `${prev} ${helper}` : helper))
              }
              className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-md"
            >
              + {helper}
            </button>
          ))}
        </div>

        <textarea
          rows={4}
          value={writingText}
          disabled={submittedScore !== null}
          onChange={(e) => setWritingText(e.target.value)}
          placeholder="Schreibe hier deine französischen Sätze..."
          className="w-full p-3.5 text-sm sm:text-base bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600 focus:bg-white"
        />

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
          <p className="text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5">
            <ClipboardCheck className="w-4 h-4 text-blue-700" />
            <span>Selbstcheck-Checkliste (hake ab, was du eingebaut hast):</span>
          </p>
          <div className="space-y-1.5">
            {exam.writingChecklistDe.map((checkItem, idx) => (
              <label key={checkItem} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={submittedScore !== null}
                  checked={Boolean(checkedChecklist[idx])}
                  onChange={(e) =>
                    setCheckedChecklist((prev) => ({
                      ...prev,
                      [idx]: e.target.checked,
                    }))
                  }
                  className="mt-1 rounded border-slate-300 text-blue-700"
                />
                <span>{checkItem}</span>
              </label>
            ))}
          </div>
        </div>
      </section>

      {/* Final Submit / Result Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {!submittedScore ? (
          <>
            <p className="text-sm text-slate-600">
              Wenn du alle 4 Teile bearbeitet hast, kannst du deine Klassenarbeit jetzt auswerten lassen.
            </p>
            <button
              type="button"
              onClick={handleSubmitExam}
              className="px-6 py-3 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 shrink-0"
            >
              Klassenarbeit abgeben & auswerten
            </button>
          </>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <Award className="w-6 h-6" />
              </div>
              <div>
                <p className="font-display font-bold text-slate-900">
                  Ergebnis: {submittedScore.points} von {submittedScore.maxPoints} Punkten ({submittedScore.pct} %) –{' '}
                  {getGermanGradeLabel(submittedScore.pct)}
                </p>
                <p className="text-xs text-slate-600">
                  Du hast +{Math.max(20, Math.round(submittedScore.points * 8))} XP gesammelt! Oben siehst du zu jeder Aufgabe die Lösung.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => resetExam(exam.id)}
              className="px-4 py-2.5 bg-slate-900 text-white text-xs sm:text-sm font-semibold rounded-lg hover:bg-slate-800 shrink-0"
            >
              Klassenarbeit neu starten
            </button>
          </>
        )}
      </div>
    </div>
  );
};
