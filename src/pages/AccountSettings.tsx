import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { locale, t } from '../lib/i18n';
import { PasswordField, useAction } from '../components/AuthForm';
import { Group, LinkRow, Row } from '../components/SettingsKit';
import { MIN_PASSWORD } from '../lib/auth';
import { APP_NAME } from '../lib/brand';
import { useProgress } from '../state/ProgressContext';
import { fetchPictures } from '../sync/pictures';
import { useSync, type SyncStatus } from '../sync/SyncProvider';

const STATUS_TEXT: Record<SyncStatus, string> = {
  'local-only': t('Saved in this browser'),
  'signed-out': t('Not logged in'),
  syncing: t('Syncing…'),
  synced: t('All progress synced'),
  offline: t('Offline. Changes will sync when you’re back online.'),
  error: t('Sync failed. We’ll retry automatically.'),
};

/** Logging in, syncing and everything that is kept about the learner. Name and pictures are changed on the profile. */
export function AccountSettings() {
  const { email, enabled } = useSync();
  if (!email) {
    return (
      <Group>
        {enabled ? (
          <LinkRow title={t('Account')} detail={t('Progress is saved in this browser only. Log in to keep it on every device.')} to="/account" label={t('Log in')} />
        ) : (
          <Row title={t('Account')} detail={t('Accounts aren’t set up on this site, so your progress is saved in this browser only.')} />
        )}
        <ResetRow />
      </Group>
    );
  }
  return (
    <>
      <Group>
        <Row title={t('Email')} detail={email} />
        <PasswordRow />
        <LogOutRow />
      </Group>
      <h3 className="set-title">{t('Your data')}</h3>
      <Group>
        <SyncRow />
        <DownloadRow />
        <ResetRow />
        <DeleteRow />
      </Group>
      <p className="muted small">
        {t('How we handle it:')}{' '}<Link to="/privacy">{t('Privacy policy')}</Link>
      </p>
    </>
  );
}

function SyncRow() {
  const sync = useSync();
  const time = sync.lastSyncedAt && new Date(sync.lastSyncedAt).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' });
  return (
    <Row
      title={t('Sync')}
      detail={
        <span className={`sync-status is-${sync.status}`} aria-live="polite">
          {STATUS_TEXT[sync.status]}
          {time && sync.status === 'synced' && <span className="muted"> · {time}</span>}
        </span>
      }
      action={{ label: t('Sync now'), onClick: sync.syncNow, disabled: sync.status === 'syncing' }}
    />
  );
}

function LogOutRow() {
  const sync = useSync();
  const { busy, error, run } = useAction();
  return (
    <Row
      title={t('Log out')}
      detail={error ? <span className="error" role="alert">{error}</span> : t('Your progress stays in your account.')}
      action={{ label: busy ? t('Logging out…') : t('Log out'), onClick: () => void run(sync.signOut), disabled: busy }}
    />
  );
}

function DownloadRow() {
  const sync = useSync();
  const { busy, error, run } = useAction();
  const download = () =>
    run(async () => {
      const pictures = await fetchPictures();
      const url = URL.createObjectURL(new Blob([sync.exportData({ pictures })], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${APP_NAME.toLowerCase()}-data.json`;
      link.click();
      // Some browsers read the file after the click returns.
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    });
  return (
    <Row
      title={t('Download your data')}
      detail={error ? <span className="error" role="alert">{error}</span> : t('Progress, decks, settings and photos.')}
      action={{ label: t('Download'), name: t('Download my data'), onClick: () => void download(), disabled: busy }}
    />
  );
}

function ResetRow() {
  const { resetProgress } = useProgress();
  const { email } = useSync();
  const [step, setStep] = useState<'asking' | 'done' | null>(null);
  return (
    <Row
      danger
      title={t('Reset progress')}
      detail={
        step === 'done' ? (
          <span className="set-row__saved" role="status">{t('Progress erased.')}</span>
        ) : email ? (
          t('Starts you over on all your devices. Your account stays.')
        ) : (
          t('Erases everything you have studied in this browser.')
        )
      }
      action={{ label: t('Reset'), name: t('Reset progress…'), onClick: () => setStep('asking') }}
    >
      {step === 'asking' && (
        <div className="button-row auth-form__actions">
          <button
            className="btn btn-danger"
            onClick={() => {
              resetProgress();
              setStep('done');
            }}
          >
            {t('Yes, erase all progress')}
          </button>
          <button className="btn btn-ghost" autoFocus onClick={() => setStep(null)}>
            {t('Cancel')}
          </button>
        </div>
      )}
    </Row>
  );
}

const CONFIRM_WORD = 'DELETE';

function DeleteRow() {
  const sync = useSync();
  const [deleting, setDeleting] = useState(false);
  const [typed, setTyped] = useState('');
  const { busy, error, setError, run } = useAction();

  return (
    <Row
      danger
      title={t('Delete account')}
      detail={t('Erases your account and all its progress on every device. It can’t be undone.')}
      action={{
        label: t('Delete'),
        name: t('Delete account…'),
        onClick: () => {
          setTyped('');
          setError(null);
          setDeleting(true);
        },
      }}
    >
      {deleting && (
        <form
          className="auth-form"
          onSubmit={(e) => {
            e.preventDefault();
            void run(sync.deleteAccount);
          }}
        >
          <label className="auth-form__field">
            <span>{t('Type {0} to confirm', CONFIRM_WORD)}</span>
            <input type="text" autoComplete="off" autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} />
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="button-row auth-form__actions">
            <button className="btn btn-danger" type="submit" disabled={busy || typed.trim() !== CONFIRM_WORD}>
              {busy ? t('Deleting…') : t('Delete my account')}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setDeleting(false)} disabled={busy}>
              {t('Cancel')}
            </button>
          </div>
        </form>
      )}
    </Row>
  );
}

function PasswordRow() {
  const sync = useSync();
  const [changing, setChanging] = useState(false);
  const [password, setPassword] = useState('');
  const [saved, setSaved] = useState(false);
  const { busy, error, setError, run } = useAction();

  const changePassword = (e: FormEvent) => {
    e.preventDefault();
    if (password.length < MIN_PASSWORD) {
      setError(t('Use at least {0} characters for your password.', MIN_PASSWORD));
      return;
    }
    run(async () => {
      await sync.updatePassword(password);
      setChanging(false);
      setSaved(true);
    });
  };

  return (
    <Row
      title={t('Password')}
      detail={saved && !changing ? <span className="set-row__saved" role="status">{t('Password updated.')}</span> : t('Used to log in on any device.')}
      action={{
        label: t('Change'),
        name: t('Change password'),
        onClick: () => {
          setPassword('');
          setError(null);
          setChanging(true);
          setSaved(false);
        },
      }}
    >
      {changing && (
        <form className="auth-form" onSubmit={changePassword}>
          <PasswordField
            label={t('New password')}
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            autoFocus
            hint={t('At least {0} characters.', MIN_PASSWORD)}
          />
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="button-row auth-form__actions">
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? t('Saving…') : t('Save password')}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setChanging(false)}>
              {t('Cancel')}
            </button>
          </div>
        </form>
      )}
    </Row>
  );
}
