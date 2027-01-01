import type { ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { t } from '../lib/i18n';
import { Icon, type IconName } from '../components/Icon';
import { ChoiceRow, Group, SwitchRow } from '../components/SettingsKit';
import { setPenOnly, usePenOnly } from '../lib/pen';
import { playSfx, setSfxEnabled, useSfxEnabled } from '../lib/sfx';
import { setTeachIn, useTeachIn, type TeachIn } from '../lib/teachIn';
import { setThemeChoice, useThemeChoice, type ThemeChoice } from '../lib/theme';
import { useProgress } from '../state/ProgressContext';
import { AccountSettings } from './AccountSettings';

const THEMES: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: t('Device') },
  { value: 'light', label: t('Light') },
  { value: 'dark', label: t('Dark') },
];
const TEACH_IN: { value: TeachIn; label: string }[] = [
  { value: 'vi', label: 'Tiếng Việt' },
  { value: 'en', label: 'English' },
];
const LENIENCY = [
  { value: 0.6, label: t('Strict') },
  { value: 1, label: t('Normal') },
  { value: 1.4, label: t('Relaxed') },
];
const HINTS: { value: number | false; label: string; name: string }[] = [
  { value: 1, label: '1', name: t('After 1 miss') },
  { value: 2, label: '2', name: t('After 2 misses') },
  { value: 3, label: '3', name: t('After 3 misses') },
  { value: false, label: t('Never'), name: t('Never') },
];

const SECTIONS: { id: string; title: string; about: string; icon: IconName; page: () => ReactNode }[] = [
  { id: 'general', title: t('General'), about: t('Appearance, language, sound'), icon: 'gear', page: General },
  { id: 'learning', title: t('Learning'), about: t('Stroke checking, hints, writing box'), icon: 'target', page: Learning },
  { id: 'account', title: t('Account and data'), about: t('Log-in, sync, your data'), icon: 'lock', page: AccountSettings },
];

/** Sections in a column beside the open one. On a phone `/settings` is the list and each section a page of its own. */
export function SettingsPage() {
  const { section } = useParams();
  const open = SECTIONS.find((s) => s.id === (section ?? 'general'));
  if (!open) return <Navigate to="/settings" replace />;
  return (
    <section className={`page set-page${section ? ' is-open' : ''}`}>
      <h1>{t('Settings')}</h1>
      <div className="set-shell">
        <nav className="set-nav" aria-label={t('Settings sections')}>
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
            {t('Settings')}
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
  const teachIn = useTeachIn();
  return (
    <Group>
      <ChoiceRow
        large
        title={t('Appearance')}
        value={theme}
        options={THEMES.map((t) => ({ ...t, picture: <ThemePicture theme={t.value} /> }))}
        onChange={setThemeChoice}
      />
      <ChoiceRow
        title={t('Language')}
        detail={t('For the app and the meanings of Chinese words.')}
        value={teachIn}
        options={TEACH_IN}
        onChange={(next) => {
          setTeachIn(next);
          // Texts are looked up once, when the app starts.
          window.location.reload();
        }}
      />
      <SwitchRow
        title={t('Sound effects')}
        detail={t('For answers and rewards. Pronunciation still plays.')}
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
  return (
    <Group>
      <ChoiceRow title={t('Stroke checking')} detail={t('How closely your writing must match.')} value={settings.leniency} options={LENIENCY} onChange={(leniency) => updateSettings({ leniency })} />
      <ChoiceRow title={t('Show a hint after')} detail={t('Misses on one stroke, when writing from memory.')} value={settings.hintAfterMisses} options={HINTS} onChange={(hintAfterMisses) => updateSettings({ hintAfterMisses })} />
      <SwitchRow title={t('Practice grid')} detail={t('Guide lines in the writing box.')} checked={settings.showGrid} onChange={(showGrid) => updateSettings({ showGrid })} />
      <SwitchRow title={t('Write with Apple Pencil only')} detail={t('Ignores fingers and a resting palm. Turns on by itself when you first use a Pencil.')} checked={penOnly} onChange={setPenOnly} />
    </Group>
  );
}
