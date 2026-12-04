import React, {useRef, useState} from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Coins,
  Download,
  Flame,
  Gamepad2,
  Play,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  BADGE_DEFINITIONS,
  CURRICULUM_UNITS,
  GRAMMAR_TOPICS,
  VOCAB_ITEMS,
} from '../data/curriculum';
import {LESSONS} from '../data/lessons';
import {
  AlltagSubTab,
  GrammarSubTab,
  LearningProgress,
  LessonDefinition,
  NavSection,
} from '../types/learning';
import {getAvailableXpTokens, getLevelInfo} from '../utils/storage';

interface OverviewDashboardProps {
  progress: LearningProgress;
  missionDoneToday: boolean;
  onSelectActiveUnit: (unitId: string) => void;
  onOpenLesson: (lesson: LessonDefinition) => void;
  onNavigate: (
    section: NavSection,
    opts?: {
      unitId?: string;
      grammarTab?: GrammarSubTab;
      alltagTab?: AlltagSubTab;
    }
  ) => void;
  onResetProgress: () => void;
  onExportBackup: () => void;
  onImportBackup: (rawJson: string) => boolean;
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  progress,
  missionDoneToday,
  onSelectActiveUnit,
  onOpenLesson,
  onNavigate,
  onResetProgress,
  onExportBackup,
  onImportBackup,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [importMessage, setImportMessage] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeUnit =
    CURRICULUM_UNITS.find((u) => u.id === progress.activeUnitId) ??
    CURRICULUM_UNITS[0];

  const unitLessons = LESSONS.filter((l) => l.unitId === activeUnit.id).sort(
    (a, b) => a.order - b.order
  );
  const unitVocab = VOCAB_ITEMS.filter((v) => v.unitId === activeUnit.id);
  const unitVocabMastered = unitVocab.filter((v) =>
    progress.masteredVocabIds.includes(v.id)
  ).length;
  const unitVocabHalf = unitVocab.filter((v) =>
    progress.halfMistakeVocabIds.includes(v.id)
  ).length;
  const unitLessonsDone = unitLessons.filter((l) =>
    progress.completedLessonIds.includes(l.id)
  ).length;

  const nextLessonToContinue =
    unitLessons.find((l) => !progress.completedLessonIds.includes(l.id)) ??
    unitLessons[0];

  const levelInfo = getLevelInfo(progress.xp);
  const availableTokens = getAvailableXpTokens(progress);
  const levelSpan = Math.max(1, levelInfo.nextXp - levelInfo.minXp);
  const levelPct = Math.min(
    100,
    Math.round(((progress.xp - levelInfo.minXp) / levelSpan) * 100)
  );

  const totalVocab = VOCAB_ITEMS.length;
  const validVocabIds = new Set(VOCAB_ITEMS.map((v) => v.id));
  const masteredVocab = progress.masteredVocabIds.filter((id) =>
    validVocabIds.has(id)
  ).length;
  const totalVerbCorrect = Object.values(progress.verbCorrectCount).reduce(
    (sum, v) => sum + v,
    0
  );
  const completedGrammarTopics = Object.values(progress.grammarBestScores).filter(
    (score) => score >= 80
  ).length;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const ok = onImportBackup(text);
      setImportMessage(
        ok
          ? {ok: true, text: 'Lernstand erfolgreich geladen!'}
          : {ok: false, text: 'Ungültige Backup-Datei.'}
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-10">
      {/* Unité Chooser + Active Lesson Course Card */}
      <section className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-6">
            <div className="space-y-2">
              <p className="text-xs text-slate-500">
                Cornelsen À plus! 1 · Gymnasium NRW Klasse 7 · GeR A1
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                Wähle deine aktuelle Unité & starte deine Lektionen
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {nextLessonToContinue && (
                <button
                  type="button"
                  onClick={() => onOpenLesson(nextLessonToContinue)}
                  className="px-5 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Play className="w-4 h-4" />
                  <span>
                    {unitLessonsDone === 0
                      ? 'Lektion 1 starten'
                      : unitLessonsDone < unitLessons.length
                        ? `Weiter mit Lektion ${nextLessonToContinue.order}`
                        : 'Lektion wiederholen'}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('vocab', {unitId: activeUnit.id})}
                className="px-4 py-2.5 bg-slate-100 text-slate-800 text-sm font-semibold rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap"
              >
                Vokabeln tippen
              </button>
            </div>
          </div>

          {/* Interactive Unité Selector */}
          <div className="space-y-3">
            <p className="text-xs font-semibold text-slate-600">
              In welcher Unité seid ihr gerade im Unterricht?
            </p>
            <div
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5"
              role="tablist"
              aria-label="Aktuelle Cornelsen Unité wählen"
            >
              {CURRICULUM_UNITS.map((unit) => {
                const isSelected = unit.id === activeUnit.id;
                const uLessons = LESSONS.filter((l) => l.unitId === unit.id);
                const uDone = uLessons.filter((l) =>
                  progress.completedLessonIds.includes(l.id)
                ).length;

                return (
                  <button
                    key={unit.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => onSelectActiveUnit(unit.id)}
                    className={`text-left p-3.5 rounded-xl border transition-colors flex flex-col justify-between gap-2 ${
                      isSelected
                        ? 'bg-blue-700 border-blue-700 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-900 hover:border-blue-400 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-xs">
                      <span
                        className={`font-mono font-semibold ${
                          isSelected ? 'text-blue-100' : 'text-blue-700'
                        }`}
                      >
                        {unit.number}
                      </span>
                      <span
                        className={`tabular-nums ${
                          isSelected ? 'text-blue-100' : 'text-slate-500'
                        }`}
                      >
                        {uDone}/{uLessons.length}
                      </span>
                    </div>
                    <p className="font-display text-xs sm:text-sm font-bold leading-snug">
                      {unit.title}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Unité Banner & 4 Sequential Real Lessons */}
          <div className="pt-2 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
              <div>
                <p className="text-xs font-mono text-blue-700">
                  Aktive Einheit · {activeUnit.cornelsenRef}
                </p>
                <p className="font-display text-base font-bold text-slate-900">
                  {activeUnit.number}: {activeUnit.title} – {activeUnit.subtitle}
                </p>
              </div>
              <div className="text-xs text-slate-600 tabular-nums shrink-0">
                Lektionen: <strong>{unitLessonsDone}/{unitLessons.length}</strong> · Vokabeln:{' '}
                <strong>{unitVocabMastered}/{unitVocab.length}</strong>
                {unitVocabHalf > 0 && (
                  <span className="text-amber-700 font-semibold"> ({unitVocabHalf} halb)</span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {unitLessons.map((lesson) => {
                const isDone = progress.completedLessonIds.includes(lesson.id);
                return (
                  <div
                    key={lesson.id}
                    className={`border rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                      isDone
                        ? 'bg-emerald-50/40 border-emerald-300'
                        : 'bg-white border-slate-200 hover:border-blue-400'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono text-slate-500">
                          Lektion {lesson.order} · {lesson.durationMin} Min.
                        </span>
                        <span
                          className={`font-semibold ${
                            isDone ? 'text-emerald-700' : 'text-slate-500'
                          }`}
                        >
                          {isDone ? 'Abgeschlossen' : 'Offen'}
                        </span>
                      </div>
                      <h2 className="font-display text-base font-bold text-slate-900 leading-snug">
                        {lesson.title}
                      </h2>
                      <p className="text-xs text-slate-600">
                        {lesson.subtitleDe}
                      </p>
                      <p className="text-xs text-slate-500 pt-1">
                        Dialog + {lesson.keyVocab?.length ?? 5} Wörter + Regel + {lesson.tasks.length} Übungen
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenLesson(lesson)}
                      className={`w-full py-2.5 px-4 text-xs sm:text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors ${
                        isDone
                          ? 'bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-50'
                          : 'bg-blue-700 text-white hover:bg-blue-800'
                      }`}
                    >
                      <span>{isDone ? 'Wiederholen' : 'Starten'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Full-Width 4-Column Tabular KPI Strip */}
      <section aria-label="Lernfortschritt" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Niveau {levelInfo.level} · {levelInfo.title}</span>
            <Sparkles className="w-4 h-4 text-amber-600" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-display text-2xl font-bold text-slate-900 tabular-nums">
              {progress.xp} XP
            </span>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              Ziel {levelInfo.nextXp} XP
            </span>
          </div>
          <div className="space-y-1.5">
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-700 transition-all duration-300"
                style={{width: `${levelPct}%`}}
              />
            </div>
            <button
              type="button"
              onClick={() => onNavigate('games')}
              className="text-xs font-semibold text-amber-700 hover:text-amber-900 inline-flex items-center gap-1"
            >
              <Coins className="w-3.5 h-3.5" />
              <span>Spiel-Tokens: {availableTokens} XP einlösen</span>
            </button>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Lektionen & Vokabeln</span>
            <BookOpen className="w-4 h-4 text-blue-700" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-display text-2xl font-bold text-slate-900 tabular-nums">
              {progress.completedLessonIds.length} / {LESSONS.length}
            </span>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {masteredVocab}/{totalVocab} Wörter
            </span>
          </div>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-600 transition-all duration-300"
              style={{
                width: `${Math.round((progress.completedLessonIds.length / LESSONS.length) * 100)}%`,
              }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Grammatik & Konjugation</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-display text-2xl font-bold text-slate-900 tabular-nums">
              {completedGrammarTopics} / {GRAMMAR_TOPICS.length}
            </span>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {totalVerbCorrect} Verben ok
            </span>
          </div>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-700 transition-all duration-300"
              style={{
                width: `${Math.round((completedGrammarTopics / GRAMMAR_TOPICS.length) * 100)}%`,
              }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Lernserie & Mission</span>
            <Flame className="w-4 h-4 text-amber-600" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-display text-2xl font-bold text-slate-900 tabular-nums">
              {progress.streakDays} {progress.streakDays === 1 ? 'Tag' : 'Tage'}
            </span>
            <span
              className={`text-xs font-medium ${
                missionDoneToday ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {missionDoneToday ? 'Heute erledigt' : 'Mission offen'}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            {progress.unlockedBadgeIds.length}/{BADGE_DEFINITIONS.length} Trophäen erreicht
          </p>
        </div>
      </section>

      {/* Direct Practice Tools for Active Unité */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-slate-900">
          Passende Übungen zu {activeUnit.number} & Vorbereitung
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => onNavigate('vocab', {unitId: activeUnit.id})}
            className="text-left bg-white border border-slate-200 rounded-xl p-4 hover:border-blue-600 transition-colors space-y-1"
          >
            <p className="font-display font-bold text-slate-900 text-sm">
              Vokabeln tippen ({activeUnit.number})
            </p>
            <p className="text-xs text-slate-600">
              Deutsch → Französisch, FR → DE, Artikel-Sortierer & Memory
            </p>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('grammar', {grammarTab: 'fehlerteufel'})}
            className="text-left bg-white border border-slate-200 rounded-xl p-4 hover:border-blue-600 transition-colors space-y-1"
          >
            <p className="font-display font-bold text-slate-900 text-sm">
              Fehlerteufel & Konjugation
            </p>
            <p className="text-xs text-slate-600">
              Verben trainieren und typische Deutsch-Fallen vermeiden
            </p>
          </button>
          <button
            type="button"
            onClick={() =>
              onNavigate('alltag', {
                alltagTab:
                  activeUnit.id === 'u3' || activeUnit.id === 'u4'
                    ? 'clock'
                    : activeUnit.id === 'u2'
                      ? 'family'
                      : 'listening',
              })
            }
            className="text-left bg-white border border-slate-200 rounded-xl p-4 hover:border-blue-600 transition-colors space-y-1"
          >
            <p className="font-display font-bold text-slate-900 text-sm">
              Alltag, Familie & Uhrzeit
            </p>
            <p className="text-xs text-slate-600">
              Familie vorstellen, Stundenplan, Hörverstehen & Dictée
            </p>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('grammar', {grammarTab: 'cheatsheet'})}
            className="text-left bg-white border border-slate-200 rounded-xl p-4 hover:border-blue-600 transition-colors space-y-1"
          >
            <p className="font-display font-bold text-slate-900 text-sm">
              Spickzettel ({activeUnit.number})
            </p>
            <p className="text-xs text-slate-600">
              Regeln & Kernwortschatz übersichtlich ausdrucken
            </p>
          </button>
        </div>

        {/* XP-Token Arcade Callout */}
        <div className="bg-white border border-amber-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Gamepad2 className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="font-display font-bold text-slate-900 text-sm sm:text-base">
                XP-Spielhalle: Pariser Wort-Sprint, Satz-Magnet &amp; Blitz-Paare
              </p>
              <p className="text-xs sm:text-sm text-slate-600">
                Setze deine gesammelten XP als Spiel-Tokens ein (ohne dein Niveau zu verlieren) und gewinne Bonus-Tokens zurück. Aktuell verfügbar:{' '}
                <strong className="text-amber-800">{availableTokens} XP-Tokens</strong>.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('games')}
            className="px-4 py-2.5 bg-amber-600 text-white text-xs sm:text-sm font-semibold rounded-lg hover:bg-amber-700 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            <span>Zur Spielhalle</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Trophies + Lernstand-Backup */}
      <section className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Trophäen & Lernstand sichern
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Sichere deinen Fortschritt als Datei oder stelle ihn auf einem anderen Gerät wieder her.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExportBackup}
              className="text-xs font-semibold text-slate-700 hover:text-slate-900 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Lernstand exportieren</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-xs font-semibold text-slate-700 hover:text-slate-900 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Backup laden</span>
            </button>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="text-xs text-slate-500 hover:text-slate-800 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Zurücksetzen</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 bg-white border border-rose-200 rounded-lg px-3 py-1.5">
                <span className="text-xs text-rose-700 font-medium">Wirklich löschen?</span>
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 px-2.5 py-1 rounded"
                >
                  Ja
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 px-2 py-1"
                >
                  Abbrechen
                </button>
              </div>
            )}
          </div>
        </div>

        {importMessage && (
          <p
            className={`text-xs font-semibold px-4 py-2.5 rounded-lg border ${
              importMessage.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            {importMessage.text}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {BADGE_DEFINITIONS.map((badge) => {
            const unlocked = progress.unlockedBadgeIds.includes(badge.id);
            return (
              <div
                key={badge.id}
                className={`border rounded-xl p-4 flex items-start gap-3.5 transition-colors ${
                  unlocked
                    ? 'bg-white border-amber-300'
                    : 'bg-slate-100/70 border-slate-200 opacity-75'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                    unlocked
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  <Award className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-slate-900 truncate">
                      {badge.title}
                    </h3>
                    <span
                      className={`text-xs font-medium shrink-0 ${
                        unlocked ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      {unlocked ? 'Erreicht' : badge.requirementLabel}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{badge.descriptionDe}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
