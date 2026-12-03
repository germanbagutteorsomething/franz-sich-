const SOUND_MUTE_KEY = 'atelier_francais_7_sound_muted_v1';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export function isSoundMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(SOUND_MUTE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SOUND_MUTE_KEY, muted ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  type: OscillatorType,
  peakGain: number
): void {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

/**
 * Bright ascending chime for fully correct answers.
 */
export function playCorrectSound(): void {
  if (isSoundMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  playTone(ctx, 523.25, 0.0, 0.14, 'triangle', 0.14); // C5
  playTone(ctx, 659.25, 0.08, 0.16, 'triangle', 0.15); // E5
  playTone(ctx, 783.99, 0.16, 0.26, 'sine', 0.16); // G5
}

/**
 * Gentle neutral double-nudge for "halber Fehler" (e.g. wrong capitalization or missing accent).
 */
export function playHalfMistakeSound(): void {
  if (isSoundMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  playTone(ctx, 440.0, 0.0, 0.15, 'triangle', 0.12); // A4
  playTone(ctx, 392.0, 0.13, 0.16, 'triangle', 0.11); // G4
  playTone(ctx, 493.88, 0.27, 0.22, 'sine', 0.12); // B4 (open, gentle nudge)
}

/**
 * Soft low descending two-tone signal for wrong answers.
 */
export function playWrongSound(): void {
  if (isSoundMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  playTone(ctx, 246.94, 0.0, 0.18, 'triangle', 0.14); // B3
  playTone(ctx, 185.0, 0.14, 0.28, 'triangle', 0.14); // F#3
}
