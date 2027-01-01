import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { locale, t } from '../lib/i18n';
import { useAction } from '../components/AuthForm';
import { BadgeMedal } from '../components/BadgeMedal';
import { Icon, type IconName } from '../components/Icon';
import { AnimalFace, CoverScene } from '../components/ProfileArt';
import { Bolt, Flame, LeagueGlobe } from '../components/RewardArt';
import { Bar } from '../components/Rewards';
import { StreakMonth } from '../components/StreakMonth';
import { MAX_NAME, nameProblem } from '../lib/auth';
import { forLanguage, LANGUAGE_INFO, LANGUAGES, useLastLanguage, type Language } from '../lib/language';
import { AVATARS, coverOf, COVERS, isAvatar, PHOTO, shrinkPhoto, type PictureKind } from '../lib/profile';
import { badgesOf, LEAGUES, type Round, type RoundKind } from '../lib/rewards';
import { allStops, courseRoad, doneStops, levelToOpen } from '../lib/roadmap';
import { dayKey } from '../lib/streak';
import { levelsOf } from '../lib/studyPlan';
import { useProgress } from '../state/ProgressContext';
import { useGame } from '../state/useGame';
import { PLAN_COURSE } from '../state/useStudyPlan';
import { deletePicture, fetchPictures, savePicture, type Pictures } from '../sync/pictures';
import { useSync } from '../sync/SyncProvider';

/** The learner's own home page: who they are and what they have achieved. Only they can see it. */
export function ProfilePage({ notice }: { notice?: ReactNode }) {
  const { state } = useProgress();
  const last = useLastLanguage();
  const { game } = useGame();
  const studied = LANGUAGES.filter((l) => Object.keys(forLanguage(state.srs, l)).length > 0 || game.rounds.some((r) => r.language === l));
  const learning = studied.length ? studied : [last ?? 'zh'];
  return (
    <section className="page profile">
      <ProfileHead learning={learning} />
      {notice}
      <div className="profile__grid">
        <div className="profile__main">
          <Statistics />
          <TopBadges />
          <Activity language={learning[0]} />
        </div>
        <div className="profile__side">
          <Courses learning={learning} />
          <StreakMonth />
        </div>
      </div>
    </section>
  );
}

/** The learner's photos, fetched only when one is in use. */
function usePhotos(wanted: boolean) {
  const { email } = useSync();
  const [photos, setPhotos] = useState<Pictures>({});
  useEffect(() => {
    if (!wanted || !email) return;
    let active = true;
    // Until it arrives, or offline, the letter and the drawn cover stand in.
    fetchPictures().then((found) => active && setPhotos((now) => ({ ...found, ...now })), () => {});
    return () => {
      active = false;
    };
  }, [wanted, email]);
  return [photos, setPhotos] as const;
}

function ProfileHead({ learning }: { learning: Language[] }) {
  const { displayName, email, joinedAt } = useSync();
  const { state } = useProgress();
  const { avatar, cover } = state.settings;
  const [photos, setPhotos] = usePhotos(avatar === PHOTO || cover === PHOTO);
  const [editing, setEditing] = useState<PictureKind | 'name' | null>(null);
  const name = displayName ?? email ?? t('Guest');
  const letter = [...name][0]?.toUpperCase();
  const joined = joinedAt && new Date(joinedAt).toLocaleDateString(locale('en'), { month: 'long', year: 'numeric' });
  const toggle = (what: PictureKind) => setEditing(editing === what ? null : what);
  return (
    <header className="card profile-head">
      <div className="profile-head__cover">
        {cover === PHOTO && photos.cover ? <img src={photos.cover} alt="" /> : <CoverScene name={coverOf(cover)} />}
        <button type="button" className="profile-pen" aria-label={t('Change cover')} aria-expanded={editing === 'cover'} onClick={() => toggle('cover')}>
          <Icon name="pen" />
        </button>
      </div>
      <div className="profile-head__row">
        <div className="profile-head__avatar">
          <span className="profile-avatar">
            {avatar === PHOTO && photos.avatar ? <img src={photos.avatar} alt="" /> : isAvatar(avatar) ? <AnimalFace name={avatar} /> : <span aria-hidden="true">{letter}</span>}
          </span>
          <button type="button" className="profile-pen" aria-label={t('Change picture')} aria-expanded={editing === 'avatar'} onClick={() => toggle('avatar')}>
            <Icon name="pen" />
          </button>
        </div>
        <div className="profile-head__who">
          {editing === 'name' ? (
            <NameForm onClose={() => setEditing(null)} />
          ) : (
            <h1>
              {name}
              {email && (
                <button type="button" className="profile-pen profile-pen--plain" aria-label={t('Change display name')} onClick={() => setEditing('name')}>
                  <Icon name="pen" />
                </button>
              )}
            </h1>
          )}
          <ul className="profile-head__facts">
            {joined && (
              <li>
                <Icon name="calendar" />
                {t('Joined {0}', joined)}
              </li>
            )}
            <li>
              <Icon name="book" />
              {t('Learning {0}', learning.map((l) => LANGUAGE_INFO[l].name).join(t(' and ')))}
            </li>
          </ul>
        </div>
      </div>
      {(editing === 'avatar' || editing === 'cover') && (
        <PicturePicker
          key={editing}
          kind={editing}
          letter={letter}
          photo={photos[editing]}
          onPhoto={(data) => setPhotos((now) => ({ ...now, [editing]: data }))}
          onClose={() => setEditing(null)}
        />
      )}
    </header>
  );
}

function NameForm({ onClose }: { onClose: () => void }) {
  const sync = useSync();
  const [name, setName] = useState(sync.displayName ?? '');
  const { busy, error, setError, run } = useAction();
  const save = (e: FormEvent) => {
    e.preventDefault();
    const problem = nameProblem(name);
    if (problem) return setError(problem);
    void run(async () => {
      await sync.updateDisplayName(name.trim());
      onClose();
    });
  };
  return (
    <form className="auth-form profile-name" onSubmit={save} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <label className="auth-form__field">
        <span>{t('Display name')}</span>
        <input type="text" required autoFocus maxLength={MAX_NAME} autoComplete="nickname" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="button-row auth-form__actions">
        <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? t('Saving…') : t('Save name')}</button>
        <button type="button" className="btn btn-ghost" onClick={onClose}>{t('Cancel')}</button>
      </div>
    </form>
  );
}

const capital = (word: string) => word[0].toUpperCase() + word.slice(1);

/** Ready-made pictures, or a photo of one's own when logged in. What is picked shows at once above. */
function PicturePicker({ kind, letter, photo, onPhoto, onClose }: { kind: PictureKind; letter?: string; photo?: string; onPhoto: (data?: string) => void; onClose: () => void }) {
  const { email } = useSync();
  const { state, updateSettings } = useProgress();
  const { busy, error, run } = useAction();
  const chosen = state.settings[kind];
  const names: readonly (string | undefined)[] = kind === 'avatar' ? [undefined, ...AVATARS] : COVERS;
  const isOn = (name?: string) => (kind === 'cover' && chosen !== PHOTO ? coverOf(chosen) === name : chosen === name);
  const upload = (file: File) =>
    run(async () => {
      const data = await shrinkPhoto(file, kind);
      await savePicture(kind, data);
      onPhoto(data);
      updateSettings({ [kind]: PHOTO });
    });
  const remove = () =>
    run(async () => {
      await deletePicture(kind);
      onPhoto(undefined);
      if (chosen === PHOTO) updateSettings({ [kind]: undefined });
    });
  return (
    <section className={`picker picker--${kind}`} aria-label={kind === 'avatar' ? t('Choose a picture') : t('Choose a cover')}>
      <div className="picker__choices">
        {names.map((name) => (
          <button key={name ?? 'letter'} type="button" aria-pressed={isOn(name)} aria-label={name ? t(capital(name)) : t('First letter of your name')} onClick={() => updateSettings({ [kind]: name })}>
            {kind === 'cover' ? <CoverScene name={coverOf(name)} /> : isAvatar(name) ? <AnimalFace name={name} /> : <span aria-hidden="true">{letter}</span>}
          </button>
        ))}
        {photo && (
          <button type="button" aria-pressed={chosen === PHOTO} aria-label={t('Your photo')} onClick={() => updateSettings({ [kind]: PHOTO })}>
            <img src={photo} alt="" />
          </button>
        )}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="button-row picker__actions">
        {email && (
          <label className={`btn${busy ? ' is-busy' : ''}`}>
            <Icon name="image" />
            {busy ? t('Please wait…') : photo ? t('Change photo') : t('Upload a photo')}
            <input
              type="file"
              accept="image/*"
              className="visually-hidden"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void upload(file);
              }}
            />
          </label>
        )}
        {photo && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void remove()}>{t('Delete photo')}</button>}
        <button type="button" className="btn btn-primary" onClick={onClose}>{t('Done')}</button>
      </div>
    </section>
  );
}

function Statistics() {
  const { state } = useProgress();
  const { game, streak, flame } = useGame();
  const words = Object.keys(state.srs).filter((id) => !/^(zh|ko):lesson:/.test(id)).length;
  const league = Math.max(0, ...game.leagues.map((l) => l.tier));
  const stats: { art: ReactNode; value: string; label: string }[] = [
    { art: <Flame color={flame} off={streak.current === 0} />, value: String(streak.current), label: t('Day streak · best {0}', streak.best) },
    { art: <Bolt />, value: game.xp.toLocaleString(locale('en')), label: t('Total XP') },
    { art: <span className="profile-stat__icon"><Icon name="cards" /></span>, value: words.toLocaleString(locale('en')), label: words === 1 ? t('Word learned') : t('Words learned') },
    { art: <LeagueGlobe tier={league || 1} off={!league} />, value: league ? LEAGUES[league - 1] : t('None yet'), label: t('Best league') },
  ];
  return (
    <section aria-labelledby="stats-title">
      <h2 id="stats-title">{t('Statistics')}</h2>
      <dl className="profile-stats">
        {stats.map((s) => (
          <div key={s.label} className="card profile-stat">
            {s.art}
            <dt>{s.label}</dt>
            <dd>{s.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const SHOWN_BADGES = 4;

/** The best badges first, then the ones nearest to their next level. */
function TopBadges() {
  const { state } = useProgress();
  const { game, streak } = useGame();
  const all = badgesOf(state, game, streak);
  const top = [...all].sort((a, b) => b.level - a.level || b.value / b.goal - a.value / a.goal).slice(0, SHOWN_BADGES);
  return (
    <section aria-labelledby="badges-title">
      <div className="section-head">
        <h2 id="badges-title">{t('Achievements')}</h2>
        <Link to="/rewards/badges" className="text-link">{t('See all {0}', all.length)}</Link>
      </div>
      <ul className="card profile-list profile-badges">
        {top.map((badge) => (
          <li key={badge.id}>
            <BadgeMedal badge={badge} />
            <div>
              <h3>
                {badge.title}
                <span className="muted small">{badge.level ? t('Level {0}', badge.level) : t('Not earned yet')}</span>
              </h3>
              <Bar value={badge.value} goal={badge.goal} label={badge.title} />
              <p className="muted small">
                {badge.level === badge.levels ? t('Every level reached') : `${badge.ask} · ${badge.value.toLocaleString(locale('en'))}/${badge.goal.toLocaleString(locale('en'))}`}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

const KINDS: Record<RoundKind, { icon: IconName; label: string }> = {
  lesson: { icon: 'book', label: t('lessons') },
  review: { icon: 'replay', label: t('reviews') },
  writing: { icon: 'pen', label: t('writing') },
  cards: { icon: 'cards', label: t('flashcards') },
  sounds: { icon: 'sound', label: t('listening') },
};
const SHOWN_DAYS = 6;

/** The newest rounds, one line for each kind on each day. */
export function recentActivity(rounds: Round[], now: Date) {
  const lines = new Map<string, { day: string; kind: RoundKind; language: Language; rounds: number; xp: number }>();
  for (const r of [...rounds].reverse()) {
    const day = dayKey(new Date(r.at));
    const key = `${day}/${r.language}/${r.kind}`;
    const line = lines.get(key);
    if (line) {
      line.rounds += 1;
      line.xp += r.xp;
    } else if (lines.size < SHOWN_DAYS) lines.set(key, { day, kind: r.kind, language: r.language, rounds: 1, xp: r.xp });
  }
  const yesterday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  return [...lines].map(([key, line]) => {
    const [y, m, d] = line.day.split('-').map(Number);
    const when = line.day === dayKey(now) ? t('Today') : line.day === yesterday ? t('Yesterday') : new Date(y, m - 1, d).toLocaleDateString(locale('en'), { month: 'short', day: 'numeric' });
    return { key, when, ...line };
  });
}

function Activity({ language }: { language: Language }) {
  const { game, now } = useGame();
  const lines = recentActivity(game.rounds, now);
  return (
    <section aria-labelledby="activity-title">
      <h2 id="activity-title">{t('Recent activity')}</h2>
      {lines.length ? (
        <ul className="card profile-list">
          {lines.map((line) => (
            <li key={line.key}>
              <span className="profile-list__icon"><Icon name={KINDS[line.kind].icon} /></span>
              <div>
                <h3>{t('{0} {1}|activity', LANGUAGE_INFO[line.language].name, KINDS[line.kind].label)}</h3>
                <p className="muted small">{line.when} · {line.rounds} {line.rounds === 1 ? t('round') : t('rounds')}</p>
              </div>
              <span className="profile-list__xp">+{line.xp} XP</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="card profile-empty">
          <p className="muted">{t('Finish your first round and it shows here.')}</p>
          <Link to={`/${language}/lessons`} className="btn btn-primary">{t('Start learning')}</Link>
        </div>
      )}
    </section>
  );
}

function Courses({ learning }: { learning: Language[] }) {
  const { state } = useProgress();
  return (
    <section aria-labelledby="courses-title">
      <h2 id="courses-title">{t('Courses')}</h2>
      <ul className="card profile-list">
        {learning.map((language) => {
          const course = PLAN_COURSE[language];
          const levels = levelsOf(course).map((name) => ({ name, units: courseRoad(course, name, state) }));
          const level = levelToOpen(levels);
          const done = doneStops(level.units);
          const total = allStops(level.units);
          const info = LANGUAGE_INFO[language];
          return (
            <li key={language}>
              <span className={`profile-list__glyph is-${language}`} lang={info.lang} aria-hidden="true">{info.glyph}</span>
              <div>
                <h3>
                  {info.name}
                  <span className="muted small">{level.name}</span>
                </h3>
                <Bar value={done} goal={total} label={t('{0} lessons', level.name)} />
                <p className="muted small">{t('{0} of {1} lessons in {2}', done, total, level.name)}</p>
                <Link to={`/${language}/lessons`} className="text-link" aria-label={t('Continue {0}', info.name)}>{t('Continue')}</Link>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
