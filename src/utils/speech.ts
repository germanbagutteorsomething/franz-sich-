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

export function normalizeFrenchAnswer(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/’/g, "'")
    .replace(/\s*'\s*/g, "'");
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

export function matchesGermanVocabAnswer(userInput: string, expectedGerman: string): boolean {
  const userNorm = normalizeGermanMeaning(userInput);
  if (!userNorm) return false;

  const stripArticle = (s: string) =>
    s.replace(/^(der|die|das|ein|eine|einen)\s+/i, '').trim();

  const variants = expectedGerman
    .split(/[/,]/)
    .map((part) => normalizeGermanMeaning(part))
    .filter(Boolean);

  const fullNormalized = normalizeGermanMeaning(expectedGerman);
  const allCandidates = new Set<string>([
    fullNormalized,
    stripArticle(fullNormalized),
    ...variants,
    ...variants.map(stripArticle),
  ]);

  return allCandidates.has(userNorm) || allCandidates.has(stripArticle(userNorm));
}
