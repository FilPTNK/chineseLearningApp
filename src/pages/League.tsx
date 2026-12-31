import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { LeagueGlobe } from '../components/RewardArt';
import { addLeagueResult, LEAGUES, leaguePearls } from '../lib/rewards';
import { useProgress } from '../state/ProgressContext';
import { getSupabase } from '../sync/client';
import { callLeague, zones, type LeagueView } from '../sync/league';
import { useSync } from '../sync/SyncProvider';

type Joined = Extract<LeagueView, { joined: true }>;

function timeLeft(ms: number): string {
  const hours = Math.max(0, Math.floor(ms / 3_600_000));
  if (hours >= 24) return `${Math.floor(hours / 24)} d ${hours % 24} h left`;
  return hours ? `${hours} h left` : 'Under 1 h left';
}

/** The weekly league: real learners only, and only those who joined. */
export function League() {
  const sync = useSync();
  const { play } = useProgress();
  const [view, setView] = useState<LeagueView | null | 'loading' | 'error'>('loading');
  const [busy, setBusy] = useState(false);
  const { email, lastSyncedAt } = sync;

  const load = useCallback(
    async (joining?: boolean) => {
      try {
        const client = await getSupabase();
        if (!client) return;
        const next = await callLeague(client, joining);
        setView(next);
        const last = next?.joined ? next.last : null;
        if (last) play((s, now) => addLeagueResult(s, last, now));
      } catch {
        // A failed refresh keeps the table that is already there.
        setView((now) => (now === 'loading' || joining !== undefined ? 'error' : now));
      }
    },
    [play],
  );
  // Again after each sync, once the newest round is on the server.
  useEffect(() => {
    if (email) void load();
  }, [email, lastSyncedAt, load]);

  const change = async (joining: boolean) => {
    setBusy(true);
    await load(joining);
    setBusy(false);
  };

  if (!email) {
    return (
      <Intro text="Every week, up to 30 learners earn XP side by side. The best move up a league.">
        {sync.enabled ? (
          <Link to="/account" className="btn btn-primary">
            Log in to join
          </Link>
        ) : (
          <p className="muted small">Leagues need an account, and accounts are off in this copy of the app.</p>
        )}
      </Intro>
    );
  }
  if (view === 'loading') return <p className="muted" role="status">Loading your league…</p>;
  if (view === null) return <Intro text="Leagues are not open yet. Your XP is being counted all the same." />;
  if (view === 'error') {
    return (
      <Intro text="Your league couldn’t be loaded. Check your connection and try again.">
        <button type="button" className="btn" onClick={() => void load()}>
          Try again
        </button>
      </Intro>
    );
  }
  if (!view.joined) {
    return (
      <Intro text="Every week, up to 30 learners earn XP side by side. The best move up a league. Your group sees your display name and your XP for the week, nothing else.">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void change(true)}>
          Join the league
        </button>
        <Link to="/account" className="text-link">
          Change my display name
        </Link>
      </Intro>
    );
  }
  return <Table view={view} busy={busy} onLeave={() => void change(false)} />;
}

function Intro({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <article className="card league-intro">
      <LeagueGlobe tier={1} />
      <h2>Weekly leagues</h2>
      <p>{text}</p>
      {children}
    </article>
  );
}

function Table({ view, busy, onLeave }: { view: Joined; busy: boolean; onLeave: () => void }) {
  const { tier, members, ends, last } = view;
  const { up, down } = zones(members.length, tier, LEAGUES.length);
  const pearls = last ? leaguePearls(last.rank, last.moved, last.size) : 0;
  return (
    <>
      <article className="card league-head">
        <ol className="league-path" aria-label="Leagues">
          {LEAGUES.map((name, i) => (
            <li key={name} className={i + 1 === tier ? 'is-current' : ''} aria-current={i + 1 === tier ? 'true' : undefined}>
              <LeagueGlobe tier={i + 1} off={i + 1 > tier} />
              <span className="visually-hidden">{name}</span>
            </li>
          ))}
        </ol>
        <h2>{LEAGUES[tier - 1]} League</h2>
        <p className="muted small">{timeLeft(ends - Date.now())}</p>
        {last && (
          <p className="league-last">
            Last week: number {last.rank} of {last.size}.{' '}
            {last.moved > 0 ? `You moved up to the ${LEAGUES[last.tier - 1]} League.` : last.moved < 0 ? `You moved to the ${LEAGUES[last.tier - 1]} League.` : 'You stayed in your league.'}
            {pearls > 0 && ` You won ${pearls} pearls.`}
          </p>
        )}
      </article>
      {members.length === 0 ? (
        <p className="dash-empty">Finish a round this week to be placed in a group.</p>
      ) : (
        <>
          <ol className="card league-table">
            {members.map((m, i) => (
              <li key={i} className={`${m.me ? 'is-me' : ''}${i < up ? ' is-up' : ''}${i >= members.length - down ? ' is-down' : ''}`.trim()}>
                <span className="league-table__rank">{i + 1}</span>
                <span className="league-table__face" aria-hidden="true">
                  {[...m.name][0]?.toUpperCase()}
                </span>
                <span className="league-table__name">
                  {m.name}
                  {m.me && <span className="muted small"> (you)</span>}
                </span>
                <span className="league-table__xp">{m.xp.toLocaleString('en')} XP</span>
              </li>
            ))}
          </ol>
          <p className="muted small">
            {members.length < 3
              ? 'Only real learners are shown. A group needs three for anyone to move up.'
              : [up && `The top ${up} move up`, down && `the last ${down} move down`].filter(Boolean).join(', ') + (up || down ? '.' : '')}
          </p>
        </>
      )}
      <button type="button" className="btn btn-ghost league-leave" disabled={busy} onClick={onLeave}>
        <Icon name="x" />
        Leave the league
      </button>
    </>
  );
}
