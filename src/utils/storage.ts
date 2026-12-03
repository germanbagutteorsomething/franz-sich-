import {BADGE_DEFINITIONS} from '../data/curriculum';
import {CustomFamilyMember, LearningProgress, TimetableData} from '../types/learning';

const PROGRESS_STORAGE_KEY = 'atelier_francais_7_progress_v1';
const FAMILY_STORAGE_KEY = 'atelier_francais_7_family_v1';
const TIMETABLE_STORAGE_KEY = 'atelier_francais_7_timetable_v1';

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayIsoDate(): string {
  const now = new Date();
  now.setDate(now.getDate() - 1);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DEFAULT_PROGRESS: LearningProgress = {
  activeUnitId: 'u1',
  xp: 0,
  spentXp: 0,
  arcadeHighScores: {},
  arcadeGamesPlayed: 0,
  streakDays: 1,
  lastActiveDate: getTodayIsoDate(),
  dailyMissionCompletedDate: null,
  completedLessonIds: [],
  masteredVocabIds: [],
  halfMistakeVocabIds: [],
  practicedVocabIds: [],
  verbCorrectCount: {},
  grammarBestScores: {},
  completedPuzzles: [],
  customFamilyCount: 0,
  fehlerteufelSolvedIds: [],
  listeningCompletedIds: [],
  examBestScores: {},
  unlockedBadgeIds: [],
};

export function getAvailableXpTokens(progress: LearningProgress): number {
  return Math.max(0, (progress.xp ?? 0) - (progress.spentXp ?? 0));
}

export const DEFAULT_CUSTOM_FAMILY: CustomFamilyMember[] = [
  {
    id: 'mem-1',
    role: 'mother',
    name: 'Katrin',
    age: '41',
    trait: 'sympa',
    hobby: 'la lecture',
  },
  {
    id: 'mem-2',
    role: 'father',
    name: 'Thomas',
    age: '43',
    trait: 'drôle',
    hobby: 'le vélo',
  },
  {
    id: 'mem-3',
    role: 'sister',
    name: 'Mia',
    age: '10',
    trait: 'sportive',
    hobby: 'la natation',
  },
];

export const DEFAULT_TIMETABLE: TimetableData = {
  lundi: ['les maths', 'le français', "l'allemand", "l'EPS", 'la musique'],
  mardi: ["l'anglais", 'la biologie', 'le français', 'les maths', "l'histoire"],
  mercredi: ['le français', "l'allemand", 'la géo', "l'art", 'les maths'],
  jeudi: ["l'EPS", 'les maths', "l'anglais", 'le français', 'la biologie'],
  vendredi: ["l'histoire", 'le français', "l'allemand", 'les maths', 'la musique'],
};

export interface LevelInfo {
  level: number;
  title: string;
  minXp: number;
  nextXp: number;
}

const LEVELS: LevelInfo[] = [
  {level: 1, title: 'Débutant à Paris', minXp: 0, nextXp: 150},
  {level: 2, title: 'Explorateur du Collège', minXp: 150, nextXp: 350},
  {level: 3, title: 'Pro de la Grammaire', minXp: 350, nextXp: 700},
  {level: 4, title: 'Maître des Verbes', minXp: 700, nextXp: 1100},
  {level: 5, title: 'Ambassadeur Franco-Allemand', minXp: 1100, nextXp: 1600},
];

export function getLevelInfo(xp: number): LevelInfo {
  let current = LEVELS[0];
  for (const level of LEVELS) {
    if (xp >= level.minXp) {
      current = level;
    }
  }
  return current;
}

export function evaluateBadges(progress: LearningProgress): string[] {
  const unlocked = new Set(progress.unlockedBadgeIds);

  if (progress.masteredVocabIds.length >= 10) {
    unlocked.add('badge-vocab-10');
  }
  if (progress.masteredVocabIds.length >= 25) {
    unlocked.add('badge-vocab-25');
  }

  const totalVerbHits = Object.values(progress.verbCorrectCount).reduce((sum, n) => sum + n, 0);
  if (totalVerbHits >= 12) {
    unlocked.add('badge-verbs-12');
  }
  if (
    (progress.verbCorrectCount['verb-etre'] ?? 0) >= 3 &&
    (progress.verbCorrectCount['verb-avoir'] ?? 0) >= 3
  ) {
    unlocked.add('badge-etre-avoir');
  }

  const perfectGrammarCount = Object.values(progress.grammarBestScores).filter((s) => s >= 80).length;
  if (perfectGrammarCount >= 1) {
    unlocked.add('badge-grammar-first');
  }

  if (progress.completedPuzzles.length >= 3 || progress.customFamilyCount >= 1) {
    unlocked.add('badge-family-guide');
  }

  if (progress.fehlerteufelSolvedIds.length >= 5) {
    unlocked.add('badge-fehlerteufel');
  }

  if (progress.listeningCompletedIds.length >= 1) {
    unlocked.add('badge-alltag');
  }

  const passedExam = Object.values(progress.examBestScores).some((s) => s >= 75);
  if (passedExam) {
    unlocked.add('badge-klassenarbeit');
  }

  return BADGE_DEFINITIONS.map((b) => b.id).filter((id) => unlocked.has(id));
}

export function loadProgress(): LearningProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) {
      return DEFAULT_PROGRESS;
    }
    const parsed = JSON.parse(raw) as Partial<LearningProgress>;
    const today = getTodayIsoDate();
    const yesterday = getYesterdayIsoDate();

    let streakDays = typeof parsed.streakDays === 'number' ? parsed.streakDays : 1;
    const lastActive = parsed.lastActiveDate ?? today;

    if (lastActive === yesterday) {
      streakDays = streakDays + 1;
    } else if (lastActive !== today) {
      streakDays = 1;
    }

    const rawUnitId = typeof parsed.activeUnitId === 'string' ? parsed.activeUnitId : 'u1';
    const validUnitIds = new Set(['cpart', 'u1', 'u2', 'u3', 'u4', 'u5']);
    const normalizedUnitId = rawUnitId === 'u6' ? 'u5' : validUnitIds.has(rawUnitId) ? rawUnitId : 'u1';

    const merged: LearningProgress = {
      ...DEFAULT_PROGRESS,
      ...parsed,
      activeUnitId: normalizedUnitId,
      spentXp: typeof parsed.spentXp === 'number' && parsed.spentXp >= 0 ? parsed.spentXp : 0,
      arcadeHighScores: parsed.arcadeHighScores && typeof parsed.arcadeHighScores === 'object' ? parsed.arcadeHighScores : {},
      arcadeGamesPlayed: typeof parsed.arcadeGamesPlayed === 'number' ? parsed.arcadeGamesPlayed : 0,
      completedLessonIds: Array.isArray(parsed.completedLessonIds) ? parsed.completedLessonIds : [],
      halfMistakeVocabIds: Array.isArray(parsed.halfMistakeVocabIds) ? parsed.halfMistakeVocabIds : [],
      fehlerteufelSolvedIds: Array.isArray(parsed.fehlerteufelSolvedIds) ? parsed.fehlerteufelSolvedIds : [],
      listeningCompletedIds: Array.isArray(parsed.listeningCompletedIds) ? parsed.listeningCompletedIds : [],
      examBestScores: parsed.examBestScores ?? {},
      streakDays,
      lastActiveDate: today,
    };
    merged.unlockedBadgeIds = evaluateBadges(merged);
    return merged;
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function saveProgress(progress: LearningProgress): LearningProgress {
  const next: LearningProgress = {
    ...progress,
    lastActiveDate: getTodayIsoDate(),
    unlockedBadgeIds: evaluateBadges(progress),
  };
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function loadCustomFamily(): CustomFamilyMember[] {
  try {
    const raw = localStorage.getItem(FAMILY_STORAGE_KEY);
    if (!raw) {
      return DEFAULT_CUSTOM_FAMILY;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_CUSTOM_FAMILY;
  } catch {
    return DEFAULT_CUSTOM_FAMILY;
  }
}

export function saveCustomFamily(members: CustomFamilyMember[]): void {
  try {
    localStorage.setItem(FAMILY_STORAGE_KEY, JSON.stringify(members));
  } catch {
    // Ignore storage errors
  }
}

export function loadTimetable(): TimetableData {
  try {
    const raw = localStorage.getItem(TIMETABLE_STORAGE_KEY);
    if (!raw) return DEFAULT_TIMETABLE;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? {...DEFAULT_TIMETABLE, ...parsed} : DEFAULT_TIMETABLE;
  } catch {
    return DEFAULT_TIMETABLE;
  }
}

export function saveTimetable(data: TimetableData): void {
  try {
    localStorage.setItem(TIMETABLE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  progress: LearningProgress;
  customFamily: CustomFamilyMember[];
  timetable: TimetableData;
}

export function exportLearningBackup(
  progress: LearningProgress,
  customFamily: CustomFamilyMember[],
  timetable: TimetableData
): string {
  const payload: BackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    progress,
    customFamily,
    timetable,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseLearningBackup(rawJson: string): BackupPayload | null {
  try {
    const parsed = JSON.parse(rawJson) as Partial<BackupPayload>;
    if (!parsed || typeof parsed !== 'object' || !parsed.progress) {
      return null;
    }
    const rawUnit = typeof parsed.progress.activeUnitId === 'string' ? parsed.progress.activeUnitId : 'u1';
    const validUnits = new Set(['cpart', 'u1', 'u2', 'u3', 'u4', 'u5']);
    const normalizedUnit = rawUnit === 'u6' ? 'u5' : validUnits.has(rawUnit) ? rawUnit : 'u1';

    const progress: LearningProgress = {
      ...DEFAULT_PROGRESS,
      ...parsed.progress,
      activeUnitId: normalizedUnit,
      spentXp:
        typeof parsed.progress.spentXp === 'number' && parsed.progress.spentXp >= 0
          ? parsed.progress.spentXp
          : 0,
      arcadeHighScores:
        parsed.progress.arcadeHighScores && typeof parsed.progress.arcadeHighScores === 'object'
          ? parsed.progress.arcadeHighScores
          : {},
      arcadeGamesPlayed:
        typeof parsed.progress.arcadeGamesPlayed === 'number'
          ? parsed.progress.arcadeGamesPlayed
          : 0,
      completedLessonIds: Array.isArray(parsed.progress.completedLessonIds)
        ? parsed.progress.completedLessonIds
        : [],
      halfMistakeVocabIds: Array.isArray(parsed.progress.halfMistakeVocabIds)
        ? parsed.progress.halfMistakeVocabIds
        : [],
      fehlerteufelSolvedIds: Array.isArray(parsed.progress.fehlerteufelSolvedIds)
        ? parsed.progress.fehlerteufelSolvedIds
        : [],
      listeningCompletedIds: Array.isArray(parsed.progress.listeningCompletedIds)
        ? parsed.progress.listeningCompletedIds
        : [],
      examBestScores: parsed.progress.examBestScores ?? {},
    };
    progress.unlockedBadgeIds = evaluateBadges(progress);
    const customFamily =
      Array.isArray(parsed.customFamily) && parsed.customFamily.length > 0
        ? parsed.customFamily
        : DEFAULT_CUSTOM_FAMILY;
    const timetable =
      parsed.timetable && typeof parsed.timetable === 'object'
        ? {...DEFAULT_TIMETABLE, ...parsed.timetable}
        : DEFAULT_TIMETABLE;

    return {
      version: 1,
      exportedAt: parsed.exportedAt ?? new Date().toISOString(),
      progress,
      customFamily,
      timetable,
    };
  } catch {
    return null;
  }
}

export function resetAllProgress(): LearningProgress {
  try {
    localStorage.removeItem(PROGRESS_STORAGE_KEY);
    localStorage.removeItem(FAMILY_STORAGE_KEY);
    localStorage.removeItem(TIMETABLE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_PROGRESS;
}
