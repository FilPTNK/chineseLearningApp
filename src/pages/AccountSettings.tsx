import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { PasswordField, useAction } from '../components/AuthForm';
import { Group, LinkRow, Row } from '../components/SettingsKit';
import { MIN_PASSWORD } from '../lib/auth';
import { APP_NAME } from '../lib/brand';
import { useProgress } from '../state/ProgressContext';
import { fetchPictures } from '../sync/pictures';
import { useSync, type SyncStatus } from '../sync/SyncProvider';

const STATUS_TEXT: Record<SyncStatus, string> = {
  'local-only': 'Saved in this browser',
  'signed-out': 'Not logged in',
  syncing: 'Syncing…',
  synced: 'All progress synced',
  offline: 'Offline. Changes will sync when you’re back online.',
  error: 'Sync failed. We’ll retry automatically.',
};

/** Logging in, syncing and everything that is kept about the learner. Name and pictures are changed on the profile. */
export function AccountSettings() {
  const { email, enabled } = useSync();
  if (!email) {
    return (
      <Group>
        {enabled ? (
          <LinkRow title="Account" detail="Progress is saved in this browser only. Log in to keep it on every device." to="/account" label="Log in" />
        ) : (
          <Row title="Account" detail="Accounts aren’t set up on this site, so your progress is saved in this browser only." />
        )}
        <ResetRow />
      </Group>
    );
  }
  return (
    <>
      <Group>
        <Row title="Email" detail={email} />
        <PasswordRow />
        <LogOutRow />
      </Group>
      <h3 className="set-title">Your data</h3>
      <Group>
        <SyncRow />
        <DownloadRow />
        <ResetRow />
        <DeleteRow />
      </Group>
      <p className="muted small">
        How we handle it: <Link to="/privacy">Privacy policy</Link>
      </p>
    </>
  );
}

function SyncRow() {
  const sync = useSync();
  const time = sync.lastSyncedAt && new Date(sync.lastSyncedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return (
    <Row
      title="Sync"
      detail={
        <span className={`sync-status is-${sync.status}`} aria-live="polite">
          {STATUS_TEXT[sync.status]}
          {time && sync.status === 'synced' && <span className="muted"> · {time}</span>}
        </span>
      }
      action={{ label: 'Sync now', onClick: sync.syncNow, disabled: sync.status === 'syncing' }}
    />
  );
}

function LogOutRow() {
  const sync = useSync();
  const { busy, error, run } = useAction();
  return (
    <Row
      title="Log out"
      detail={error ? <span className="error" role="alert">{error}</span> : 'Your progress stays in your account.'}
      action={{ label: busy ? 'Logging out…' : 'Log out', onClick: () => void run(sync.signOut), disabled: busy }}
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
      title="Download your data"
      detail={error ? <span className="error" role="alert">{error}</span> : 'Progress, decks, settings and photos.'}
      action={{ label: 'Download', name: 'Download my data', onClick: () => void download(), disabled: busy }}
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
      title="Reset progress"
      detail={
        step === 'done' ? (
          <span className="set-row__saved" role="status">Progress erased.</span>
        ) : email ? (
          'Starts you over on all your devices. Your account stays.'
        ) : (
          'Erases everything you have studied in this browser.'
        )
      }
      action={{ label: 'Reset', name: 'Reset progress…', onClick: () => setStep('asking') }}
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
            Yes, erase all progress
          </button>
          <button className="btn btn-ghost" autoFocus onClick={() => setStep(null)}>
            Cancel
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
      title="Delete account"
      detail="Erases your account and all its progress on every device. It can’t be undone."
      action={{
        label: 'Delete',
        name: 'Delete account…',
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
            <span>Type {CONFIRM_WORD} to confirm</span>
            <input type="text" autoComplete="off" autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} />
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="button-row auth-form__actions">
            <button className="btn btn-danger" type="submit" disabled={busy || typed.trim() !== CONFIRM_WORD}>
              {busy ? 'Deleting…' : 'Delete my account'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setDeleting(false)} disabled={busy}>
              Cancel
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
      setError(`Use at least ${MIN_PASSWORD} characters for your password.`);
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
      title="Password"
      detail={saved && !changing ? <span className="set-row__saved" role="status">Password updated.</span> : 'Used to log in on any device.'}
      action={{
        label: 'Change',
        name: 'Change password',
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
            label="New password"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            autoFocus
            hint={`At least ${MIN_PASSWORD} characters.`}
          />
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="button-row auth-form__actions">
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save password'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setChanging(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </Row>
  );
}
