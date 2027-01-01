import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { locale, t } from '../lib/i18n';
import { flyCoins, setPurse, shownBalance, useBursts } from '../lib/coinFlight';
import { ALL_QUESTS, collectQuest, questsOf, type Quest } from '../lib/rewards';
import { playSfx } from '../lib/sfx';
import { useProgress } from '../state/ProgressContext';
import { useGame } from '../state/useGame';
import { CoinFlight } from './CoinFlight';
import { Icon, type IconName } from './Icon';
import { Bolt, Chest, Flame, Coin } from './RewardArt';

/** Streak, coins and XP at the top of the home, lesson and reward pages. Each opens its own page. */
export function RewardBar() {
  const { game, streak, flame, now } = useGame();
  const bursts = useBursts();
  const purse = useRef<HTMLAnchorElement>(null);
  // Not a ref callback: Link calls those again on every render, as if the balance had left the page.
  useEffect(() => {
    setPurse(purse.current);
    return () => setPurse(null);
  }, []);
  const shown = shownBalance(game.coins, bursts);
  const today = game.rounds.some((r) => new Date(r.at).toDateString() === now.toDateString());
  const n = (value: number) => value.toLocaleString(locale('en'));
  return (
    <nav className="reward-bar" aria-label={t('Rewards')}>
      <Link to="/rewards/streak" className="is-flame" aria-label={t('{0}-day streak', streak.current)} title={t('Streak')}>
        <Flame color={flame} off={streak.current === 0 && !today} />
        {n(streak.current)}
      </Link>
      <Link ref={purse} to="/rewards/shop" className="is-coin" aria-label={t('{0} coins', n(game.coins))} title={t('Coins')}>
        <Coin />
        {n(shown)}
      </Link>
      <Link to="/rewards/league" className="is-bolt" aria-label={`${n(game.xp)} XP`} title="XP">
        <Bolt />
        {n(game.xp)}
      </Link>
      <CoinFlight bursts={bursts} shown={shown} />
    </nav>
  );
}

export function CollectButton({ coins, label, chest, onClick }: { coins: number; label: string; chest?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      className="btn btn-primary collect"
      aria-label={t('Collect {0} coins: {1}', coins, label)}
      onClick={(event) => {
        if (!flyCoins(event.currentTarget, coins, chest)) playSfx('collect');
        onClick();
      }}
    >
      {t('Collect')}
      <span className="collect__coins">
        <Coin />
        {coins}
      </span>
    </button>
  );
}

export function CoinPrize({ coins, done }: { coins: number; done?: boolean }) {
  return done ? (
    <span className="prize is-done">
      <Icon name="check" />
      <span className="prize__word">{t('Collected')}</span>
    </span>
  ) : (
    <span className="prize">
      <Coin />
      <span className="visually-hidden">Reward: </span>
      {coins}
      <span className="visually-hidden">{' '}{t('coins')}</span>
    </span>
  );
}

export function Bar({ value, goal, label }: { value: number; goal: number; label: string }) {
  return (
    <span className="progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(value, goal)}>
      <span className="progress__bar" style={{ width: `${Math.min(100, (value / goal) * 100)}%` }} />
    </span>
  );
}

/** What a quest asks for, by the start of its id. */
const QUEST_ICONS: Record<string, IconName> = { xp: 'bolt', rounds: 'book', sharp: 'target' };

function QuestRow({ quest }: { quest: Quest }) {
  const { play } = useProgress();
  const kind = quest.id.replace(/\d+$/, '');
  return (
    <li className={`quest is-${quest.state}`}>
      <span className={`quest__icon quest__icon--${kind}`} aria-hidden="true">
        <Icon name={QUEST_ICONS[kind]} />
      </span>
      <div className="quest__body">
        <div className="quest__top">
          <h3>{quest.title}</h3>
          <span className="muted small">
            {quest.value}/{quest.goal}
          </span>
        </div>
        <Bar value={quest.value} goal={quest.goal} label={quest.title} />
      </div>
      {quest.state === 'ready' ? (
        <CollectButton coins={quest.coins} label={quest.title} onClick={() => play((s, now) => collectQuest(s, quest.id, now))} />
      ) : (
        <CoinPrize coins={quest.coins} done={quest.state === 'collected'} />
      )}
    </li>
  );
}

/** Today's three quests and the chest for finishing them all. */
export function DailyQuests({ more }: { more?: boolean }) {
  const { play } = useProgress();
  const { game } = useGame();
  const now = new Date();
  const { quests, chest } = questsOf(game, now);
  const left = 23 - now.getHours();
  return (
    <section className="card quests" aria-labelledby="quests-title">
      <div className="section-head">
        <h2 id="quests-title">{t('Daily quests')}</h2>
        {more ? <Link to="/rewards">{t('All rewards')}</Link> : <span className="time-left"><Icon name="clock" />{left > 0 ? t('{0} h left', left) : t('Under 1 h left')}</span>}
      </div>
      <ul>
        {quests.map((quest) => (
          <QuestRow key={quest.id} quest={quest} />
        ))}
        <li className={`quest quest--chest is-${chest}`}>
          <Chest state={chest} />
          <div className="quest__body">
            <h3>{t('Quest chest')}</h3>
            <p className="muted small">{chest === 'collected' ? t('New quests come tomorrow.') : t('Collect all three quests to open it.')}</p>
            <span className="quest__pips" aria-hidden="true">
              {quests.map((q) => (
                <i key={q.id} className={q.state === 'collected' ? 'is-lit' : ''} />
              ))}
            </span>
          </div>
          {chest === 'ready' ? (
            <CollectButton coins={ALL_QUESTS.coins} label={t('Quest chest')} chest onClick={() => play((s, at) => collectQuest(s, ALL_QUESTS.id, at))} />
          ) : (
            <CoinPrize coins={ALL_QUESTS.coins} done={chest === 'collected'} />
          )}
        </li>
      </ul>
    </section>
  );
}
