export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function speakFrench(text: string, slow = false): void {
  if (!isSpeechSupported() || !text.trim()) {
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'fr-FR';
    utterance.rate = slow ? 0.72 : 0.96;
    utterance.pitch = 1;

    const voices = window.speechSynthesis.getVoices();
    const frenchVoice =
      voices.find((voice) => voice.lang.toLowerCase().startsWith('fr-fr')) ??
      voices.find((voice) => voice.lang.toLowerCase().startsWith('fr'));

    if (frenchVoice) {
      utterance.voice = frenchVoice;
    }

    window.speechSynthesis.speak(utterance);
  } catch {
    // Graceful no-op in restricted browser contexts
  }
}

export const FRENCH_ACCENT_CHARS = ['é', 'è', 'ê', 'à', 'ç', 'ù', 'î', 'ô', 'œ', "'"] as const;

export type AnswerStatus = 'correct' | 'half' | 'wrong';

export interface AnswerEvaluation {
  status: AnswerStatus;
  reasonDe?: string;
}

function cleanFrenchCore(input: string, preserveCase: boolean): string {
  const base = input
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/’/g, "'")
    .replace(/\s*'\s*/g, "'")
    .replace(/\s*([?!.,;:])\s*$/g, '')
    .trim();
  return preserveCase ? base : base.toLowerCase();
}

function stripFrenchDiacritics(input: string): string {
  return input
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function normalizeFrenchAnswer(input: string): string {
  return cleanFrenchCore(input, false);
}

/**
 * Evaluates a French answer with 3 outcomes:
 * - 'correct': Exact spelling, accents, and capitalization match.
 * - 'half': Small mistake — e.g. wrong capitalization (Bonjour vs bonjour), missing/wrong accent (tres vs très), or missing hyphen.
 * - 'wrong': Incorrect word or spelling mistake.
 */
export function evaluateFrenchAnswer(
  userInput: string,
  expectedCandidates: string[]
): AnswerEvaluation {
  const userExact = cleanFrenchCore(userInput, true);
  if (!userExact) {
    return {status: 'wrong'};
  }

  let best: AnswerEvaluation = {status: 'wrong'};
  const userLower = userExact.toLowerCase();
  const userNoAccentExactCase = stripFrenchDiacritics(userExact);
  const userNoAccentLower = stripFrenchDiacritics(userLower);
  const userLooseHyphen = userNoAccentLower.replace(/-/g, ' ').replace(/\s+/g, ' ').trim();

  for (const rawCandidate of expectedCandidates) {
    const candExact = cleanFrenchCore(rawCandidate, true);
    if (!candExact) continue;

    if (userExact === candExact) {
      return {status: 'correct'};
    }

    const candLower = candExact.toLowerCase();
    if (userLower === candLower) {
      best = {
        status: 'half',
        reasonDe: 'Fast richtig (halber Fehler): Achte auf die Groß- und Kleinschreibung!',
      };
      continue;
    }

    const candNoAccentExactCase = stripFrenchDiacritics(candExact);
    if (userNoAccentExactCase === candNoAccentExactCase) {
      if (best.status === 'wrong') {
        best = {
          status: 'half',
          reasonDe: 'Fast richtig (halber Fehler): Achte auf die Akzente / Sonderzeichen (é, è, à, ç, œ)!',
        };
      }
      continue;
    }

    const candNoAccentLower = stripFrenchDiacritics(candLower);
    if (userNoAccentLower === candNoAccentLower) {
      if (best.status === 'wrong') {
        best = {
          status: 'half',
          reasonDe: 'Fast richtig (halber Fehler): Achte auf Groß-/Kleinschreibung und Akzente!',
        };
      }
      continue;
    }

    const candLooseHyphen = candNoAccentLower.replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
    if (userLooseHyphen === candLooseHyphen) {
      if (best.status === 'wrong') {
        best = {
          status: 'half',
          reasonDe: 'Fast richtig (halber Fehler): Achte auf den Bindestrich und Sonderzeichen!',
        };
      }
    }
  }

  return best;
}

export function normalizeGermanMeaning(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .replace(/[!?.,]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanGermanCore(input: string, preserveCase: boolean): string {
  const cleaned = input
    .trim()
    .replace(/\([^)]*\)/g, '')
    .replace(/^(hier:|auch:|wörtlich:)\s*/i, '')
    .replace(/[!?.,]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return preserveCase ? cleaned : cleaned.toLowerCase();
}

function expandGermanCandidates(expectedGerman: string): string[] {
  const stripArticle = (s: string) =>
    s.replace(/^(der\/die|ein\/eine|der|die|das|ein|eine|einen|etw\.|jdn\.|jdm\.)\s+/i, '').trim();

  const rawParts = expectedGerman
    .split(/[,;]/)
    .flatMap((part) => {
      const trimmed = part.trim();
      // Handle "der/die Freund/in" or "ein Onkel" or "arbeiten / lernen"
      if (trimmed.includes(' / ') || (!trimmed.includes('der/die') && !trimmed.includes('ein/eine') && !trimmed.includes('/in') && !trimmed.includes('/e'))) {
        return trimmed.split('/');
      }
      return [trimmed];
    })
    .map((p) => cleanGermanCore(p, true))
    .filter(Boolean);

  const full = cleanGermanCore(expectedGerman, true);
  const candidates = new Set<string>();

  for (const item of [full, ...rawParts]) {
    if (!item) continue;
    candidates.add(item);
    const noArt = stripArticle(item);
    if (noArt) candidates.add(noArt);
    const noPrefix = stripArticle(noArt);
    if (noPrefix) candidates.add(noPrefix);
    // Support gender slash forms like "Freund/in" -> "Freund", "Freundin"
    if (item.includes('/in')) {
      candidates.add(item.replace('/in', ''));
      candidates.add(item.replace('/in', 'in'));
      const noA = stripArticle(item);
      candidates.add(noA.replace('/in', ''));
      candidates.add(noA.replace('/in', 'in'));
    }
    if (item.includes('/e')) {
      candidates.add(item.replace('/e', ''));
      candidates.add(item.replace('/e', 'e'));
      const noA = stripArticle(item);
      candidates.add(noA.replace('/e', ''));
      candidates.add(noA.replace('/e', 'e'));
    }
  }

  return Array.from(candidates).filter(Boolean);
}

/**
 * Evaluates a German translation typed by the student with 3 outcomes:
 * - 'correct': Matches meaning AND German capitalization.
 * - 'half': Meaning is right, but capitalization (e.g. lowercase noun) or ß/ss differs.
 * - 'wrong': Does not match any valid meaning.
 */
export function evaluateGermanVocabAnswer(
  userInput: string,
  expectedGerman: string
): AnswerEvaluation {
  const userExact = cleanGermanCore(userInput, true);
  if (!userExact) return {status: 'wrong'};

  const candidates = expandGermanCandidates(expectedGerman);
  const userLower = userExact.toLowerCase();
  const userSs = userLower.replace(/ß/g, 'ss');

  let best: AnswerEvaluation = {status: 'wrong'};

  for (const cand of candidates) {
    if (userExact === cand) {
      return {status: 'correct'};
    }
    if (userLower === cand.toLowerCase()) {
      best = {
        status: 'half',
        reasonDe: 'Fast richtig (halber Fehler): Achte auf Groß- und Kleinschreibung im Deutschen!',
      };
      continue;
    }
    if (userSs === cand.toLowerCase().replace(/ß/g, 'ss')) {
      if (best.status === 'wrong') {
        best = {
          status: 'half',
          reasonDe: 'Fast richtig (halber Fehler): Achte auf ß / ss.',
        };
      }
    }
  }

  return best;
}

export function matchesGermanVocabAnswer(userInput: string, expectedGerman: string): boolean {
  const res = evaluateGermanVocabAnswer(userInput, expectedGerman);
  return res.status === 'correct' || res.status === 'half';
}

export function buildWordMaskHint(word: string): string {
  return word
    .split(' ')
    .map((part) => {
      if (part.length <= 2) return `${part[0] ?? ''}${'_'.repeat(Math.max(0, part.length - 1))}`;
      return `${part.slice(0, 2)} ${part
        .slice(2)
        .replace(/[a-zA-ZÀ-ÿœŒ]/g, '_')}`;
    })
    .join('   ');
}
