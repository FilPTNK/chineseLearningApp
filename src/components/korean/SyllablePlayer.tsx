import { useEffect, useMemo, type CSSProperties } from 'react';
import type { CourseWord } from '../../lib/course';
import type { HangulItem } from '../../lib/hangul';
import { blockSound, hangulData, hangulParts, isHangul, letterSound } from '../../lib/hangulStrokes';
import { usePlayback } from '../../lib/playback';
import { speak, useVoice } from '../../lib/speech';
import { STROKE_MS } from '../../lib/wordScenes';
import { PlayerControls, PlayerTrack } from '../PlayerControls';
import { WrittenStrokes } from '../WrittenStrokes';

const FLIP = 'translate(0 900) scale(1 -1)';
/** Each letter of a block is lit for this long. */
const LETTER_MS = 1000;

type Scene = { kind: 'write' | 'letters'; char: string } | { kind: 'word' };

/** A new syllable is written, then its letters light up one by one. One met before is only written. A longer word ends whole. */
export function syllableScenes(word: string, known: ReadonlySet<string>): Scene[] {
  const blocks = [...new Set(word)].filter(isHangul);
  const scenes = blocks.flatMap((char): Scene[] => (known.has(char) ? [{ kind: 'write', char }] : [{ kind: 'write', char }, { kind: 'letters', char }]));
  return [...word].length > 1 ? [...scenes, { kind: 'word' }] : scenes;
}

const ROLE = { initial: 'first sound', vowel: 'vowel', final: 'at the end' };

function duration(scene: Scene): number {
  if (scene.kind === 'word') return 2500;
  const { strokes } = hangulData(scene.char);
  return scene.kind === 'write' ? Math.max(strokes.length * STROKE_MS + 900, 1800) : hangulParts(scene.char).length * LETTER_MS + 900;
}

const turn = (i: number) => ({ animationDelay: `${i * LETTER_MS}ms`, animationDuration: `${LETTER_MS}ms` }) as CSSProperties;

/**
 * One Korean word taught like a short video, the way WordPlayer does it for Chinese. Only whole words are read aloud, as
 * voices read a lone syllable unclearly: a block that is no word comes with an `example` to hear it in.
 */
export function SyllablePlayer({ word, known, example }: { word: CourseWord; known: ReadonlySet<string>; example?: HangulItem['example'] }) {
  const voice = useVoice('ko');
  const scenes = useMemo(() => syllableScenes(word.text, known), [word.text, known]);
  const playback = usePlayback(scenes.length, (i) => duration(scenes[i]));
  const { at, run, frozen } = playback;
  const scene = scenes[at];
  const single = [...word.text].length === 1;
  const meaning = (
    <div className="player__info">
      <p className="player__pinyin">{word.roman}</p>
      <p className="player__meaning">{word.en}</p>
      {word.note && <p className="muted">{word.note}</p>}
    </div>
  );

  useEffect(() => {
    if (voice && !example && (scene.kind === 'word' || (single && scene.kind === 'write'))) speak(word.text, 'ko');
  }, [scene, run, voice, word.text, single, example]);

  const parts = scene.kind === 'letters' ? hangulParts(scene.char) : [];
  const blocks = [...word.text].filter(isHangul);
  // Sounds move or change between blocks: 음악 is read "eu mak".
  const changes = !single && blocks.map(blockSound).join('') !== word.roman.replace(/ /g, '');
  return (
    <div className={`player${frozen ? ' is-paused' : ''}`}>
      <PlayerTrack {...playback} />
      <div className="player__stage" key={`${at}-${run}`}>
        {scene.kind === 'word' ? (
          <div className="player__word">
            <p className="player__hanzi" lang="ko">
              {word.text}
            </p>
            {meaning}
          </div>
        ) : (
          <svg className="player__svg" viewBox="-60 -60 1144 1144" role="img" aria-label={scene.char}>
            <g transform={FLIP}>
              {scene.kind === 'write' ? (
                <WrittenStrokes data={hangulData(scene.char)} />
              ) : (
                parts.map((part, i) => (
                  <g key={part.role} className="player__letter" style={turn(i)}>
                    {part.strokes.map((s) => (
                      <path key={s} d={hangulData(scene.char).strokes[s]} />
                    ))}
                  </g>
                ))
              )}
            </g>
          </svg>
        )}
      </div>
      <div className="player__notes">
        {single ? meaning : scene.kind !== 'word' && <p className="player__pinyin">{blockSound(scene.char)}</p>}
        {scene.kind === 'letters' && (
          <ul className="player__parts" key={`${at}-${run}`}>
            {parts.map((part, i) => (
              <li key={part.role} className="player__letter-card" style={turn(i)}>
                <span className="player__part-glyph" lang="ko">
                  {part.letter}
                </span>
                <span>
                  <b>{letterSound(part) || 'silent'}</b>
                  <span className="muted small">{ROLE[part.role]}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        {scene.kind === 'word' && changes && <p className="player__caption">Read together, some sounds change: {word.roman}.</p>}
        {example && (
          <p className="muted">
            Example: <span lang="ko">{example.word}</span> · {example.roman} · {example.meaning}
          </p>
        )}
      </div>
      <PlayerControls playback={playback} say={example?.word ?? word.text} language="ko" />
    </div>
  );
}
