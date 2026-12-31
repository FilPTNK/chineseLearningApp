import { clipUrl, playUrl, stopClip } from './clips';
import type { Question } from './hangulQuiz';
import { hasVoice, speak } from './speech';
import { SPOKEN } from './sounds';

/**
 * Plays single Chinese syllables. The device voice reads them, the same one that reads the words, so a learner hears one
 * voice throughout. Without such a voice the recordings in public/sounds are played; they are fetched whole before they
 * are needed, so they start at once and work offline later.
 */
const clips = new Map<string, string>();
const LIMIT_MS = 5000;

async function load(syllable: string): Promise<void> {
  if (clips.has(syllable)) return;
  const response = await fetch(clipUrl(syllable), { signal: AbortSignal.timeout(LIMIT_MS) });
  // A host that answers every address with the app itself sends HTML, not sound.
  if (!response.ok || response.headers.get('content-type')?.includes('html')) throw new Error(`No recording of ${syllable}`);
  clips.set(syllable, URL.createObjectURL(await response.blob()));
}

/** Makes sure the sound questions can be played, and leaves out those that can't, for example without a connection. */
export async function withRecordings(questions: Question[]): Promise<Question[]> {
  if (hasVoice('zh')) return questions;
  const ready = await Promise.all(questions.map((q) => (q.sounds ? Promise.all(q.sounds.map(load)).then(() => true, () => false) : true)));
  return questions.filter((_, i) => ready[i]);
}

/** Plays a syllable, stopping the one before. Resolves to false when it could not be loaded or the browser refused. */
export async function playSyllable(syllable: string): Promise<boolean> {
  if (hasVoice('zh') && speak(SPOKEN[syllable], 'zh')) return true;
  try {
    await load(syllable);
  } catch {
    return false;
  }
  return playUrl(clips.get(syllable)!);
}

export const stopRecording = stopClip;
