import type { CharacterJson } from 'hanzi-writer';
import { Fragment, useEffect, useMemo, useState } from 'react';
import { t } from '../lib/i18n';
import { ANCIENT } from '../lib/ancientCharacters';
import { loadCharData, loadedCharData } from '../lib/hanzi';
import { lessMotion, usePlayback } from '../lib/playback';
import { blend, BUILT, flipLine, radicalScenes, resample, saidAs, type Point, type Radical, type RadicalScene } from '../lib/radicalScenes';
import { speak, useVoice } from '../lib/speech';
import { STROKE_MS } from '../lib/wordScenes';
import { Icon } from './Icon';
import { MoreAbout } from './MoreAbout';
import { PlayerControls, PlayerTrack } from './PlayerControls';
import { AncientCharacter, RadicalPicture } from './RadicalPicture';
import { WrittenStrokes } from './WrittenStrokes';

const FLIP = 'translate(0 900) scale(1 -1)';
const MORPH_MS = 2200;
const HOLD_MS = 700;
const path = (line: Point[]) => line.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');

function useCharData(char: string) {
  const [data, setData] = useState(() => loadedCharData(char));
  useEffect(() => {
    let active = true;
    loadCharData(char).then((d) => active && setData(d), () => {});
    return () => {
      active = false;
    };
  }, [char]);
  return data;
}

/** Runs from 0 to 1 after a short hold. Freezes while paused; jumps to the end with reduced motion. */
function useMorph(paused: boolean) {
  const [elapsed, setElapsed] = useState(() => (lessMotion() ? HOLD_MS + MORPH_MS : 0));
  const done = elapsed >= HOLD_MS + MORPH_MS;
  useEffect(() => {
    if (paused || done) return;
    let before = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const passed = Math.min(50, now - before);
      before = now;
      setElapsed((e) => e + passed);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [paused, done]);
  const t = Math.min(1, Math.max(0, (elapsed - HOLD_MS) / MORPH_MS));
  return t * t * (3 - 2 * t);
}

/** The whole character moves over to the left side of another one, which then fades in next to it. */
function SideMorph({ strokes, from, to, paused }: { strokes: number[]; from: CharacterJson; to: CharacterJson; paused: boolean }) {
  const t = useMorph(paused);
  // 人 → 亻 keeps its two strokes, so they can move. 水 → 氵 has fewer, so one fades into the other.
  const lines = useMemo(
    () => (from.strokes.length === strokes.length ? strokes.map((at, i) => [resample(flipLine(from.medians[i])), resample(flipLine(to.medians[at]))]) : null),
    [strokes, from, to],
  );
  const settled = lines ? Math.max(0, (t - 0.8) / 0.2) : Math.max(0, t * 2 - 1);
  return (
    <>
      {lines ? (
        <g opacity={1 - settled}>
          {lines.map(([a, b], i) => (
            <path key={i} className="pic-line is-mark" d={path(blend(a, b, t))} strokeWidth={70} />
          ))}
        </g>
      ) : (
        <g transform={FLIP} opacity={Math.max(0, 1 - t * 2)}>
          {from.strokes.map((d, i) => (
            <path key={i} d={d} className="player__stroke is-mark" />
          ))}
        </g>
      )}
      <g transform={FLIP} opacity={settled}>
        {to.strokes.map((d, i) => (
          <path key={i} d={d} className={`player__stroke ${strokes.includes(i) ? 'is-mark' : 'is-dim'}`} />
        ))}
      </g>
    </>
  );
}

function Example({ example }: { example: Radical['examples'][number] }) {
  const data = useCharData(example.char);
  return (
    <li>
      {data ? (
        <svg viewBox="0 0 1024 1024" role="img" aria-label={example.char}>
          <g transform={FLIP}>
            {data.strokes.map((d, i) => (
              <path key={i} d={d} className={`player__stroke${example.strokes.includes(i) ? ' is-mark' : ''}`} />
            ))}
          </g>
        </svg>
      ) : (
        <span className="radical__type" lang="zh-Hans">{example.char}</span>
      )}
      <span className="muted">{example.pinyin}</span>
      <b lang="vi">{example.meaning}</b>
    </li>
  );
}

function Stage({ radical, scene, paused }: { radical: Radical; scene: RadicalScene; paused: boolean }) {
  const { glyph, side } = radical;
  const ancient = ANCIENT[radical.id];
  const built = BUILT[radical.id];
  const own = useCharData(glyph);
  const beside = useCharData(side?.char ?? glyph);
  const full = useCharData(built?.from ?? glyph);
  if (scene === 'examples' || scene === 'twin') {
    const shown = scene === 'twin' ? built.twin!.pair : radical.examples;
    return (
      <ul className={`radical__examples${shown.length % 2 ? '' : ' is-even'}`}>
        {shown.map((e) => (
          <Example key={e.char} example={e} />
        ))}
      </ul>
    );
  }
  if (scene === 'side' && side) {
    // Without stroke data (first visit while offline) the character still shows in type.
    if (!own || !beside) return <p className="player__glyph" lang="zh-Hans">{side.form}</p>;
    return (
      <svg className="player__svg" viewBox="-60 -60 1144 1144" role="img" aria-label={side.form}>
        <SideMorph strokes={side.strokes} from={own} to={beside} paused={paused} />
      </svg>
    );
  }
  if (built && scene === 'join') {
    return (
      <div className="radical__path">
        {built.parts.map((part, i) => (
          <Fragment key={part.picture}>
            {i > 0 && <Icon name="plus" />}
            <svg viewBox="0 0 1024 1024" role="img" aria-label={part.label}>
              <RadicalPicture id={part.picture} />
            </svg>
          </Fragment>
        ))}
        <Icon name="arrow" />
        <svg viewBox="0 0 1024 1024" role="img" aria-label={radical.meaning}>
          <RadicalPicture id={radical.id} />
        </svg>
      </div>
    );
  }
  if (built && scene === 'short') {
    return (
      <div className="radical__path">
        {ancient && (
          <>
            <svg viewBox="0 0 1024 1024" role="img" aria-label={t('Chữ cổ của {0}', built.from)}>
              <AncientCharacter id={radical.id} />
            </svg>
            <Icon name="arrow" />
          </>
        )}
        <svg viewBox="0 0 1024 1024" role="img" aria-label={built.from}>
          <g transform={FLIP}>
            {full?.strokes.map((d, i) => (
              <path key={i} d={d} className="player__stroke" />
            ))}
          </g>
        </svg>
        <Icon name="arrow" />
        <svg viewBox="0 0 1024 1024" role="img" aria-label={glyph}>
          <g transform={FLIP}>{own && <WrittenStrokes data={own} ghost={false} />}</g>
        </svg>
      </div>
    );
  }
  if (built && scene !== 'write') {
    const part = built.parts[Number(scene.slice('part'.length))];
    return (
      <div className="radical__path">
        <svg viewBox="0 0 1024 1024" role="img" aria-label={part.label}>
          <RadicalPicture id={part.picture} />
        </svg>
        <Icon name="arrow" />
        <svg viewBox="0 0 1024 1024" role="img" aria-label={built.from ?? glyph}>
          <g transform={FLIP}>
            {full?.strokes.map((d, i) => (
              <path key={i} d={d} className={`player__stroke ${part.strokes.includes(i) ? 'is-lit' : 'is-dim'}`} />
            ))}
          </g>
        </svg>
      </div>
    );
  }
  if (ancient && !built && scene !== 'picture') {
    return (
      <div className="radical__path">
        <svg viewBox="0 0 1024 1024" role="img" aria-label={radical.meaning}>
          <RadicalPicture id={radical.id} turned={ancient.turn} />
        </svg>
        <Icon name="arrow" />
        <svg viewBox="0 0 1024 1024" role="img" aria-label={t('Chữ cổ của {0}', glyph)}>
          <AncientCharacter id={radical.id} />
        </svg>
        {scene === 'write' && (
          <>
            <Icon name="arrow" />
            <svg viewBox="0 0 1024 1024" role="img" aria-label={glyph}>
              <g transform={FLIP}>{own && <WrittenStrokes data={own} ghost={false} />}</g>
            </svg>
          </>
        )}
      </div>
    );
  }
  return (
    <svg className="player__svg" viewBox="-60 -60 1144 1144" role="img" aria-label={scene === 'picture' ? radical.meaning : glyph}>
      {!radical.plain && !built && <RadicalPicture id={radical.id} faded={scene === 'write'} />}
      {scene === 'write' && own && (
        <g transform={FLIP}>
          <WrittenStrokes data={own} ghost={false} />
        </g>
      )}
    </svg>
  );
}

/** Teaches one radical with a picture, before the first word that uses it. */
export function RadicalPlayer({ radical }: { radical: Radical }) {
  const said = saidAs(radical);
  const voice = useVoice('zh', said);
  const { from = '', short = '', twin, more } = BUILT[radical.id] ?? {};
  const scenes = useMemo(() => radicalScenes(radical), [radical]);
  const captionOf = (scene: RadicalScene) => {
    if (scene === 'side') return radical.side!.caption;
    if (scene === 'examples') return radical.caption;
    if (scene === 'join') return BUILT[radical.id].caption;
    if (scene === 'short') return short;
    if (scene === 'twin') return twin!.caption;
    return scene.startsWith('part') ? BUILT[radical.id].parts[Number(scene.slice('part'.length))].caption : '';
  };
  const playback = usePlayback(scenes.length, (at) => {
    if (scenes[at] === 'write') return loadCharData(radical.glyph).then((d) => d.strokes.length * STROKE_MS + 2500, () => 2500);
    return (scenes[at] === 'side' ? HOLD_MS + MORPH_MS : 0) + 3000 + captionOf(scenes[at]).length * 56;
  });
  const { at, run, frozen } = playback;
  const scene = scenes[at];

  // Fetch every character up front, so scenes change without waiting.
  useEffect(() => {
    for (const char of [radical.glyph, ...from, ...(radical.side?.char ?? ''), ...(twin?.pair.map((e) => e.char) ?? []), ...radical.examples.map((e) => e.char)]) loadCharData(char).catch(() => {});
  }, [radical, from, twin]);
  useEffect(() => {
    if (voice && (scene === 'picture' || scene === 'write')) speak(said, 'zh');
  }, [voice, scene, run, said]);

  return (
    <div className={`player radical${frozen ? ' is-paused' : ''}`}>
      <PlayerTrack {...playback} />
      <div className="player__stage" key={`${at}-${run}`}>
        <Stage radical={radical} scene={scene} paused={frozen} />
      </div>
      <div className="player__notes">
        <div className="player__info">
          <p className="player__meaning" lang="vi">
            Bộ {radical.pinyin} (<span className="radical__glyph" lang="zh-Hans">{radical.glyph}</span>) · {radical.meaning}
          </p>
        </div>
        <p className="player__caption" lang="vi" aria-live="polite">
          {captionOf(scene)}
        </p>
      </div>
      <PlayerControls playback={playback} say={said} />
      {more && <MoreAbout char={radical.glyph} more={more} playback={playback} />}
    </div>
  );
}
