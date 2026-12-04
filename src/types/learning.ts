export type NavSection =
  | 'lessons'
  | 'vocab'
  | 'grammar'
  | 'alltag'
  | 'exam'
  | 'games'
  | 'mission';

export type GrammarSubTab = 'conjugation' | 'quizzes' | 'fehlerteufel' | 'cheatsheet';
export type AlltagSubTab = 'family' | 'clock' | 'listening';

export type GenderCode = 'm' | 'f' | 'pl' | 'v' | 'expr';

export interface VocabItem {
  id: string;
  unitId: string;
  subsection?: string;
  french: string;
  article?: string;
  german: string;
  gender: GenderCode;
  wordType?: string;
  phoneticHint: string;
  exampleFr: string;
  exampleDe: string;
  contextGapFr?: string;
  contextAnswer?: string;
}

export interface CurriculumUnit {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  cornelsenRef: string;
  decouvertesRef: string;
  nrwFocus: string;
  grammarTopics: string[];
}

export type PronounKey = 'je' | 'tu' | 'il' | 'nous' | 'vous' | 'ils';

export interface VerbForm {
  pronoun: string;
  pronounKey: PronounKey;
  stem: string;
  ending: string;
  full: string;
  german: string;
  exampleFr: string;
}

export interface VerbEntry {
  id: string;
  infinitive: string;
  german: string;
  group: 'unregelmäßig' | '-er regelmäßig';
  unitRef: string;
  usageTip: string;
  forms: VerbForm[];
}

export interface FamilyMemberSample {
  id: string;
  name: string;
  relationFr: string;
  relationDe: string;
  age: number;
  traitFr: string;
  traitDe: string;
  hobbyFr: string;
  hobbyDe: string;
  introFr: string;
  introDe: string;
}

export interface CustomFamilyMember {
  id: string;
  role: 'mother' | 'father' | 'sister' | 'brother' | 'grandmother' | 'grandfather' | 'pet_dog' | 'pet_cat';
  name: string;
  age: string;
  trait: string;
  hobby: string;
}

export interface SentencePuzzle {
  id: string;
  promptDe: string;
  correctTokens: string[];
  grammarHint: string;
}

export interface GrammarRulePoint {
  label: string;
  pattern: string;
  exampleFr: string;
  exampleDe: string;
}

export interface GrammarQuestion {
  id: string;
  type: 'choice' | 'input';
  promptDe: string;
  sentenceFr: string;
  options?: string[];
  answer: string;
  acceptableAnswers?: string[];
  explanationDe: string;
}

export interface GrammarTopic {
  id: string;
  title: string;
  curriculumNote: string;
  summaryDe: string;
  rules: GrammarRulePoint[];
  questions: GrammarQuestion[];
}

export interface FehlerteufelItem {
  id: string;
  unitRef: string;
  trapTitle: string;
  wrongSentenceFr: string;
  meaningDe: string;
  options: string[];
  correctSentenceFr: string;
  explanationDe: string;
}

export interface ListeningPassage {
  id: string;
  unitRef: string;
  title: string;
  contextDe: string;
  audioTextFr: string;
  questions: {
    id: string;
    promptDe: string;
    options: string[];
    answer: string;
  }[];
  dicteeSentenceBefore: string;
  dicteeAnswer: string;
  dicteeSentenceAfter: string;
  dicteeHintDe: string;
}

export interface KlassenarbeitTask {
  id: string;
  title: string;
  unitRange: string;
  durationHint: string;
  listeningTitle: string;
  listeningAudioFr: string;
  listeningQuestions: {
    id: string;
    promptDe: string;
    options: string[];
    answer: string;
  }[];
  readingTitle: string;
  readingTextFr: string;
  readingQuestions: {
    id: string;
    promptDe: string;
    options: string[];
    answer: string;
  }[];
  grammarItems: {
    id: string;
    promptDe: string;
    sentenceFr: string;
    answer: string;
    acceptableAnswers?: string[];
    explanationDe: string;
  }[];
  writingPromptDe: string;
  writingHelpersFr: string[];
  writingChecklistDe: string[];
}

export interface BadgeDefinition {
  id: string;
  title: string;
  descriptionDe: string;
  requirementLabel: string;
}

export type TimetableData = Record<string, string[]>;

export interface LessonTask {
  id: string;
  type: 'choice' | 'input' | 'order';
  promptDe: string;
  sentenceFr: string;
  options?: string[];
  tokens?: string[];
  answer: string;
  acceptableAnswers?: string[];
  hintDe?: string;
  explanationDe: string;
}

export interface LessonKeyVocab {
  fr: string;
  de: string;
  phonetic?: string;
  note?: string;
}

export interface LessonDefinition {
  id: string;
  unitId: string;
  order: number;
  title: string;
  subtitleDe: string;
  durationMin: number;
  dialogueTitle: string;
  dialogueLines: {
    speaker: string;
    fr: string;
    de: string;
  }[];
  keyVocab?: LessonKeyVocab[];
  ruleTitle: string;
  ruleExplanationDe: string;
  ruleHighlights: {
    fr: string;
    de: string;
  }[];
  tipDe?: string;
  tasks: LessonTask[];
}

export interface LearningProgress {
  activeUnitId: string;
  xp: number;
  spentXp: number;
  arcadeHighScores: Record<string, number>;
  arcadeGamesPlayed: number;
  streakDays: number;
  lastActiveDate: string;
  dailyMissionCompletedDate: string | null;
  completedLessonIds: string[];
  masteredVocabIds: string[];
  halfMistakeVocabIds: string[];
  practicedVocabIds: string[];
  verbCorrectCount: Record<string, number>;
  grammarBestScores: Record<string, number>;
  completedPuzzles: string[];
  customFamilyCount: number;
  fehlerteufelSolvedIds: string[];
  listeningCompletedIds: string[];
  examBestScores: Record<string, number>;
  unlockedBadgeIds: string[];
}
