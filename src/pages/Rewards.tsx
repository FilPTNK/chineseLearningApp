import { useEffect, useState } from 'react';
import { NavLink, Navigate, useParams } from 'react-router-dom';
import { Icon, type IconName } from '../components/Icon';
import { Bolt, Flame, Pearl, Shield } from '../components/RewardArt';
import { Bar, CollectButton, DailyQuests, RewardBar } from '../components/Rewards';
import { badgesOf, buy, buyProblem, collectBadge, FLAMES, MAX_SHIELDS, MONTH_GOAL, owns, PRICES, questMonths, type Badge, type FlameColor, type ShopItem } from '../lib/rewards';
import { playSfx } from '../lib/sfx';
import { dayKey } from '../lib/streak';
import { useProgress } from '../state/ProgressContext';
import { useGame } from '../state/useGame';
import { League } from './League';

const TABS = [
  { id: '', title: 'Quests', page: Quests },
  { id: 'league', title: 'League', page: League },
  { id: 'badges', title: 'Badges', page: Badges },
  { id: 'streak', title: 'Streak', page: StreakTab },
  { id: 'shop', title: 'Shop', page: Shop },
];

/** Quests, leagues, badges, streak and shop, shared by both languages. */
export default function RewardsPage() {
  const { tab = '' } = useParams();
  const current = TABS.find((t) => t.id === tab);
  if (!current) return <Navigate to="/rewards" replace />;
  return (
    <section className="page rewards">
      <header className="rewards__head">
        <h1>Rewards</h1>
        <RewardBar />
      </header>
      <nav className="level-tabs" aria-label="Rewards sections">
        {TABS.map((t) => (
          <NavLink key={t.id} to={t.id ? `/rewards/${t.id}` : '/rewards'} end className={({ isActive }) => `level-tab${isActive ? ' is-active' : ''}`}>
            {t.title}
          </NavLink>
        ))}
      </nav>
      <current.page />
    </section>
  );
}

function Quests() {
  const { game, now } = useGame();
  const done = questMonths(game).get(dayKey(now).slice(0, 7)) ?? 0;
  const month = now.toLocaleDateString('en', { month: 'long' });
  return (
    <>
      <DailyQuests />
      <article className="card month">
        <Icon name="calendar" />
        <div>
          <h2>{month} challenge</h2>
          <p className="muted small">{done >= MONTH_GOAL ? `Done. You collected ${done} quests this month.` : `Collect ${MONTH_GOAL} daily quests this month.`}</p>
          <div className="quest__bar">
            <Bar value={done} goal={MONTH_GOAL} label={`${month} challenge`} />
            <span className="muted small">
              {Math.min(done, MONTH_GOAL)}/{MONTH_GOAL}
            </span>
          </div>
        </div>
      </article>
      <article className="card how">
        <h2>How to earn</h2>
        <ul>
          <li>
            <Bolt />
            Every round of a lesson, review, deck or writing gives 5 to 20 XP, and 5 more when it is perfect.
          </li>
          <li>
            <Pearl />
            Quests, badges and leagues give pearls to spend in the shop.
          </li>
          <li>
            <Flame />
            One round a day keeps your streak.
          </li>
        </ul>
      </article>
    </>
  );
}

const BADGE_ICONS: Record<Badge['icon'], IconName> = { flame: 'flame', bolt: 'bolt', book: 'book', cards: 'cards', target: 'target', gift: 'gift', sound: 'sound', globe: 'globe', trophy: 'trophy' };

function Badges() {
  const { state, play } = useProgress();
  const { game, streak } = useGame();
  return (
    <ul className="badges">
      {badgesOf(state, game, streak).map((badge) => (
        <li key={badge.id} className="card badge-card">
          <span className={`medal${badge.level ? ' is-earned' : ''}`} aria-hidden="true">
            <Icon name={BADGE_ICONS[badge.icon]} />
          </span>
          <div className="badge-card__body">
            <h2>{badge.title}</h2>
            <p className="muted small">
              Level {badge.level} of {badge.levels}
            </p>
            <p className="small">{badge.level === badge.levels ? 'Every level reached' : badge.ask}</p>
            {badge.level < badge.levels && (
              <div className="quest__bar">
                <Bar value={badge.value} goal={badge.goal} label={badge.title} />
                <span className="muted small">
                  {badge.value.toLocaleString('en')}/{badge.goal.toLocaleString('en')}
                </span>
              </div>
            )}
          </div>
          {badge.ready && <CollectButton pearls={badge.ready.pearls} label={`${badge.title}, level ${badge.ready.level}`} onClick={() => play((s, now) => collectBadge(s, badge.id, now))} />}
        </li>
      ))}
    </ul>
  );
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function StreakTab() {
  const { state } = useProgress();
  const { streak, flame, now } = useGame();
  const [back, setBack] = useState(0);
  const first = new Date(now.getFullYear(), now.getMonth() - back, 1);
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const blanks = (first.getDay() + 6) % 7;
  const title = first.toLocaleDateString('en', { month: 'long', year: 'numeric' });
  const studiedToday = state.activity[dayKey(now)] > 0;
  return (
    <div className="streak-tab">
      <article className="card streak-hero">
        <Flame color={flame} off={streak.current === 0} className="flame--big" />
        <div>
          <p className="streak-hero__count">{streak.current}</p>
          <h2>{streak.current === 1 ? 'day streak' : 'days in a row'}</h2>
          <p className="muted small">{studiedToday ? 'Today is done. See you tomorrow.' : streak.current ? 'Finish a round today to keep it.' : 'Finish a round today to light it.'}</p>
        </div>
        <dl>
          <div>
            <dt>Best streak</dt>
            <dd>{streak.best}</dd>
          </div>
          <div>
            <dt>Shields ready</dt>
            <dd>
              {streak.shields} of {MAX_SHIELDS}
            </dd>
          </div>
        </dl>
      </article>
      <article className="card streak-month">
        <div className="streak-month__head">
          <button type="button" className="btn btn-ghost" aria-label="Previous month" onClick={() => setBack(back + 1)}>
            <Icon name="back" />
          </button>
          <h2 aria-live="polite">{title}</h2>
          <button type="button" className="btn btn-ghost" aria-label="Next month" disabled={back === 0} onClick={() => setBack(back - 1)}>
            <Icon name="arrow" />
          </button>
        </div>
        <ol className="streak-days">
          {WEEKDAYS.map((day) => (
            <li key={day} className="streak-days__name" aria-hidden="true">
              {day}
            </li>
          ))}
          {Array.from({ length: days }, (_, i) => {
            const key = dayKey(new Date(first.getFullYear(), first.getMonth(), i + 1));
            const mark = state.activity[key] > 0 ? 'is-done' : streak.saved.has(key) ? 'is-saved' : '';
            return (
              <li key={key} className={`${mark}${key === dayKey(now) ? ' is-today' : ''}`.trim()} style={i === 0 ? { gridColumnStart: blanks + 1 } : undefined}>
                {i + 1}
                {mark && <span className="visually-hidden">{mark === 'is-done' ? ', studied' : ', saved by a shield'}</span>}
              </li>
            );
          })}
        </ol>
        <p className="streak-key muted small">
          <span className="is-done" aria-hidden="true" /> Studied <span className="is-saved" aria-hidden="true" /> Saved by a shield
        </p>
      </article>
    </div>
  );
}

const FLAME_NAMES: Record<FlameColor, string> = { jade: 'Jade flame', sky: 'Sky flame', plum: 'Plum flame' };

function Shop() {
  const { state, play, updateSettings } = useProgress();
  const { game, streak, flame } = useGame();
  const [, tick] = useState(0);
  const now = new Date();
  const problem = (item: ShopItem) => buyProblem(state, item, now);
  const running = problem('boost') === 'running';
  // Counts the boost down while the page is open.
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => tick((n) => n + 1), 10_000);
    return () => clearInterval(timer);
  }, [running]);
  const { boost } = useGame();
  const minutes = Math.max(1, Math.ceil((boost - now.getTime()) / 60_000));
  const button = (item: ShopItem, name: string) => (
    <BuyButton item={item} name={name} short={problem(item) === 'pearls'} missing={PRICES[item] - game.pearls} onBuy={() => play((s, at) => buy(s, item, at))} />
  );
  return (
    <>
      <h2 className="rewards__title">Power-ups</h2>
      <ul className="shop">
        <li className="card shop__item">
          <Shield />
          <div>
            <h3>Streak shield</h3>
            <p className="muted small">Saves your streak when you miss a day. It works by itself. You can hold {MAX_SHIELDS}.</p>
            <p className="small">
              You have {streak.shields} of {MAX_SHIELDS}
            </p>
          </div>
          {problem('shield') === 'full' ? <span className="prize is-done">Full</span> : button('shield', 'Streak shield')}
        </li>
        <li className="card shop__item">
          <Bolt />
          <div>
            <h3>Double XP</h3>
            <p className="muted small">Every round you finish in the next 15 minutes gives twice the XP.</p>
          </div>
          {running && boost ? <span className="prize is-done">{minutes} min left</span> : button('boost', 'Double XP')}
        </li>
      </ul>
      <h2 className="rewards__title">Flame colors</h2>
      <ul className="shop">
        <li className="card shop__item">
          <Flame />
          <div>
            <h3>Classic flame</h3>
            <p className="muted small">The one you start with.</p>
          </div>
          <UseButton name="Classic flame" used={!flame} onUse={() => updateSettings({ flame: undefined })} />
        </li>
        {FLAMES.map((color) => (
          <li key={color} className="card shop__item">
            <Flame color={color} />
            <div>
              <h3>{FLAME_NAMES[color]}</h3>
              <p className="muted small">Changes the color of your streak flame.</p>
            </div>
            {owns(game, `flame-${color}`) ? (
              <UseButton name={FLAME_NAMES[color]} used={flame === color} onUse={() => updateSettings({ flame: color })} />
            ) : (
              button(`flame-${color}`, FLAME_NAMES[color])
            )}
          </li>
        ))}
      </ul>
      <p className="muted small">Pearls are only earned by learning. They can’t be bought with money.</p>
    </>
  );
}

function BuyButton({ item, name, short, missing, onBuy }: { item: ShopItem; name: string; short: boolean; missing: number; onBuy: () => void }) {
  return (
    <span className="buy">
      <button
        type="button"
        className="btn btn-primary"
        disabled={short}
        aria-label={`Buy ${name} for ${PRICES[item]} pearls`}
        onClick={() => {
          playSfx('correct');
          onBuy();
        }}
      >
        <Pearl />
        {PRICES[item]}
      </button>
      {short && <span className="muted small">{missing} more needed</span>}
    </span>
  );
}

function UseButton({ name, used, onUse }: { name: string; used: boolean; onUse: () => void }) {
  return used ? (
    <span className="prize is-done">
      <Icon name="check" />
      In use
    </span>
  ) : (
    <button type="button" className="btn" aria-label={`Use ${name}`} onClick={onUse}>
      Use
    </button>
  );
}
