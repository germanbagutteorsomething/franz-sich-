import {useEffect, useState} from 'react';
import {AlltagHub} from './components/AlltagHub';
import {ArcadeHub} from './components/ArcadeHub';
import {DailyMission} from './components/DailyMission';
import {GrammarHub} from './components/GrammarHub';
import {Header} from './components/Header';
import {KlassenarbeitSim} from './components/KlassenarbeitSim';
import {LessonPlayer} from './components/LessonPlayer';
import {OfflineIndicator} from './components/OfflineIndicator';
import {OverviewDashboard} from './components/OverviewDashboard';
import {VocabTrainer} from './components/VocabTrainer';
import {LESSONS} from './data/lessons';
import {
  AlltagSubTab,
  CustomFamilyMember,
  GrammarSubTab,
  LearningProgress,
  LessonDefinition,
  NavSection,
  TimetableData,
} from './types/learning';
import {AnswerStatus} from './utils/speech';
import {
  DEFAULT_CUSTOM_FAMILY,
  DEFAULT_TIMETABLE,
  exportLearningBackup,
  getAvailableXpTokens,
  getTodayIsoDate,
  loadCustomFamily,
  loadProgress,
  loadTimetable,
  parseLearningBackup,
  resetAllProgress,
  saveCustomFamily,
  saveProgress,
  saveTimetable,
} from './utils/storage';

const APP_VERSION = 'v1.1';

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('lessons');
  const [activeLesson, setActiveLesson] = useState<LessonDefinition | null>(null);
  const [selectedVocabUnit, setSelectedVocabUnit] = useState<string | undefined>(
    undefined
  );
  const [grammarSubTab, setGrammarSubTab] = useState<GrammarSubTab>('conjugation');
  const [alltagSubTab, setAlltagSubTab] = useState<AlltagSubTab>('family');

  const [progress, setProgress] = useState<LearningProgress>(() => loadProgress());
  const [customFamily, setCustomFamily] = useState<CustomFamilyMember[]>(() =>
    loadCustomFamily()
  );
  const [timetable, setTimetable] = useState<TimetableData>(() => loadTimetable());

  const today = getTodayIsoDate();
  const missionDoneToday = progress.dailyMissionCompletedDate === today;

  useEffect(() => {
    window.scrollTo({top: 0, behavior: 'smooth'});
  }, [activeSection, activeLesson]);

  const updateProgress = (updater: (prev: LearningProgress) => LearningProgress) => {
    setProgress((prev) => saveProgress(updater(prev)));
  };

  const handleSelectActiveUnit = (unitId: string) => {
    updateProgress((prev) => ({
      ...prev,
      activeUnitId: unitId,
    }));
  };

  const handleNavigate = (
    section: NavSection,
    opts?: {
      unitId?: string;
      grammarTab?: GrammarSubTab;
      alltagTab?: AlltagSubTab;
    }
  ) => {
    setActiveLesson(null);
    setSelectedVocabUnit(opts?.unitId);
    if (opts?.grammarTab) setGrammarSubTab(opts.grammarTab);
    if (opts?.alltagTab) setAlltagSubTab(opts.alltagTab);
    setActiveSection(section);
  };

  const handleCompleteLesson = (lessonId: string, xpEarned: number) => {
    updateProgress((prev) => {
      const done = new Set(prev.completedLessonIds);
      done.add(lessonId);
      return {
        ...prev,
        xp: prev.xp + xpEarned,
        completedLessonIds: Array.from(done),
      };
    });
  };

  const handleMarkVocab = (vocabId: string, status: AnswerStatus, xpEarned: number) => {
    updateProgress((prev) => {
      const practiced = new Set(prev.practicedVocabIds);
      practiced.add(vocabId);
      const masteredSet = new Set(prev.masteredVocabIds);
      const halfSet = new Set(prev.halfMistakeVocabIds);

      if (status === 'correct') {
        masteredSet.add(vocabId);
        halfSet.delete(vocabId);
      } else if (status === 'half') {
        masteredSet.delete(vocabId);
        halfSet.add(vocabId);
      } else {
        masteredSet.delete(vocabId);
        halfSet.delete(vocabId);
      }

      return {
        ...prev,
        xp: prev.xp + xpEarned,
        practicedVocabIds: Array.from(practiced),
        masteredVocabIds: Array.from(masteredSet),
        halfMistakeVocabIds: Array.from(halfSet),
      };
    });
  };

  const handleBonusXp = (xpEarned: number) => {
    updateProgress((prev) => ({
      ...prev,
      xp: prev.xp + xpEarned,
    }));
  };

  const handleVerbCorrect = (verbId: string, xpEarned: number) => {
    updateProgress((prev) => ({
      ...prev,
      xp: prev.xp + xpEarned,
      verbCorrectCount: {
        ...prev.verbCorrectCount,
        [verbId]: (prev.verbCorrectCount[verbId] ?? 0) + 1,
      },
    }));
  };

  const handleSaveCustomFamily = (members: CustomFamilyMember[]) => {
    setCustomFamily(members);
    saveCustomFamily(members);
    updateProgress((prev) => ({
      ...prev,
      customFamilyCount: Math.max(prev.customFamilyCount, 1),
      xp: prev.customFamilyCount === 0 ? prev.xp + 20 : prev.xp,
    }));
  };

  const handlePuzzleSolved = (puzzleId: string) => {
    updateProgress((prev) => {
      if (prev.completedPuzzles.includes(puzzleId)) {
        return prev;
      }
      return {
        ...prev,
        xp: prev.xp + 20,
        completedPuzzles: [...prev.completedPuzzles, puzzleId],
      };
    });
  };

  const handleCompleteQuiz = (topicId: string, scorePct: number, xpEarned: number) => {
    updateProgress((prev) => {
      const previousBest = prev.grammarBestScores[topicId] ?? 0;
      return {
        ...prev,
        xp: prev.xp + xpEarned,
        grammarBestScores: {
          ...prev.grammarBestScores,
          [topicId]: Math.max(previousBest, scorePct),
        },
      };
    });
  };

  const handleFehlerteufelSolved = (itemId: string, xpEarned: number) => {
    updateProgress((prev) => {
      const solved = new Set(prev.fehlerteufelSolvedIds);
      solved.add(itemId);
      return {
        ...prev,
        xp: prev.xp + xpEarned,
        fehlerteufelSolvedIds: Array.from(solved),
      };
    });
  };

  const handleCompleteListening = (passageId: string, xpEarned: number) => {
    updateProgress((prev) => {
      const completed = new Set(prev.listeningCompletedIds);
      completed.add(passageId);
      return {
        ...prev,
        xp: prev.xp + xpEarned,
        listeningCompletedIds: Array.from(completed),
      };
    });
  };

  const handleCompleteExam = (examId: string, scorePct: number, xpEarned: number) => {
    updateProgress((prev) => {
      const previousBest = prev.examBestScores[examId] ?? 0;
      return {
        ...prev,
        xp: prev.xp + xpEarned,
        examBestScores: {
          ...prev.examBestScores,
          [examId]: Math.max(previousBest, scorePct),
        },
      };
    });
  };

  const handleSaveTimetable = (next: TimetableData) => {
    setTimetable(next);
    saveTimetable(next);
  };

  const handleCompleteMission = (
    _correctCount: number,
    _totalCount: number,
    xpEarned: number
  ) => {
    updateProgress((prev) => ({
      ...prev,
      xp: prev.xp + xpEarned,
      dailyMissionCompletedDate: getTodayIsoDate(),
    }));
  };

  const handleStartArcadeGame = (gameId: string, tokenCost: number): boolean => {
    if (getAvailableXpTokens(progress) < tokenCost) {
      return false;
    }
    updateProgress((prev) => {
      if (getAvailableXpTokens(prev) < tokenCost) {
        return prev;
      }
      return {
        ...prev,
        spentXp: prev.spentXp + tokenCost,
        arcadeGamesPlayed: prev.arcadeGamesPlayed + 1,
        arcadeHighScores: {
          ...prev.arcadeHighScores,
          [gameId]: prev.arcadeHighScores[gameId] ?? 0,
        },
      };
    });
    return true;
  };

  const handleFinishArcadeGame = (
    gameId: string,
    score: number,
    bonusTokens = 0
  ) => {
    updateProgress((prev) => {
      const prevBest = prev.arcadeHighScores[gameId] ?? 0;
      return {
        ...prev,
        xp: prev.xp + bonusTokens,
        arcadeHighScores: {
          ...prev.arcadeHighScores,
          [gameId]: Math.max(prevBest, score),
        },
      };
    });
  };

  const handleExportBackup = () => {
    const content = exportLearningBackup(progress, customFamily, timetable);
    const blob = new Blob([content], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `atelier-francais-7-backup-${getTodayIsoDate()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = (rawJson: string): boolean => {
    const parsed = parseLearningBackup(rawJson);
    if (!parsed) return false;
    const saved = saveProgress(parsed.progress);
    setProgress(saved);
    setCustomFamily(parsed.customFamily);
    saveCustomFamily(parsed.customFamily);
    setTimetable(parsed.timetable);
    saveTimetable(parsed.timetable);
    return true;
  };

  const handleResetProgress = () => {
    const clean = resetAllProgress();
    setProgress(clean);
    setCustomFamily(DEFAULT_CUSTOM_FAMILY);
    setTimetable(DEFAULT_TIMETABLE);
  };

  const nextLessonForActive = activeLesson
    ? LESSONS.find(
        (l) =>
          l.unitId === activeLesson.unitId && l.order === activeLesson.order + 1
      )
    : undefined;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header
        activeSection={activeSection}
        onNavigate={(sec) => handleNavigate(sec)}
        missionDoneToday={missionDoneToday}
        availableTokens={getAvailableXpTokens(progress)}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {activeSection === 'lessons' &&
          (activeLesson ? (
            <LessonPlayer
              key={activeLesson.id}
              lesson={activeLesson}
              nextLesson={nextLessonForActive}
              alreadyCompleted={progress.completedLessonIds.includes(
                activeLesson.id
              )}
              onCompleteLesson={handleCompleteLesson}
              onOpenLesson={(next) => setActiveLesson(next)}
              onPracticeUnitVocab={(unitId) =>
                handleNavigate('vocab', {unitId})
              }
              onBack={() => setActiveLesson(null)}
            />
          ) : (
            <OverviewDashboard
              progress={progress}
              missionDoneToday={missionDoneToday}
              onSelectActiveUnit={handleSelectActiveUnit}
              onOpenLesson={(lesson) => setActiveLesson(lesson)}
              onNavigate={handleNavigate}
              onResetProgress={handleResetProgress}
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
            />
          ))}

        {activeSection === 'vocab' && (
          <VocabTrainer
            key={selectedVocabUnit ?? progress.activeUnitId}
            progress={progress}
            initialUnitId={selectedVocabUnit ?? progress.activeUnitId}
            onMarkVocab={handleMarkVocab}
            onBonusXp={handleBonusXp}
          />
        )}

        {activeSection === 'grammar' && (
          <GrammarHub
            activeSubTab={grammarSubTab}
            onChangeSubTab={setGrammarSubTab}
            progress={progress}
            onVerbCorrect={handleVerbCorrect}
            onCompleteQuiz={handleCompleteQuiz}
            onFehlerteufelSolved={handleFehlerteufelSolved}
          />
        )}

        {activeSection === 'alltag' && (
          <AlltagHub
            activeSubTab={alltagSubTab}
            onChangeSubTab={setAlltagSubTab}
            progress={progress}
            customFamily={customFamily}
            timetable={timetable}
            onSaveCustomFamily={handleSaveCustomFamily}
            onPuzzleSolved={handlePuzzleSolved}
            onSaveTimetable={handleSaveTimetable}
            onBonusXp={handleBonusXp}
            onCompleteListening={handleCompleteListening}
          />
        )}

        {activeSection === 'exam' && (
          <KlassenarbeitSim
            progress={progress}
            onCompleteExam={handleCompleteExam}
          />
        )}

        {activeSection === 'games' && (
          <ArcadeHub
            progress={progress}
            onStartArcadeGame={handleStartArcadeGame}
            onFinishArcadeGame={handleFinishArcadeGame}
            onNavigateToEarn={(sec) => handleNavigate(sec)}
          />
        )}

        {activeSection === 'mission' && (
          <DailyMission
            missionDoneToday={missionDoneToday}
            onCompleteMission={handleCompleteMission}
            onExit={() => handleNavigate('lessons')}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            Atelier Français 7 · Lehrplan-orientiertes Übungsportal für Klasse 7 Gymnasium NRW (Cornelsen À plus! 1).
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <span>Offline-fähig (PWA) · Lernstand lokal gespeichert &amp; exportierbar</span>
            <span className="font-mono font-semibold text-slate-600">{APP_VERSION}</span>
          </div>
        </div>
      </footer>

      <OfflineIndicator />
    </div>
  );
}
