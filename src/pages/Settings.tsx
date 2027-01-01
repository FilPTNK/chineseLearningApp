import type { ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Icon, type IconName } from '../components/Icon';
import { ChoiceRow, Group, LinkRow, SwitchRow } from '../components/SettingsKit';
import { LANGUAGE_INFO, LANGUAGES, setLastLanguage, useLastLanguage } from '../lib/language';
import { setPenOnly, usePenOnly } from '../lib/pen';
import { playSfx, setSfxEnabled, useSfxEnabled } from '../lib/sfx';
import { parseDay, PLAN_KEY, readPlan } from '../lib/studyPlan';
import { setThemeChoice, useThemeChoice, type ThemeChoice } from '../lib/theme';
import { useProgress } from '../state/ProgressContext';
import { PLAN_COURSE } from '../state/useStudyPlan';
import { AccountSettings } from './AccountSettings';

const THEMES: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'Device' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];
const GOALS = [5, 10, 20, 30, 50].map((n) => ({ value: n, label: String(n), name: `${n} a day` }));
const LENIENCY = [
  { value: 0.6, label: 'Strict' },
  { value: 1, label: 'Normal' },
  { value: 1.4, label: 'Relaxed' },
];
const HINTS: { value: number | false; label: string; name: string }[] = [
  { value: 1, label: '1', name: 'After 1 miss' },
  { value: 2, label: '2', name: 'After 2 misses' },
  { value: 3, label: '3', name: 'After 3 misses' },
  { value: false, label: 'Never', name: 'Never' },
];

const SECTIONS: { id: string; title: string; about: string; icon: IconName; page: () => ReactNode }[] = [
  { id: 'general', title: 'General', about: 'Appearance, language, sound', icon: 'gear', page: General },
  { id: 'learning', title: 'Learning', about: 'Daily goal, study plan, writing', icon: 'target', page: Learning },
  { id: 'account', title: 'Account and data', about: 'Log-in, sync, your data', icon: 'lock', page: AccountSettings },
];

/** Sections in a column beside the open one. On a phone `/settings` is the list and each section a page of its own. */
export function SettingsPage() {
  const { section } = useParams();
  const open = SECTIONS.find((s) => s.id === (section ?? 'general'));
  if (!open) return <Navigate to="/settings" replace />;
  return (
    <section className={`page set-page${section ? ' is-open' : ''}`}>
      <h1>Settings</h1>
      <div className="set-shell">
        <nav className="set-nav" aria-label="Settings sections">
          {SECTIONS.map((s) => (
            <Link key={s.id} to={`/settings/${s.id}`} aria-current={s === open ? 'page' : undefined}>
              <Icon name={s.icon} />
              <span>
                {s.title}
                <small>{s.about}</small>
              </span>
              <Icon name="arrow" className="set-nav__arrow" />
            </Link>
          ))}
        </nav>
        <div className="set-content">
          <Link to="/settings" className="set-back">
            <Icon name="back" />
            Settings
          </Link>
          <h2>{open.title}</h2>
          <open.page />
        </div>
      </div>
    </section>
  );
}

/** A small page in the colors of a theme; the device one is half and half. */
function ThemePicture({ theme }: { theme: ThemeChoice }) {
  const page = (kind: 'light' | 'dark') => (
    <span key={kind} className={`theme-picture__page is-${kind}`}>
      <i /><i /><i />
    </span>
  );
  return (
    <span className="theme-picture" aria-hidden="true">
      {theme !== 'dark' && page('light')}
      {theme !== 'light' && page('dark')}
    </span>
  );
}

function General() {
  const theme = useThemeChoice();
  const sfx = useSfxEnabled();
  const language = useLastLanguage() ?? 'zh';
  return (
    <Group>
      <ChoiceRow
        large
        title="Appearance"
        value={theme}
        options={THEMES.map((t) => ({ ...t, picture: <ThemePicture theme={t.value} /> }))}
        onChange={setThemeChoice}
      />
      <ChoiceRow
        title="Language you’re learning"
        detail="The one that opens first."
        value={language}
        options={LANGUAGES.map((l) => ({ value: l, label: LANGUAGE_INFO[l].name }))}
        onChange={setLastLanguage}
      />
      <SwitchRow
        title="Sound effects"
        detail="For answers and rewards. Pronunciation still plays."
        checked={sfx}
        onChange={(on) => {
          setSfxEnabled(on);
          if (on) playSfx('correct');
        }}
      />
    </Group>
  );
}

function Learning() {
  const { state, updateSettings } = useProgress();
  const { settings } = state;
  const penOnly = usePenOnly();
  const language = useLastLanguage() ?? 'zh';
  const plan = readPlan(settings[PLAN_KEY[language]], PLAN_COURSE[language]);
  const until = plan && parseDay(plan.date).toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric' });
  return (
    <>
      <Group>
        <ChoiceRow title="Daily goal" detail="Words a day, new ones and reviews together." value={settings.dailyGoal} options={GOALS} onChange={(dailyGoal) => updateSettings({ dailyGoal })} />
        <LinkRow
          title={`${LANGUAGE_INFO[language].name} study plan`}
          detail={plan ? `${plan.from === plan.goal ? plan.goal : `${plan.from} to ${plan.goal}`} by ${until}` : 'A week of lessons and reviews at a time.'}
          to={`/${language}/plan/settings`}
          label={plan ? 'Change' : 'Make a plan'}
        />
        <ChoiceRow title="Stroke checking" detail="How closely your writing must match." value={settings.leniency} options={LENIENCY} onChange={(leniency) => updateSettings({ leniency })} />
      </Group>
      <details className="set-more">
        <summary>Advanced writing options</summary>
        <Group>
          <ChoiceRow title="Show a hint after" detail="Misses on one stroke, when writing from memory." value={settings.hintAfterMisses} options={HINTS} onChange={(hintAfterMisses) => updateSettings({ hintAfterMisses })} />
          <SwitchRow title="Practice grid" detail="Guide lines in the writing box." checked={settings.showGrid} onChange={(showGrid) => updateSettings({ showGrid })} />
          <SwitchRow title="Write with Apple Pencil only" detail="Ignores fingers and a resting palm. Turns on by itself when you first use a Pencil." checked={penOnly} onChange={setPenOnly} />
        </Group>
      </details>
    </>
  );
}
