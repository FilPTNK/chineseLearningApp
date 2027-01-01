import { useSyncExternalStore } from 'react';

/**
 * Short feedback sounds for right and wrong answers, synthesized with the Web Audio API:
 * no files to download or cache, and nothing to license. A per-device preference
 * (on unless the learner turns it off), never synced.
 *
 * Sounds play on their own AudioContext, so they never cut off speech synthesis.
 */
const KEY = 'hanzi-trainer:sfx';

function read(): boolean {
  try {
    return localStorage.getItem(KEY) !== '0';
  } catch {
    return true;
  }
}

let enabled = read();
const listeners = new Set<() => void>();

export const isSfxEnabled = (): boolean => enabled;

export function setSfxEnabled(next: boolean): void {
  enabled = next;
  try {
    if (next) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, '0');
  } catch {
    // Storage blocked: keep the choice for this visit only.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSfxEnabled(): boolean {
  return useSyncExternalStore(subscribe, isSfxEnabled, () => true);
}

type Ctx = typeof AudioContext;
let context: AudioContext | null = null;

function audio(): AudioContext | null {
  if (context) return context;
  const Ctor: Ctx | undefined =
    typeof window === 'undefined' ? undefined : (window.AudioContext ?? (window as unknown as { webkitAudioContext?: Ctx }).webkitAudioContext);
  if (!Ctor) return null;
  try {
    context = new Ctor();
  } catch {
    return null;
  }
  return context;
}

/** One soft note: a quick attack and an exponential fade, so it never clicks. */
function note(ctx: AudioContext, { freq, to, start, length, type, volume }: { freq: number; /** Slides here over the note. */ to?: number; start: number; length: number; type: OscillatorType; volume: number }) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, start + length * 0.6);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + length + 0.02);
}

export type Sfx = 'correct' | 'wrong' | 'done' | 'collect' | 'pickup' | 'tick' | 'stat1' | 'stat2' | 'stat3';

/** The three results at the end of a round, each higher than the one before: E, G, C. */
const STATS = { stat1: 659.25, stat2: 783.99, stat3: 1046.5 };

/** Notes a run of pickups climbs through (C major pentatonic), so many in a row never clash. */
const PICKUPS = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];

/** Plays a feedback sound, unless sounds are off or the browser has no Web Audio. Returns whether it played. `step` is how far into a run of pickups this one is, from 0 to 1. */
export function playSfx(kind: Sfx, step = 0): boolean {
  if (!enabled) return false;
  const ctx = audio();
  if (!ctx) return false;
  if (ctx.state === 'suspended') void ctx.resume();
  const t = ctx.currentTime + 0.01;
  if (kind === 'correct') {
    // A bright rising pair, about 0.25 s.
    note(ctx, { freq: 659.25, start: t, length: 0.12, type: 'sine', volume: 0.16 });
    note(ctx, { freq: 987.77, start: t + 0.09, length: 0.17, type: 'sine', volume: 0.14 });
  } else if (kind === 'collect') {
    // A small fanfare for a reward, about 1.3 s: a quick run up, then a held chord with coins dropping over it.
    [523.25, 659.25, 783.99].forEach((freq, i) => note(ctx, { freq, start: t + i * 0.09, length: 0.16, type: 'triangle', volume: 0.13 }));
    [523.25, 783.99, 1046.5, 1318.51].forEach((freq) => note(ctx, { freq, start: t + 0.28, length: 0.85, type: 'sine', volume: 0.07 }));
    [2093, 2637.02, 3135.96, 4186.01].forEach((freq, i) => note(ctx, { freq, start: t + 0.42 + i * 0.1, length: 0.3, type: 'sine', volume: 0.035 }));
  } else if (kind === 'pickup') {
    // Picking something up in a game: a soft bubble that slides up, about 0.1 s. Many come in a row, each a little higher.
    const freq = PICKUPS[Math.round(step * (PICKUPS.length - 1))];
    note(ctx, { freq: freq * 0.6, to: freq * 1.25, start: t, length: 0.11, type: 'sine', volume: 0.15 });
    note(ctx, { freq: freq * 1.2, to: freq * 2.5, start: t + 0.01, length: 0.06, type: 'triangle', volume: 0.03 });
  } else if (kind === 'tick') {
    // A tiny click while a number rolls. Quiet, since many come in a row.
    note(ctx, { freq: 1800, start: t, length: 0.03, type: 'triangle', volume: 0.035 });
  } else if (kind === 'stat1' || kind === 'stat2' || kind === 'stat3') {
    // A round pop with its octave on top, about 0.3 s.
    note(ctx, { freq: STATS[kind], start: t, length: 0.28, type: 'sine', volume: 0.16 });
    note(ctx, { freq: STATS[kind] * 2, start: t + 0.02, length: 0.16, type: 'sine', volume: 0.05 });
  } else if (kind === 'done') {
    // Three rising notes at the end of a round, about 0.6 s.
    note(ctx, { freq: 523.25, start: t, length: 0.16, type: 'sine', volume: 0.13 });
    note(ctx, { freq: 659.25, start: t + 0.12, length: 0.18, type: 'sine', volume: 0.13 });
    note(ctx, { freq: 1046.5, start: t + 0.25, length: 0.36, type: 'sine', volume: 0.12 });
  } else {
    // A low, soft falling pair, under 0.3 s. Gentle, not a buzzer.
    note(ctx, { freq: 311.13, start: t, length: 0.14, type: 'triangle', volume: 0.18 });
    note(ctx, { freq: 233.08, start: t + 0.1, length: 0.17, type: 'triangle', volume: 0.16 });
  }
  return true;
}
