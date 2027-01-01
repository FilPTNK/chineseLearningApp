import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, Navigate, useParams } from 'react-router-dom';
import { locale, t } from '../lib/i18n';
import { BadgeMedal } from '../components/BadgeMedal';
import { Icon, type IconName } from '../components/Icon';
import { Bolt, Flame, MonthArt, Coin, Shield } from '../components/RewardArt';
import { Bar, CollectButton, DailyQuests, RewardBar } from '../components/Rewards';
import { StreakMonth } from '../components/StreakMonth';
import { badgesOf, buy, buyProblem, collectBadge, FLAMES, MAX_SHIELDS, MONTH_GOAL, owns, PRICES, questMonths, type FlameColor, type ShopItem } from '../lib/rewards';
import { playSfx } from '../lib/sfx';
import { dayKey } from '../lib/streak';
import { useProgress } from '../state/ProgressContext';
import { useGame } from '../state/useGame';
import { League } from './League';

const TABS: { id: string; title: string; icon: IconName; page: () => ReactNode }[] = [
  { id: '', title: t('Quests'), icon: 'target', page: Quests },
  { id: 'league', title: t('League'), icon: 'trophy', page: League },
  { id: 'badges', title: t('Badges'), icon: 'medal', page: Badges },
  { id: 'streak', title: t('Streak'), icon: 'flame', page: StreakTab },
  { id: 'shop', title: t('Shop'), icon: 'bag', page: Shop },
];

/** Quests, leagues, badges, streak and shop, shared by both languages. */
export default function RewardsPage() {
  const { tab = '' } = useParams();
  const current = TABS.find((t) => t.id === tab);
  if (!current) return <Navigate to="/rewards" replace />;
  return (
    <section className="page rewards">
      <header className="rewards__head">
        <h1>{t('Rewards')}</h1>
        <RewardBar />
      </header>
      <nav className="level-tabs" aria-label={t('Rewards sections')}>
        {TABS.map((t) => (
          <NavLink key={t.id} to={t.id ? `/rewards/${t.id}` : '/rewards'} end className={({ isActive }) => `level-tab${isActive ? ' is-active' : ''}`}>
            <Icon name={t.icon} />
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
  const month = now.toLocaleDateString(locale('en'), { month: 'long' });
  return (
    <>
      <DailyQuests />
      <article className="card month">
        <MonthArt />
        <div>
          <h2>{t('{0} challenge', month)}</h2>
          <p className="muted small">{done >= MONTH_GOAL ? t('Done. You collected {0} quests this month.', done) : t('Collect {0} daily quests this month.', MONTH_GOAL)}</p>
          <div className="quest__bar">
            <Bar value={done} goal={MONTH_GOAL} label={t('{0} challenge', month)} />
            <span className="muted small">
              {Math.min(done, MONTH_GOAL)}/{MONTH_GOAL}
            </span>
          </div>
        </div>
      </article>
      <article className="card how">
        <h2>{t('How to earn')}</h2>
        <ul>
          <li>
            <Bolt />
            <p>{t('Every round of a lesson, review or writing gives 5 to 20 XP, and 5 more when it is perfect. Ready-made flashcard sets pay once a day; your own decks don’t.')}</p>
          </li>
          <li>
            <Coin />
            <p>{t('Quests, badges and leagues give coins to spend in the shop.')}</p>
          </li>
          <li>
            <Flame />
            <p>{t('One round a day keeps your streak.')}</p>
          </li>
        </ul>
      </article>
    </>
  );
}

function Badges() {
  const { state, play } = useProgress();
  const { game, streak } = useGame();
  return (
    <ul className="badges">
      {badgesOf(state, game, streak).map((badge) => (
        <li key={badge.id} className="card badge-card">
          <BadgeMedal badge={badge} />
          <div className="badge-card__body">
            <h2>{badge.title}</h2>
            <p className="muted small">
              {t('Level {0} of {1}', badge.level, badge.levels)}
            </p>
            <p className="small">{badge.level === badge.levels ? t('Every level reached') : badge.ask}</p>
            {badge.level < badge.levels && (
              <div className="quest__bar">
                <Bar value={badge.value} goal={badge.goal} label={badge.title} />
                <span className="muted small">
                  {badge.value.toLocaleString(locale('en'))}/{badge.goal.toLocaleString(locale('en'))}
                </span>
              </div>
            )}
          </div>
          {badge.ready && <CollectButton coins={badge.ready.coins} label={t('{0}, level {1}', badge.title, badge.ready.level)} onClick={() => play((s, now) => collectBadge(s, badge.id, now))} />}
        </li>
      ))}
    </ul>
  );
}

function StreakTab() {
  const { state } = useProgress();
  const { streak, flame, now } = useGame();
  const studiedToday = state.activity[dayKey(now)] > 0;
  return (
    <div className="streak-tab">
      <article className={`card streak-hero${streak.current ? ' is-lit' : ''}`}>
        <Flame color={flame} off={streak.current === 0} className="flame--big" />
        <div>
          <p className="streak-hero__count">{streak.current}</p>
          <h2>{streak.current === 1 ? t('day streak') : t('days in a row')}</h2>
          <p className="muted small">{studiedToday ? t('Today is done. See you tomorrow.') : streak.current ? t('Finish a round today to keep it.') : t('Finish a round today to light it.')}</p>
        </div>
        <dl>
          <div>
            <dt>{t('Best streak')}</dt>
            <dd>{streak.best}</dd>
          </div>
          <div>
            <dt>{t('Shields ready')}</dt>
            <dd>
              {t('{0} of {1}', streak.shields, MAX_SHIELDS)}
            </dd>
          </div>
        </dl>
      </article>
      <StreakMonth />
    </div>
  );
}

const FLAME_NAMES: Record<FlameColor, string> = { jade: t('Jade flame'), sky: t('Sky flame'), plum: t('Plum flame') };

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
    <BuyButton item={item} name={name} short={problem(item) === 'coins'} missing={PRICES[item] - game.coins} onBuy={() => play((s, at) => buy(s, item, at))} />
  );
  return (
    <>
      <h2 className="rewards__title">{t('Power-ups')}</h2>
      <ul className="shop">
        <li className="card shop__item">
          <span className="shop__art shop__art--shield"><Shield /></span>
          <div>
            <h3>{t('Streak shield')}</h3>
            <p className="muted small">{t('Saves your streak when you miss a day. It works by itself. You can hold {0}.', MAX_SHIELDS)}</p>
            <p className="small">
              {t('You have {0} of {1}', streak.shields, MAX_SHIELDS)}
            </p>
          </div>
          {problem('shield') === 'full' ? <span className="prize is-done">{t('Full')}</span> : button('shield', t('Streak shield'))}
        </li>
        <li className="card shop__item">
          <span className="shop__art shop__art--bolt"><Bolt /></span>
          <div>
            <h3>{t('Double XP')}</h3>
            <p className="muted small">{t('Every round you finish in the next 15 minutes gives twice the XP.')}</p>
          </div>
          {running && boost ? <span className="prize is-done">{t('{0} min left', minutes)}</span> : button('boost', t('Double XP'))}
        </li>
      </ul>
      <h2 className="rewards__title">{t('Flame colors')}</h2>
      <ul className="shop shop--flames">
        <li className="card shop__item">
          <span className="shop__art shop__art--flame"><Flame /></span>
          <div>
            <h3>{t('Classic flame')}</h3>
            <p className="muted small">{t('The one you start with.')}</p>
          </div>
          <UseButton name="Classic flame" used={!flame} onUse={() => updateSettings({ flame: undefined })} />
        </li>
        {FLAMES.map((color) => (
          <li key={color} className="card shop__item">
            <span className={`shop__art shop__art--flame flame--${color}`}>
              <Flame color={color} />
            </span>
            <div>
              <h3>{FLAME_NAMES[color]}</h3>
              <p className="muted small">{t('Changes the color of your streak flame.')}</p>
            </div>
            {owns(game, `flame-${color}`) ? (
              <UseButton name={FLAME_NAMES[color]} used={flame === color} onUse={() => updateSettings({ flame: color })} />
            ) : (
              button(`flame-${color}`, FLAME_NAMES[color])
            )}
          </li>
        ))}
      </ul>
      <p className="muted small">{t('Coins are only earned by learning. They can’t be bought with money.')}</p>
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
        aria-label={t('Buy {0} for {1} coins', name, PRICES[item])}
        onClick={() => {
          playSfx('correct');
          onBuy();
        }}
      >
        <Coin />
        {PRICES[item]}
      </button>
      {short && <span className="muted small">{t('{0} more needed', missing)}</span>}
    </span>
  );
}

function UseButton({ name, used, onUse }: { name: string; used: boolean; onUse: () => void }) {
  return used ? (
    <span className="prize is-done">
      <Icon name="check" />
      {t('In use')}
    </span>
  ) : (
    <button type="button" className="btn" aria-label={t('Use {0}', name)} onClick={onUse}>
      {t('Use')}
    </button>
  );
}
