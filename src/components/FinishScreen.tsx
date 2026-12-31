import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { HangulItem } from '../lib/hangul';
import { playSfx } from '../lib/sfx';
import { dayKey } from '../lib/streak';
import { toCollect, type RoundKind } from '../lib/rewards';
import { cheer, percent } from '../lib/cheer';
import { useProgress } from '../state/ProgressContext';
import { useGame } from '../state/useGame';
import { Icon } from './Icon';

interface Props {
  title: string;
  /** What kind of round this was, for its XP. */
  kind: RoundKind;
  /** Right on the first try, shown only as the ring. Leave out where nothing was graded. */
  score?: { correct: number; total: number };
  /** Shown in place of the score ring, such as a lesson's tower. */
  art?: ReactNode;
  /** One or two sentences under the title. */
  children?: ReactNode;
  /** The words of this round. Those that went wrong are listed first, on their own. */
  words?: HangulItem[];
  missed?: ReadonlySet<string>;
  lang?: string;
  /** The buttons. */
  actions: ReactNode;
}

const PIECES = 30;

/** The end of a lesson or a review, in both languages: what was done, today's progress and the words of the round. */
export function FinishScreen({ title, kind, score, art, children, words = [], missed, lang, actions }: Props) {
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
    finishRound({ kind, language: lang === 'ko' ? 'ko' : 'zh', items: score?.total ?? words.length, correct: score?.correct ?? null });
    window.scrollTo(0, 0);
    playSfx('done');
    // Once, when the round ends.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const xp = game.rounds[game.rounds.length - 1]?.xp ?? 0;
  const waiting = toCollect(state, now);

  const wrong = words.filter((w) => missed?.has(w.id));
  const right = words.filter((w) => !missed?.has(w.id));

  return (
    <section className="page finish">
      <div className="finish__art">
        {(pct === null || pct >= 50) && <Confetti />}
        {art ?? (pct === null ? <CheckBadge /> : <ScoreRing pct={pct} />)}
      </div>
      <p className="finish__cheer">{cheer(pct)}</p>
      <h1>{title}</h1>
      {children && <p className="muted finish__text">{children}</p>}

      <dl className="finish__stats">
        <Stat icon="bolt" label="XP earned" value={`+${xp}`} />
        <Stat icon="flame" label="Day streak" value={streak.current} />
        <Stat icon="check" label={today >= goal ? 'Daily goal reached' : 'Daily goal'} value={`${today}/${goal}`} />
      </dl>

      {waiting > 0 && (
        <Link to="/rewards" className="finish__rewards">
          <Icon name="gift" />
          {waiting === 1 ? '1 reward to collect' : `${waiting} rewards to collect`}
          <Icon name="arrow" />
        </Link>
      )}

      <div className="button-row finish__actions">{actions}</div>

      {wrong.length > 0 && <WordList title="These will come back soon" words={wrong} lang={lang} missed />}
      {right.length > 0 && <WordList title="Words you practiced" words={right} lang={lang} />}
    </section>
  );
}

function Stat({ icon, label, value }: { icon: 'bolt' | 'flame' | 'check'; label: string; value: ReactNode }) {
  return (
    <div className={`finish__stat finish__stat--${icon}`}>
      <dt>
        <Icon name={icon} />
        {label}
      </dt>
      <dd>{value}</dd>
    </div>
  );
}

function WordList({ title, words, lang, missed }: { title: string; words: HangulItem[]; lang?: string; missed?: boolean }) {
  return (
    <section className={`finish__words${missed ? ' missed' : ''}`}>
      <h2>
        <Icon name={missed ? 'replay' : 'check'} />
        {title}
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
    <div className="score-ring" role="img" aria-label={`Score: ${pct}%`}>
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
