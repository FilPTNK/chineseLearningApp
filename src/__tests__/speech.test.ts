import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { hasVoice, speak } from '../lib/speech';

// jsdom has no speech synthesis: a device without voices.
const played: string[] = [];
beforeEach(() => {
  vi.stubGlobal('Audio', class {
    src = '';
    async play() {
      played.push(this.src);
    }
    pause() {}
  });
});
afterEach(() => {
  played.length = 0;
  vi.unstubAllGlobals();
});

it('reads the words of HSK 1 from recordings when the device has no Chinese voice', () => {
  expect(hasVoice('zh')).toBe(false);
  expect(speak('你好', 'zh')).toBe(true);
  expect(played).toEqual(['/sounds/ni3hao3.m4a']);
});

it('stays silent for what has no recording', () => {
  expect(speak('你好吗？', 'zh')).toBe(false);
  expect(speak('constructor', 'zh')).toBe(false);
  expect(speak('안녕', 'ko')).toBe(false);
  expect(played).toEqual([]);
});
