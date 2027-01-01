import { useId, type ReactNode } from 'react';
import type { AvatarName, CoverName } from '../lib/profile';

const paint = (token: string) => `var(--${token})`;
const INK = paint('pic-hair');
const WHITE = paint('pic-paper');
const ORANGE = paint('flame');
const GOLD = paint('pic-gold');
const PINK = paint('pic-pink');
const mix = (a: string, percent: number, b: string) => `color-mix(in srgb, ${paint(a)} ${percent}%, ${paint(b)})`;

const Eyes = ({ y = 52, gap = 15, r = 4 }: { y?: number; gap?: number; r?: number }) => (
  <g fill={INK}>
    <circle cx={50 - gap} cy={y} r={r} />
    <circle cx={50 + gap} cy={y} r={r} />
  </g>
);
const Mouth = ({ y = 68 }: { y?: number }) => <path d={`M43 ${y}q3.500 5 7 0q3.500 5 7 0`} fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />;
const Nose = ({ y = 62, color = INK }: { y?: number; color?: string }) => <path d={`M45 ${y}h10q0 5-5 6q-5-1-5-6z`} fill={color} />;
const pair = (d: string, fill: string) => (
  <g fill={fill}>
    <path d={d} />
    <path d={d} transform="matrix(-1 0 0 1 100 0)" />
  </g>
);

const ANIMALS: Record<AvatarName, { back: string; face: ReactNode }> = {
  panda: {
    back: mix('pic-leaf-light', 70, 'pic-paper'),
    face: (
      <>
        {pair('M28 18a13 13 0 1 0 1 26z', INK)}
        <ellipse cx="50" cy="58" rx="34" ry="31" fill={WHITE} />
        {pair('M41 46c-9-4-19 4-17 14 2 7 11 6 15 0 3-5 6-11 2-14z', INK)}
        <g fill={WHITE}><circle cx="34" cy="54" r="3.600" /><circle cx="66" cy="54" r="3.600" /></g>
        <Nose y={64} />
        <Mouth y={72} />
      </>
    ),
  },
  tiger: {
    back: mix('pic-water', 60, 'pic-paper'),
    face: (
      <>
        {pair('M29 19a12 12 0 1 0-4 24z', ORANGE)}
        <ellipse cx="50" cy="57" rx="35" ry="32" fill={ORANGE} />
        {pair('M36 64c-8 0-12 6-10 12 5 7 14 11 24 11V68c-4 0-8-4-14-4z', WHITE)}
        <path d="M50 27v13M40 29l2 9M60 29l-2 9M17 52l10 3M16 62l9 1M83 52l-10 3M84 62l-9 1" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        <Eyes />
        <Nose />
        <Mouth y={70} />
      </>
    ),
  },
  rabbit: {
    back: mix('pic-pink', 75, 'pic-paper'),
    face: (
      <>
        {pair('M38 42C24 30 22 6 32 5s15 20 14 35z', WHITE)}
        {pair('M38 36c-7-8-9-23-5-24s8 13 8 24z', PINK)}
        <ellipse cx="50" cy="63" rx="31" ry="27" fill={WHITE} />
        <Eyes y={59} />
        <g fill={PINK}><circle cx="28" cy="69" r="5" /><circle cx="72" cy="69" r="5" /></g>
        <Nose y={66} color={paint('pic-dress')} />
        <Mouth y={74} />
      </>
    ),
  },
  fox: {
    back: mix('pic-gold', 60, 'pic-paper'),
    face: (
      <>
        {pair('M16 12l26 18-24 24z', ORANGE)}
        {pair('M21 21l13 9-12 12z', INK)}
        <path d="M14 46c6-14 20-20 36-20s30 6 36 20c-4 20-20 38-36 42C34 84 18 66 14 46z" fill={ORANGE} />
        {pair('M14 46c12 2 22 8 27 17 3 6 6 11 9 25C34 84 18 66 14 46z', WHITE)}
        <Eyes y={53} gap={17} />
        <Nose y={76} />
      </>
    ),
  },
  cat: {
    back: mix('pic-dress', 45, 'pic-paper'),
    face: (
      <>
        {pair('M19 14l23 16-23 20z', paint('pic-stone'))}
        {pair('M24 23l11 8-11 10z', PINK)}
        <ellipse cx="50" cy="58" rx="34" ry="30" fill={paint('pic-stone')} />
        <ellipse cx="50" cy="72" rx="15" ry="12" fill={WHITE} />
        <path d="M50 29v10M42 31l1 7M58 31l-1 7" stroke={INK} strokeWidth="3.600" strokeLinecap="round" />
        <Eyes y={54} r={4.6} />
        <Nose y={63} color={paint('pic-dress')} />
        <Mouth y={71} />
        <path d="M12 62l14 3M12 72l14-1M88 62l-14 3M88 72l-14-1" stroke={WHITE} strokeWidth="2.400" strokeLinecap="round" />
      </>
    ),
  },
  monkey: {
    back: mix('pic-leaf', 50, 'pic-paper'),
    face: (
      <>
        {pair('M20 44a12 12 0 1 0 2 24z', paint('pic-wood'))}
        {pair('M18 50a6 6 0 1 0 2 12z', paint('pic-skin'))}
        <ellipse cx="50" cy="54" rx="33" ry="33" fill={paint('pic-wood')} />
        <path d="M50 44c-5-9-23-8-23 7 0 6 3 9 4 12 1 12 9 21 19 21s18-9 19-21c1-3 4-6 4-12 0-15-18-16-23-7z" fill={paint('pic-skin')} />
        <Eyes y={53} gap={12} />
        <path d="M47 63h1M52 63h1" stroke={INK} strokeWidth="2.600" strokeLinecap="round" />
        <path d="M39 70q11 10 22 0" fill="none" stroke={INK} strokeWidth="2.800" strokeLinecap="round" />
      </>
    ),
  },
  crane: {
    back: mix('pic-night', 75, 'pic-water'),
    face: (
      <>
        <path d="M36 100c2-20 0-30-3-40h34c-3 10-5 20-3 40z" fill={INK} />
        <ellipse cx="50" cy="48" rx="25" ry="24" fill={WHITE} />
        <path d="M32 31c5-12 31-12 36 0-10 5-26 5-36 0z" fill={paint('mark')} />
        <Eyes y={46} gap={13} />
        <path d="M43 53h14l-7 25z" fill={GOLD} />
      </>
    ),
  },
  dragon: {
    back: mix('pic-dress', 70, 'pic-gold'),
    face: (
      <>
        {pair('M37 32C30 26 28 18 30 8c3 5 6 4 7 9 3-1 5 2 6 12z', GOLD)}
        {pair('M20 44C10 42 8 50 12 60l14 2z', paint('pic-leaf-light'))}
        <path d="M50 26c20 0 31 10 31 25 0 8-5 12-7 18-3 11-12 18-24 18s-21-7-24-18c-2-6-7-10-7-18 0-15 11-25 31-25z" fill={paint('pic-leaf')} />
        <ellipse cx="50" cy="72" rx="20" ry="13" fill={paint('pic-leaf-light')} />
        <g fill={WHITE}><circle cx="35" cy="49" r="8" /><circle cx="65" cy="49" r="8" /></g>
        <Eyes y={50} />
        <path d="M43 68h1M56 68h1" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        <path d="M40 77q10 6 20 0" fill="none" stroke={INK} strokeWidth="2.600" strokeLinecap="round" />
        <path d="M30 72C18 72 14 80 8 78M70 72c12 0 16 8 22 6" fill="none" stroke={GOLD} strokeWidth="3" strokeLinecap="round" />
      </>
    ),
  },
};

/** A round face to stand for the learner. Our own drawings. */
export function AnimalFace({ name }: { name: AvatarName }) {
  const { back, face } = ANIMALS[name];
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <rect width="100" height="100" fill={back} />
      {face}
    </svg>
  );
}

const many = (n: number, draw: (i: number) => ReactNode) => Array.from({ length: n }, (_, i) => draw(i));

/** Each scene is 1200 × 360, with nothing that matters near the edges: phones only see the middle. */
const SCENES: Record<CoverName, { sky: [string, string]; scene: ReactNode }> = {
  hills: {
    sky: [mix('pic-water', 55, 'pic-paper'), mix('pic-gold', 35, 'pic-paper')],
    scene: (
      <>
        <circle cx="820" cy="110" r="46" fill={paint('pic-gold')} />
        <path d="M0 220C140 130 240 190 360 150s220-60 340 20 200-50 320-30 130 50 180 40v180H0z" fill={mix('pic-leaf-light', 45, 'pic-water')} />
        <path d="M0 290c160-90 300-20 450-60s230-70 380 0 250-20 370-50v180H0z" fill={paint('pic-leaf-light')} />
        <path d="M-10 300c170-90 300-18 460-62s230-68 380 2 250-22 380-52" fill="none" stroke={paint('stone-edge')} strokeWidth="26" />
        <path d="M-10 296c170-90 300-18 460-62s230-68 380 2 250-22 380-52" fill="none" stroke={paint('stone')} strokeWidth="17" />
        <path d="M-10 285c170-90 300-18 460-62s230-68 380 2 250-22 380-52" fill="none" stroke={paint('stone')} strokeWidth="9" strokeDasharray="11 9" />
        {[[170, 192], [448, 176], [800, 172], [1060, 160]].map(([x, y]) => (
          <g key={x} transform={`translate(${x} ${y})`}>
            <path d="M-26 74V12h52v62z" fill={paint('stone')} />
            <path d="M-32 14V-4h11v8h10v-8h11v8H11v-8h10v8h11v10z" fill={paint('stone-edge')} />
            <path d="M-8 52V38a8 8 0 0 1 16 0v14z" fill={paint('lamp-off')} />
          </g>
        ))}
        <path d="M0 330c200-50 380 20 600-10s400 30 600-20v60H0z" fill={paint('pic-leaf')} />
      </>
    ),
  },
  concert: {
    sky: [paint('pic-night'), mix('pic-night', 55, 'pic-dress')],
    scene: (
      <>
        {[[300, -18, 'pic-pink'], [470, -7, 'pic-water'], [730, 7, 'pic-gold'], [900, 18, 'pic-pink']].map(([x, turn, color]) => (
          <path key={x} d={`M${x} -10l-70 300h140z`} transform={`rotate(${-Number(turn)} ${x} 0)`} fill={paint(String(color))} opacity=".28" />
        ))}
        <path d="M380 250h440l50 50H330z" fill={mix('pic-dress', 60, 'pic-night')} />
        <rect x="450" y="90" width="300" height="130" rx="14" fill={mix('pic-water', 55, 'pic-night')} />
        <path d="M600 122l10 21 23 3-17 16 5 23-21-12-21 12 5-23-17-16 23-3z" fill={GOLD} />
        {many(31, (i) => {
          const x = 10 + i * 39.5;
          const y = 292 + ((i * 37) % 30);
          return (
            <g key={i}>
              <path d={`M${x} ${y}v70`} stroke={INK} strokeWidth="6" />
              <circle cx={x} cy={y - 8} r="11" fill={paint(['pic-pink', 'pic-water', 'pic-gold'][i % 3])} />
            </g>
          );
        })}
      </>
    ),
  },
  bamboo: {
    sky: [mix('pic-leaf-light', 45, 'pic-paper'), mix('pic-leaf-light', 20, 'pic-paper')],
    scene: (
      <>
        {many(17, (i) => {
          const x = 24 + i * 72 + ((i * 29) % 22);
          const front = i % 3 === 0;
          const color = front ? paint('pic-leaf') : mix('pic-leaf-light', 70, 'pic-paper');
          const width = front ? 22 : 13;
          return (
            <g key={i}>
              <path d={`M${x} -5v370`} stroke={color} strokeWidth={width} strokeDasharray={front ? '78 5' : '58 4'} strokeDashoffset={i * 17} />
              <g fill={color} transform={`translate(${x} ${50 + ((i * 53) % 170)})`}>
                <path d="M4 0c26-22 46-20 64-8-22 12-42 14-64 8z" />
                <path d="M4 2c22-4 40 8 48 26C32 26 14 18 4 2z" />
                {front && <path d="M-4 20c-26-20-46-16-62-4 22 12 42 12 62 4z" />}
              </g>
            </g>
          );
        })}
      </>
    ),
  },
  river: {
    sky: [mix('pic-pink', 70, 'pic-paper'), mix('pic-gold', 55, 'pic-paper')],
    scene: (
      <>
        <circle cx="600" cy="190" r="66" fill={mix('flame', 55, 'pic-gold')} />
        <path d="M0 230l150-120 110 70 130-110 170 160z M640 230l150-130 120 70 140-120 150 130v50z" fill={mix('pic-cloth', 55, 'pic-pink')} />
        <path d="M0 240l90-50 120 40 140-60 130 70z M700 240l140-60 130 50 120-50 110 60z" fill={paint('pic-cloth')} />
        <path d="M0 236h1200v130H0z" fill={paint('pic-water')} />
        <path d="M540 254h120M560 274h80M510 296h180M575 318h50M120 270h90M260 300h130M820 268h110M960 306h120M700 334h90M80 330h100" stroke={mix('pic-gold', 60, 'pic-paper')} strokeWidth="6" strokeLinecap="round" />
        <path d="M390 282h110l-18 24h-74z" fill={INK} />
        <path d="M440 278v-64c28 12 40 36 42 64z" fill={WHITE} />
      </>
    ),
  },
  lanterns: {
    sky: [paint('pic-night'), mix('pic-night', 75, 'pic-water')],
    scene: (
      <>
        {many(26, (i) => <circle key={i} cx={(i * 197) % 1200} cy={(i * 71) % 230} r={1.6 + (i % 3)} fill={WHITE} opacity=".7" />)}
        {[[110, 130, 1], [270, 70, 0.7], [400, 170, 1.15], [560, 80, 0.8], [690, 185, 1], [830, 95, 1.1], [980, 165, 0.75], [1100, 90, 1]].map(([x, y, size]) => (
          <g key={x} transform={`translate(${x} ${y}) scale(${size})`}>
            <circle r="64" fill={ORANGE} opacity=".16" />
            <path d="M-15-44h30v9h-30zM-15 35h30v9h-30z" fill={GOLD} />
            <ellipse rx="40" ry="36" fill={mix('mark', 60, 'flame')} />
            <path d="M0-36v72M-20-32c-10 20-10 44 0 64M20-32c10 20 10 44 0 64" fill="none" stroke={GOLD} strokeWidth="3" />
            <path d="M0 44v30" stroke={GOLD} strokeWidth="5" strokeLinecap="round" />
          </g>
        ))}
        <path d="M0 310c200-40 360 10 600-10s420 30 600-10v80H0z" fill={mix('pic-night', 70, 'pic-hair')} />
      </>
    ),
  },
  blossom: {
    sky: [mix('pic-water', 40, 'pic-paper'), mix('pic-pink', 35, 'pic-paper')],
    scene: (
      <>
        <path d="M-10 90C180 70 260 150 420 130s200-60 330-30 260 90 460 10" fill="none" stroke={paint('pic-wood')} strokeWidth="16" strokeLinecap="round" />
        <path d="M250 122c60 40 80 90 150 110M560 92c20-40 60-60 90-62M800 118c50 50 110 60 150 120M980 150c40-30 50-70 100-90" fill="none" stroke={paint('pic-wood')} strokeWidth="8" strokeLinecap="round" />
        {[[90, 78, 1], [190, 100, 0.8], [300, 150, 1.1], [345, 200, 0.8], [402, 234, 1], [430, 120, 0.9], [560, 84, 1.1], [640, 34, 1], [740, 98, 1.2], [860, 168, 1], [950, 240, 1.1], [1000, 136, 0.9], [1075, 66, 1.1], [1150, 130, 1]].map(([x, y, size], i) => (
          <g key={x} transform={`translate(${x} ${y}) scale(${size}) rotate(${i * 31})`}>
            {many(5, (n) => <ellipse key={n} cy="-17" rx="12" ry="16" transform={`rotate(${n * 72})`} fill={i % 3 ? PINK : paint('pic-dress')} />)}
            <circle r="7" fill={GOLD} />
          </g>
        ))}
        {many(16, (i) => <ellipse key={i} cx={(i * 211 + 60) % 1200} cy={190 + ((i * 47) % 150)} rx="8" ry="5" transform={`rotate(${i * 40} ${(i * 211 + 60) % 1200} ${190 + ((i * 47) % 150)})`} fill={PINK} />)}
      </>
    ),
  },
};

export function CoverScene({ name }: { name: CoverName }) {
  const id = useId();
  const { sky, scene } = SCENES[name];
  return (
    <svg viewBox="0 0 1200 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor={sky[0]} />
          <stop offset="1" stopColor={sky[1]} />
        </linearGradient>
      </defs>
      <rect width="1200" height="360" fill={`url(#${id})`} />
      {scene}
    </svg>
  );
}
