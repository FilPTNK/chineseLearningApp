import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { locale, t } from '../lib/i18n';
import { Icon } from '../components/Icon';
import { LeagueGlobe } from '../components/RewardArt';
import { addLeagueResult, LEAGUES, leagueCoins } from '../lib/rewards';
import { useProgress } from '../state/ProgressContext';
import { getSupabase } from '../sync/client';
import { callLeague, zones, type LeagueView } from '../sync/league';
import { useSync } from '../sync/SyncProvider';

type Joined = Extract<LeagueView, { joined: true }>;

function timeLeft(ms: number): string {
  const hours = Math.max(0, Math.floor(ms / 3_600_000));
  if (hours >= 24) return t('{0} d {1} h left', Math.floor(hours / 24), hours % 24);
  return hours ? t('{0} h left', hours) : t('Under 1 h left');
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
      <Intro text={t('Every week, up to 30 learners earn XP side by side. The best move up a league.')}>
        {sync.enabled ? (
          <Link to="/account" className="btn btn-primary">
            {t('Log in to join')}
          </Link>
        ) : (
          <p className="muted small">{t('Leagues need an account, and accounts are off in this copy of the app.')}</p>
        )}
      </Intro>
    );
  }
  if (view === 'loading') return <p className="muted" role="status">{t('Loading your league…')}</p>;
  if (view === null) return <Intro text={t('Leagues are not open yet. Your XP is being counted all the same.')} />;
  if (view === 'error') {
    return (
      <Intro text={t('Your league couldn’t be loaded. Check your connection and try again.')}>
        <button type="button" className="btn" onClick={() => void load()}>
          {t('Try again')}
        </button>
      </Intro>
    );
  }
  if (!view.joined) {
    return (
      <Intro text={t('Every week, up to 30 learners earn XP side by side. The best move up a league. Your group sees your display name and your XP for the week, nothing else.')}>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void change(true)}>
          {t('Join the league')}
        </button>
        <Link to="/account" className="text-link">
          {t('Change my display name')}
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
      <h2>{t('Weekly leagues')}</h2>
      <p>{text}</p>
      {children}
    </article>
  );
}

function Table({ view, busy, onLeave }: { view: Joined; busy: boolean; onLeave: () => void }) {
  const { tier, members, ends, last } = view;
  const { up, down } = zones(members.length, tier, LEAGUES.length);
  const coins = last ? leagueCoins(last.rank, last.moved, last.size) : 0;
  return (
    <>
      <article className="card league-head">
        <ol className="league-path" aria-label={t('Leagues')}>
          {LEAGUES.map((name, i) => (
            <li key={name} className={i + 1 === tier ? 'is-current' : ''} aria-current={i + 1 === tier ? 'true' : undefined}>
              <LeagueGlobe tier={i + 1} off={i + 1 > tier} />
              <span className="visually-hidden">{name}</span>
            </li>
          ))}
        </ol>
        <h2>{t('{0} League', LEAGUES[tier - 1])}</h2>
        <p className="muted small">{timeLeft(ends - Date.now())}</p>
        {last && (
          <p className="league-last">
            {t('Last week: number {0} of {1}.', last.rank, last.size)}{' '}
            {last.moved > 0 ? t('You moved up to the {0} League.', LEAGUES[last.tier - 1]) : last.moved < 0 ? t('You moved to the {0} League.', LEAGUES[last.tier - 1]) : t('You stayed in your league.')}
            {coins > 0 && t(' You won {0} coins.', coins)}
          </p>
        )}
      </article>
      {members.length === 0 ? (
        <p className="dash-empty">{t('Finish a round this week to be placed in a group.')}</p>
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
                  {m.me && <span className="muted small">{' '}{t('(you)')}</span>}
                </span>
                <span className="league-table__xp">{m.xp.toLocaleString(locale('en'))} XP</span>
              </li>
            ))}
          </ol>
          <p className="muted small">
            {members.length < 3
              ? t('Only real learners are shown. A group needs three for anyone to move up.')
              : [up && t('The top {0} move up', up), down && t('the last {0} move down', down)].filter(Boolean).join(', ') + (up || down ? '.' : '')}
          </p>
        </>
      )}
      <button type="button" className="btn btn-ghost league-leave" disabled={busy} onClick={onLeave}>
        <Icon name="x" />
        {t('Leave the league')}
      </button>
    </>
  );
}
