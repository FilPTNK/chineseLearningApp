import CLIPS from '../data/chinese-voice.json';

/**
 * Chinese read by one recorded voice, for devices without a Chinese voice of their own (Facebook's browser on Android
 * is one): the words of HSK 1, their characters, sound parts and radicals, and the syllables of the sound practice.
 * The files are in public/sounds, named after what is read (ni3hao3); see SOURCE.txt there and scripts/voice.
 */
const files = CLIPS as Record<string, string>;

export const clipUrl = (name: string) => `${import.meta.env.BASE_URL}sounds/${name}.m4a`;
export const hasClip = (text: string) => Object.hasOwn(files, text);

let player: HTMLAudioElement | null = null;

/** Plays a sound file, stopping the one before. One player for all, so once a tap has let it play, it stays allowed. */
export async function playUrl(url: string): Promise<boolean> {
  try {
    player ??= new Audio();
    player.src = url;
    await player.play();
    return true;
  } catch (error) {
    // Another clip started before this one did: nothing is wrong.
    return error instanceof DOMException && error.name === 'AbortError';
  }
}

export const playClip = (text: string) => playUrl(clipUrl(files[text]));

export function stopClip() {
  player?.pause();
}
