// Professional Web Audio API fitness timer sound engine.
// Synthesizes clean, balanced training tones with zero external audio files.
// Safely no-ops if Web Audio is unavailable or blocked by the browser.

export interface SoundPreferences {
  enabled: boolean;
  volume: number; // 0..1
}

const SOUND_STORAGE_KEY = 'myday_workout_sound_prefs';
const DEFAULT_PREFS: SoundPreferences = { enabled: true, volume: 0.75 };

let sharedCtx: AudioContext | null = null;

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_PREFS.volume;
  return Math.min(1, Math.max(0, value));
}

export function getSoundPreferences(): SoundPreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_PREFS };
  try {
    const raw = window.localStorage.getItem(SOUND_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<SoundPreferences>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_PREFS.enabled,
      volume: typeof parsed.volume === 'number' ? clampVolume(parsed.volume) : DEFAULT_PREFS.volume,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function saveSoundPreferences(prefs: SoundPreferences): SoundPreferences {
  const safe: SoundPreferences = {
    enabled: Boolean(prefs.enabled),
    volume: clampVolume(prefs.volume),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SOUND_STORAGE_KEY, JSON.stringify(safe));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }
  return safe;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  return sharedCtx;
}

export function unlockAudio(): void {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
  } catch {
    // Ignore audio permission errors
  }
}

function withActiveContext(
  overridePrefs: SoundPreferences | undefined,
  fn: (ctx: AudioContext, masterGain: number) => void
): void {
  try {
    const prefs = overridePrefs ?? getSoundPreferences();
    if (!prefs.enabled || prefs.volume <= 0.001) return;

    const ctx = getAudioContext();
    if (!ctx) return;

    const run = () => fn(ctx, clampVolume(prefs.volume));
    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(run)
        .catch(() => undefined);
    } else {
      run();
    }
  } catch {
    // Silently ignore if browser blocks audio playback
  }
}

interface ToneOptions {
  freq: number;
  startOffset: number;
  duration: number;
  peak: number;
  type?: OscillatorType;
  attack?: number;
  endFreq?: number;
}

function scheduleTone(ctx: AudioContext, masterVolume: number, opts: ToneOptions): void {
  const now = ctx.currentTime;
  const start = now + opts.startOffset;
  const attack = opts.attack ?? 0.012;
  const peakGain = Math.max(0.0005, opts.peak * masterVolume);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(opts.freq, start);
  if (opts.endFreq && opts.endFreq > 0) {
    osc.frequency.exponentialRampToValueAtTime(opts.endFreq, start + opts.duration);
  }

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peakGain, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + opts.duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + opts.duration + 0.03);
}

/** Short crisp ascending cue when starting a workout or hold countdown. */
export function playStartSignal(prefs?: SoundPreferences): void {
  withActiveContext(prefs, (ctx, vol) => {
    scheduleTone(ctx, vol, { freq: 523.25, startOffset: 0, duration: 0.13, peak: 0.22, type: 'triangle', attack: 0.008 });
    scheduleTone(ctx, vol, { freq: 783.99, startOffset: 0.11, duration: 0.2, peak: 0.24, type: 'sine', attack: 0.01 });
  });
}

/** Clean, subtle countdown pulse for the final 3 seconds (3, 2, 1). */
export function playCountdownTick(secondsLeft: number, prefs?: SoundPreferences): void {
  withActiveContext(prefs, (ctx, vol) => {
    const freqMap: Record<number, number> = { 3: 523.25, 2: 587.33, 1: 659.25 };
    const freq = freqMap[secondsLeft] ?? 523.25;
    scheduleTone(ctx, vol, {
      freq,
      startOffset: 0,
      duration: 0.11,
      peak: secondsLeft === 1 ? 0.2 : 0.15,
      type: 'sine',
      attack: 0.006,
    });
  });
}

/** Crisp, warm confirmation chime when manually checking off a completed set. */
export function playSetConfirmSound(prefs?: SoundPreferences): void {
  withActiveContext(prefs, (ctx, vol) => {
    scheduleTone(ctx, vol, { freq: 587.33, startOffset: 0, duration: 0.16, peak: 0.2, type: 'sine', attack: 0.008 });
    scheduleTone(ctx, vol, { freq: 880.0, startOffset: 0.09, duration: 0.28, peak: 0.22, type: 'sine', attack: 0.01 });
  });
}

/** Clear, resonant fitness chime when a timed hold countdown reaches zero. */
export function playHoldCompleteSound(prefs?: SoundPreferences): void {
  withActiveContext(prefs, (ctx, vol) => {
    // Clean harmonic chime chord (D5 + A5 + D6) with smooth bell decay
    scheduleTone(ctx, vol, { freq: 587.33, startOffset: 0, duration: 0.95, peak: 0.22, type: 'sine', attack: 0.01 });
    scheduleTone(ctx, vol, { freq: 880.0, startOffset: 0.01, duration: 0.72, peak: 0.14, type: 'triangle', attack: 0.01 });
    scheduleTone(ctx, vol, { freq: 1174.66, startOffset: 0.02, duration: 0.55, peak: 0.09, type: 'sine', attack: 0.008 });
    // Gentle follow-up tap for clarity in noisy spaces
    scheduleTone(ctx, vol, { freq: 880.0, startOffset: 0.28, duration: 0.65, peak: 0.18, type: 'sine', attack: 0.01 });
  });
}

/** Distinct rhythmic triple-pulse alert when a rest timer ends. */
export function playRestEndSound(prefs?: SoundPreferences): void {
  withActiveContext(prefs, (ctx, vol) => {
    scheduleTone(ctx, vol, { freq: 659.25, startOffset: 0, duration: 0.12, peak: 0.2, type: 'triangle', attack: 0.007 });
    scheduleTone(ctx, vol, { freq: 659.25, startOffset: 0.15, duration: 0.12, peak: 0.2, type: 'triangle', attack: 0.007 });
    scheduleTone(ctx, vol, { freq: 987.77, startOffset: 0.31, duration: 0.38, peak: 0.24, type: 'sine', attack: 0.009 });
  });
}

/** Uplifting ascending chord arpeggio when finishing a workout with confirmed sets. */
export function playWorkoutCompleteSound(prefs?: SoundPreferences): void {
  withActiveContext(prefs, (ctx, vol) => {
    const chord = [
      { freq: 523.25, offset: 0, duration: 0.65, peak: 0.18 },
      { freq: 659.25, offset: 0.1, duration: 0.65, peak: 0.18 },
      { freq: 783.99, offset: 0.2, duration: 0.72, peak: 0.2 },
      { freq: 1046.5, offset: 0.32, duration: 0.95, peak: 0.22 },
    ];
    for (const note of chord) {
      scheduleTone(ctx, vol, {
        freq: note.freq,
        startOffset: note.offset,
        duration: note.duration,
        peak: note.peak,
        type: 'sine',
        attack: 0.012,
      });
    }
  });
}

/** Default timer chime alias. */
export function playTimerChime(): void {
  playHoldCompleteSound();
}
