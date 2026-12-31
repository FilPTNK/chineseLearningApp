import { Link } from 'react-router-dom';
import { ALL_QUESTS, collectQuest, questsOf, type Quest } from '../lib/rewards';
import { playSfx } from '../lib/sfx';
import { useProgress } from '../state/ProgressContext';
import { useGame } from '../state/useGame';
import { Icon } from './Icon';
import { Bolt, Chest, Flame, Pearl } from './RewardArt';

/** Streak, pearls and XP at the top of the home, lesson and reward pages. Each opens its own page. */
export function RewardBar() {
  const { game, streak, flame, now } = useGame();
  const today = game.rounds.some((r) => new Date(r.at).toDateString() === now.toDateString());
  const n = (value: number) => value.toLocaleString('en');
  return (
    <nav className="reward-bar" aria-label="Rewards">
      <Link to="/rewards/streak" aria-label={`${streak.current}-day streak`} title="Streak">
        <Flame color={flame} off={streak.current === 0 && !today} />
        {n(streak.current)}
      </Link>
      <Link to="/rewards/shop" aria-label={`${n(game.pearls)} pearls`} title="Pearls">
        <Pearl />
        {n(game.pearls)}
      </Link>
      <Link to="/rewards/league" aria-label={`${n(game.xp)} XP`} title="XP">
        <Bolt />
        {n(game.xp)}
      </Link>
    </nav>
  );
}

export function CollectButton({ pearls, label, onClick }: { pearls: number; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className="btn btn-primary collect"
      aria-label={`Collect ${pearls} pearls: ${label}`}
      onClick={() => {
        playSfx('correct');
        onClick();
      }}
    >
      Collect
      <span className="collect__pearls">
        <Pearl />
        {pearls}
      </span>
    </button>
  );
}

export function PearlPrize({ pearls, done }: { pearls: number; done?: boolean }) {
  return done ? (
    <span className="prize is-done">
      <Icon name="check" />
      Collected
    </span>
  ) : (
    <span className="prize">
      <Pearl />
      <span className="visually-hidden">Reward: </span>
      {pearls}
      <span className="visually-hidden"> pearls</span>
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

function QuestRow({ quest }: { quest: Quest }) {
  const { play } = useProgress();
  return (
    <li className="quest">
      <div className="quest__body">
        <h3>{quest.title}</h3>
        <div className="quest__bar">
          <Bar value={quest.value} goal={quest.goal} label={quest.title} />
          <span className="muted small">
            {quest.value}/{quest.goal}
          </span>
        </div>
      </div>
      {quest.state === 'ready' ? (
        <CollectButton pearls={quest.pearls} label={quest.title} onClick={() => play((s, now) => collectQuest(s, quest.id, now))} />
      ) : (
        <PearlPrize pearls={quest.pearls} done={quest.state === 'collected'} />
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
        <h2 id="quests-title">Daily quests</h2>
        {more ? <Link to="/rewards">All rewards</Link> : <span className="muted small">{left > 0 ? `${left} h left` : 'Under 1 h left'}</span>}
      </div>
      <ul>
        {quests.map((quest) => (
          <QuestRow key={quest.id} quest={quest} />
        ))}
        <li className="quest quest--chest">
          <Chest state={chest} />
          <div className="quest__body">
            <h3>Quest chest</h3>
            <p className="muted small">{chest === 'collected' ? 'New quests come tomorrow.' : 'Collect all three quests to open it.'}</p>
          </div>
          {chest === 'ready' ? (
            <CollectButton pearls={ALL_QUESTS.pearls} label="Quest chest" onClick={() => play((s, at) => collectQuest(s, ALL_QUESTS.id, at))} />
          ) : (
            <PearlPrize pearls={ALL_QUESTS.pearls} done={chest === 'collected'} />
          )}
        </li>
      </ul>
    </section>
  );
}
