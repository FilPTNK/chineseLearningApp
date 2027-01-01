import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../lib/i18n';
import type { HangulItem } from '../lib/hangul';
import { playSfx } from '../lib/sfx';
import { dayKey } from '../lib/streak';
import { toCollect, type RoundKind } from '../lib/rewards';
import { cheer, percent } from '../lib/cheer';
import { lessMotion } from '../lib/playback';
import { REVEAL_AT, rollSteps } from '../lib/reveal';
import { useProgress } from '../state/ProgressContext';
import { useGame } from '../state/useGame';
import { Icon } from './Icon';

interface Props {
  title: string;
  /** What kind of round this was, for its XP. */
  kind: RoundKind;
  /** Flashcards: the ready-made set that was studied. */
  set?: string;
  /** Why this round earns nothing, shown in place of the numbers. */
  unpaid?: string;
  /** Right on the first try, shown only as the ring. Leave out where nothing was graded. */
  score?: { correct: number; total: number };
  /** Shown in place of the score ring, such as a lesson's tower. */
  art?: ReactNode;
  /** One or two sentences under the title. */
  children?: ReactNode;
  /** The words of this round. */
  words?: HangulItem[];
  lang?: string;
  /** The buttons. */
  actions: ReactNode;
}

const PIECES = 30;
const SOUNDS = ['stat1', 'stat2', 'stat3'] as const;

/** How many of the three results are on screen: one after another, each with its sound. All at once under reduced motion. */
function useReveal(still: boolean): number {
  const [shown, setShown] = useState(() => (still || lessMotion() ? SOUNDS.length : 0));
  useEffect(() => {
    if (still || lessMotion()) return;
    const timers = REVEAL_AT.map((at, i) =>
      setTimeout(() => {
        setShown(i + 1);
        playSfx(SOUNDS[i]);
      }, at),
    );
    return () => timers.forEach(clearTimeout);
  }, [still]);
  return shown;
}

/** The end of a lesson or a review, in both languages: what was done, today's progress and the words of the round. */
export function FinishScreen({ title, kind, set, unpaid, score, art, children, words = [], lang, actions }: Props) {
  const { state, finishRound } = useProgress();
  const { game, streak } = useGame();
  const now = new Date();
  const today = state.activity[dayKey(now)] ?? 0;
  const goal = state.settings.dailyGoal;
  const pct = score ? percent(score) : null;

  const played = useRef(false);
  useEffect(() => {
    if (played.current) return;
    played.current = true;
    if (!unpaid) finishRound({ kind, set, language: lang === 'ko' ? 'ko' : 'zh', items: score?.total ?? words.length, correct: score?.correct ?? null });
    window.scrollTo(0, 0);
    playSfx('done');
    // Once, when the round ends.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const xp = game.rounds[game.rounds.length - 1]?.xp ?? 0;
  const waiting = toCollect(state, now);
  const shown = useReveal(Boolean(unpaid));

  return (
    <section className="page finish">
      <div className="finish__art">
        {(pct === null || pct >= 50) && <Confetti />}
        {art ?? (pct === null ? <CheckBadge /> : <ScoreRing pct={pct} />)}
      </div>
      <p className="finish__cheer">{cheer(pct)}</p>
      <h1>{title}</h1>
      {children && <p className="muted finish__text">{children}</p>}

      {unpaid ? (
        <p className="finish__unpaid">{unpaid}</p>
      ) : (
        <dl className="finish__stats">
          <Stat icon="bolt" label={t('XP earned')} value={shown > 0 ? <RollingXp key={xp} xp={xp} /> : `+${xp}`} hidden={shown < 1} />
          <Stat icon="flame" label={t('Day streak')} value={streak.current} hidden={shown < 2} />
          <Stat icon="check" label={today >= goal ? t('Daily goal reached') : t('Daily goal')} value={`${today}/${goal}`} hidden={shown < 3} />
        </dl>
      )}

      {waiting > 0 && (
        <Link to="/rewards" className="finish__rewards">
          <Icon name="gift" />
          {waiting === 1 ? t('1 reward to collect') : t('{0} rewards to collect', waiting)}
          <Icon name="arrow" />
        </Link>
      )}

      <div className="button-row finish__actions">{actions}</div>

      {words.length > 0 && <WordList words={words} lang={lang} />}
    </section>
  );
}

/** XP flashes through random numbers and stops on the real one. Screen readers only get the real one. */
function RollingXp({ xp }: { xp: number }) {
  const [steps] = useState(() => (lessMotion() || xp <= 0 ? [] : rollSteps(xp)));
  // Rolling from the very first frame, so the real number never shows early.
  const [value, setValue] = useState<number | null>(steps[0]?.value ?? null);
  useEffect(() => {
    const timers = steps.map((step, i) =>
      setTimeout(() => {
        const last = i === steps.length - 1;
        setValue(last ? null : step.value);
        if (i > 0 && !last) playSfx('tick');
      }, step.at),
    );
    return () => timers.forEach(clearTimeout);
  }, [steps]);
  if (value === null) return <>+{xp}</>;
  return (
    <>
      <span aria-hidden="true">+{value}</span>
      <span className="visually-hidden">+{xp}</span>
    </>
  );
}

function Stat({ icon, label, value, hidden }: { icon: 'bolt' | 'flame' | 'check'; label: string; value: ReactNode; hidden: boolean }) {
  return (
    <div className={`finish__stat finish__stat--${icon}${hidden ? ' is-waiting' : ''}`}>
      <dt>
        <Icon name={icon} />
        {label}
      </dt>
      <dd>{value}</dd>
    </div>
  );
}

function WordList({ words, lang }: { words: HangulItem[]; lang?: string }) {
  return (
    <section className="finish__words">
      <h2>
        <Icon name="check" />
        {t('Words you practiced')}
      </h2>
      <ul>
        {words.map((word) => (
          <li key={word.id}>
            <b lang={lang}>{word.text}</b>
            <span>
              {word.roman && <span className="finish__roman">{word.roman}</span>}
              {word.meaning && <span className="muted">{word.meaning}</span>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ScoreRing({ pct }: { pct: number }) {
  return (
    <div className="score-ring" role="img" aria-label={t('Score: {0}%', pct)}>
      <svg viewBox="0 0 120 120">
        <circle className="score-ring__track" cx="60" cy="60" r="52" />
        <circle className="score-ring__fill" cx="60" cy="60" r="52" pathLength="100" style={{ '--p': pct } as CSSProperties} />
      </svg>
      <b>{pct}%</b>
    </div>
  );
}

function CheckBadge() {
  return (
    <div className="score-ring score-ring--check" aria-hidden="true">
      <Icon name="check" />
    </div>
  );
}

/** Paper bits thrown once from behind the picture. Hidden for people who asked for less motion. */
function Confetti() {
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: PIECES }, (_, i) => {
        // Spread evenly around the circle, near and far in turn, so it never looks random and lopsided.
        const angle = (i / PIECES) * Math.PI * 2;
        const reach = 7 + ((i * 5) % 9);
        const style = { '--x': `${(Math.cos(angle) * reach * 1.5).toFixed(1)}rem`, '--y': `${(Math.sin(angle) * reach * 0.7 - 2).toFixed(1)}rem`, '--turn': `${(i % 2 ? 1 : -1) * (200 + i * 23)}deg`, '--wait': `${(i % 6) * 0.03}s` };
        return <i key={i} className={`confetti__bit confetti__bit--${i % 5}`} style={style as CSSProperties} />;
      })}
    </div>
  );
}
