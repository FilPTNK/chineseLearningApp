import { useSyncExternalStore } from 'react';
import { hasClip, playClip } from './clips';
import type { Language } from './language';

/**
 * Korean and Chinese audio through the browser's speech synthesis (Web Speech API): the voice comes from the device,
 * so availability varies. Without a Chinese voice, the words of HSK 1 are played from recordings (clips.ts). For
 * everything else the app hides its play buttons and listening questions instead of using the wrong voice.
 */
const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;

/** Voice tags to look for, best first. Cantonese (zh-HK) would read Mandarin wrong, so it is left out. */
const TAGS: Record<Language, string[]> = { ko: ['ko'], zh: ['zh-cn', 'cmn', 'zh-hans', 'zh-tw'] };

function findVoice(language: Language): SpeechSynthesisVoice | null {
  const voices = synth?.getVoices() ?? [];
  for (const tag of TAGS[language]) {
    const match = voices.find((v) => v.lang.toLowerCase().replace('_', '-').startsWith(tag));
    if (match) return match;
  }
  return null;
}

let voices = { ko: findVoice('ko'), zh: findVoice('zh') };
const listeners = new Set<() => void>();

// Voices load asynchronously in most browsers.
synth?.addEventListener?.('voiceschanged', () => {
  voices = { ko: findVoice('ko'), zh: findVoice('zh') };
  listeners.forEach((listener) => listener());
});

export function speak(text: string, language: Language): boolean {
  const voice = voices[language];
  if (!synth || !voice) {
    if (language !== 'zh' || !hasClip(text)) return false;
    void playClip(text);
    return true;
  }
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = voice.lang;
  utterance.voice = voice;
  utterance.rate = 0.8;
  synth.speak(utterance);
  return true;
}

/** Whether the device itself has a voice, outside a component. */
export const hasVoice = (language: Language) => voices[language] !== null;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Whether a text can be read aloud here, or without one, whether this device can read anything in a language. */
export function useVoice(language: Language, text?: string): boolean {
  const voice = useSyncExternalStore(subscribe, () => voices[language] !== null, () => false);
  return voice || (language === 'zh' && text !== undefined && hasClip(text));
}

export const speakKorean = (text: string) => speak(text, 'ko');
export const useKoreanVoice = () => useVoice('ko');
