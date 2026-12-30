import { useId, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { APP_NAME } from '../lib/brand';
import { currentStreak } from '../lib/streak';
import { Logo } from '../components/Logo';
import { useProgress } from '../state/ProgressContext';
import { useSync, type SyncStatus } from '../sync/SyncProvider';

const STATUS_TEXT: Record<SyncStatus, string> = {
  'local-only': 'Saved in this browser',
  'signed-out': 'Not logged in',
  syncing: 'Syncing…',
  synced: 'All progress synced',
  offline: 'Offline. Changes will sync when you’re back online.',
  error: 'Sync failed. We’ll retry automatically.',
};

export const MIN_PASSWORD = 8;
export const MAX_NAME = 40;

/** Checks a display name; returns an error sentence, or null when it's fine. */
export function nameProblem(name: string): string | null {
  if (!name.trim()) return 'Enter a display name.';
  if (name.trim().length > MAX_NAME) return `Keep your display name under ${MAX_NAME} characters.`;
  return null;
}

/** An error Supabase or Google put in the address after a failed Google sign-in, if any. */
function redirectError(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.hash.slice(1) || window.location.search);
  const description = params.get('error_description');
  return description ? authMessage(new Error(description)) : null;
}

/** Turns Supabase auth errors into plain sentences. */
export function authMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : '';
  const message = raw.toLowerCase();
  if (message.includes('invalid login credentials')) return 'Wrong email or password.';
  if (message.includes('email not confirmed')) return 'Confirm your email first: open the link we sent you, then log in.';
  if (message.includes('already registered')) return 'An account with this email already exists. Log in instead.';
  if (message.includes('rate limit') || message.includes('too many')) return 'Too many attempts. Wait a minute and try again.';
  if (message.includes('provider is not enabled') || message.includes('unsupported provider'))
    return 'Google sign-in isn’t turned on for this site yet. Use your email and password instead.';
  if (message.includes('access_denied') || message.includes('access denied')) return 'Google sign-in was cancelled.';
  if (message.includes('should be different')) return 'Choose a password different from your current one.';
  if (message.includes('password')) return raw;
  if (message.includes('fetch') || message.includes('network')) return 'Couldn’t reach the server. Check your connection.';
  return raw || 'Something went wrong. Please try again.';
}

type Mode = 'login' | 'signup' | 'forgot';

export function AccountPage() {
  const sync = useSync();

  if (!sync.enabled) {
    return (
      <section className="page account">
        <h1>Account</h1>
        <p className="muted">
          Accounts aren’t set up on this site, so your progress is saved in this browser only. Clearing site data or
          switching devices starts you over.
        </p>
      </section>
    );
  }

  if (sync.recovering) return <NewPasswordPage />;
  if (sync.email) return <SignedInPage />;
  return <AuthPage />;
}

/** Runs an async form action with a busy flag and a friendly error. */
function useAction(initialError?: () => string | null) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(authMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, run };
}

function AuthPanel({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="page account auth-page" aria-labelledby="auth-heading">
      <div className="auth-panel">
        <header className="auth-panel__heading">
          <div className="auth-panel__seal" aria-hidden="true">
            <span className="brand__seal"><Logo /></span>
          </div>
          <h1 id="auth-heading">{title}</h1>
          {description && <p>{description}</p>}
        </header>
        {children}
      </div>
    </section>
  );
}

function AuthPage() {
  const sync = useSync();
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [notice, setNotice] = useState<ReactNode>(null);
  const { busy, error, setError, run } = useAction(redirectError);

  const switchTo = (next: Mode) => {
    setMode(next);
    setError(null);
    setNotice(null);
  };

  const moveTab = (event: KeyboardEvent<HTMLDivElement>) => {
    let next: 'login' | 'signup';
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowRight':
        next = mode === 'login' ? 'signup' : 'login';
        break;
      case 'Home':
        next = 'login';
        break;
      case 'End':
        next = 'signup';
        break;
      default:
        return;
    }
    event.preventDefault();
    switchTo(next);
    event.currentTarget.querySelector<HTMLButtonElement>('#auth-tab-' + next)?.focus();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const address = email.trim();
    if (mode === 'signup') {
      const problem =
        nameProblem(name) ??
        (password.length < MIN_PASSWORD ? `Use at least ${MIN_PASSWORD} characters for your password.` : null);
      if (problem) {
        setError(problem);
        return;
      }
    }
    run(async () => {
      if (mode === 'login') {
        await sync.logIn(address, password);
      } else if (mode === 'signup') {
        const { confirmEmail } = await sync.signUp(address, password, name.trim());
        if (confirmEmail) {
          setNotice(
            <>
              Almost done. We sent a confirmation link to <strong>{address}</strong>. Open it, then log in here.
            </>,
          );
          setPassword('');
          setMode('login');
        }
      } else {
        await sync.sendPasswordReset(address);
        setNotice(
          <>
            If an account exists for <strong>{address}</strong>, we’ve emailed a link to reset the password.
          </>,
        );
      }
    });
  };

  const title = mode === 'login' ? 'Log in' : mode === 'signup' ? 'Create an account' : 'Reset your password';
  const description = mode === 'forgot'
    ? 'Enter your email to get a link to reset your password.'
    : 'Save your progress and continue on any device.';

  return (
    <AuthPanel title={title} description={description}>
      {mode !== 'forgot' && (
        <div className="auth-tabs" role="tablist" aria-label="Account" onKeyDown={moveTab}>
          {(['login', 'signup'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              id={'auth-tab-' + tab}
              aria-controls="auth-panel-content"
              aria-selected={mode === tab}
              tabIndex={mode === tab ? 0 : -1}
              onClick={() => switchTo(tab)}
            >
              {tab === 'login' ? 'Log in' : 'Sign up'}
            </button>
          ))}
        </div>
      )}

      <div
        id="auth-panel-content"
        role={mode === 'forgot' ? undefined : 'tabpanel'}
        aria-labelledby={mode === 'forgot' ? undefined : 'auth-tab-' + mode}
      >
        {notice && (
          <p className="auth-notice" role="status">
            {notice}
          </p>
        )}

        <form className="auth-form" onSubmit={submit}>
          {mode === 'signup' && (
            <label className="auth-form__field">
              <span>Display name</span>
              <input
                type="text"
                required
                maxLength={MAX_NAME}
                autoComplete="nickname"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          )}

          <label className="auth-form__field">
            <span>Email</span>
            <input
              type="email"
              required
              autoComplete={mode === 'login' ? 'username' : 'email'}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>

          {mode !== 'forgot' && (
            <PasswordField
              label="Password"
              value={password}
              onChange={setPassword}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              hint={mode === 'signup' ? 'At least ' + MIN_PASSWORD + ' characters.' : undefined}
            />
          )}

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}

          <button className="btn btn-primary auth-form__submit" type="submit" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : mode === 'signup' ? 'Create account' : 'Send reset link'}
          </button>

          {mode === 'signup' && (
            <small className="muted">
              By creating an account you agree to the{' '}
              <a href={`${import.meta.env.BASE_URL}terms`} target="_blank" rel="noreferrer">Terms</a> and{' '}
              <a href={`${import.meta.env.BASE_URL}privacy`} target="_blank" rel="noreferrer">Privacy policy</a>.
            </small>
          )}
          {mode === 'login' && (
            <button type="button" className="link-button" onClick={() => switchTo('forgot')}>
              Forgot your password?
            </button>
          )}
          {mode === 'forgot' && (
            <button type="button" className="link-button" onClick={() => switchTo('login')}>
              ← Back to log in
            </button>
          )}
        </form>
      </div>
    </AuthPanel>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
  autoFocus,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'current-password' | 'new-password';
  autoFocus?: boolean;
  hint?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="auth-form__field">
      <span>{label}</span>
      <span className="password-input">
        <input
          type={visible ? 'text' : 'password'}
          required
          minLength={autoComplete === 'new-password' ? MIN_PASSWORD : undefined}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          className="password-input__toggle"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      </span>
      {hint && <small className="muted">{hint}</small>}
    </label>
  );
}

/** Shown after opening a password-reset email link. */
function NewPasswordPage() {
  const sync = useSync();
  const [password, setPassword] = useState('');
  const { busy, error, setError, run } = useAction();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (password.length < MIN_PASSWORD) {
      setError(`Use at least ${MIN_PASSWORD} characters for your password.`);
      return;
    }
    run(() => sync.updatePassword(password));
  };

  return (
    <AuthPanel title="Choose a new password">
      <form className="auth-form" onSubmit={submit}>
        <PasswordField
          label="New password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          hint={`At least ${MIN_PASSWORD} characters.`}
        />
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-primary auth-form__submit" type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Save new password'}
        </button>
      </form>
    </AuthPanel>
  );
}

/**
 * One line of the account page: what it is, its value and one button. What the button opens replaces it below
 * the line, and focus comes back to the button when that closes.
 */
function Row({
  title,
  detail,
  action,
  children,
}: {
  title: string;
  detail?: ReactNode;
  action?: { label: string; name?: string; onClick: () => void; disabled?: boolean; danger?: boolean };
  /** The open form, or null while closed. */
  children?: ReactNode;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const open = Boolean(children);
  const wasOpen = useRef(open);
  useLayoutEffect(() => {
    if (wasOpen.current && !open) button.current?.focus();
    wasOpen.current = open;
  }, [open]);
  return (
    <div className="account-row">
      <div className="account-row__text">
        <h3>{title}</h3>
        {detail && <div className="account-row__detail">{detail}</div>}
      </div>
      {action && !open && (
        <button
          ref={button}
          type="button"
          className={`btn btn-small${action.danger ? ' account-row__danger' : ''}`}
          onClick={action.onClick}
          disabled={action.disabled}
          aria-label={action.name}
        >
          {action.label}
        </button>
      )}
      {open && <div className="account-row__form">{children}</div>}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className="account-group" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <div className="account-group__rows">{children}</div>
    </section>
  );
}

/** Who is logged in, next to the settings on wide screens. */
function ProfileCard() {
  const { displayName, email } = useSync();
  const { state } = useProgress();
  const name = displayName ?? email ?? '';
  const streak = currentStreak(state.activity, new Date());
  const days = Object.values(state.activity).filter((n) => n > 0).length;
  return (
    <aside className="account-profile" aria-label="Profile">
      <span className="account-profile__avatar" aria-hidden="true">
        {[...name][0]?.toUpperCase()}
      </span>
      <div className="account-profile__who">
        <p className="account-profile__name">{name}</p>
        {displayName && <p className="muted small">{email}</p>}
      </div>
      <dl className="account-profile__stats">
        <div>
          <dt>Day streak</dt>
          <dd>{streak}</dd>
        </div>
        <div>
          <dt>{days === 1 ? 'Day studied' : 'Days studied'}</dt>
          <dd>{days}</dd>
        </div>
      </dl>
    </aside>
  );
}

function SignedInPage() {
  const sync = useSync();
  const { busy, error, run } = useAction();
  const time = sync.lastSyncedAt && new Date(sync.lastSyncedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return (
    <section className="page account is-signed-in">
      <h1>Account</h1>
      <GuestOffer />
      <div className="account__grid">
        <ProfileCard />
        <div className="account__groups">
          <Group title="Personal info">
            <DisplayNameRow />
            <Row title="Email" detail={sync.email} />
            <PasswordRow />
          </Group>
          <Group title="Sync">
            <Row
              title="Progress"
              detail={
                <span className={`sync-status is-${sync.status}`} aria-live="polite">
                  {STATUS_TEXT[sync.status]}
                  {time && sync.status === 'synced' && <span className="muted"> · {time}</span>}
                </span>
              }
              action={{ label: 'Sync now', onClick: sync.syncNow, disabled: busy || sync.status === 'syncing' }}
            />
            <Row
              title="This device"
              detail={
                <>
                  Your progress stays in your account when you log out.
                  {error && <span className="error" role="alert"> {error}</span>}
                </>
              }
              action={{ label: busy ? 'Logging out…' : 'Log out', onClick: () => void run(sync.signOut), disabled: busy }}
            />
          </Group>
          <DataGroup />
        </div>
      </div>
    </section>
  );
}

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

/** Asked, never automatic: on a shared device the guest may be somebody else. */
function GuestOffer() {
  const { guest, addGuestProgress, keepGuestSeparate } = useSync();
  const [added, setAdded] = useState(false);
  if (added) return <p className="auth-notice" role="status">Progress added to your account.</p>;
  if (!guest) return null;
  const parts = [guest.words && count(guest.words, 'word'), guest.decks && count(guest.decks, 'custom deck')];
  return (
    <section className="field" aria-labelledby="guest-heading">
      <h2 id="guest-heading">Add this progress to your account?</h2>
      <p>
        {parts.filter(Boolean).join(' and ')} studied on this device before you logged in.
      </p>
      <div className="button-row">
        <button
          className="btn btn-primary"
          onClick={() => {
            addGuestProgress();
            setAdded(true);
          }}
        >
          Add to my account
        </button>
        <button className="btn btn-ghost" onClick={keepGuestSeparate}>
          Not mine
        </button>
      </div>
    </section>
  );
}

const CONFIRM_WORD = 'DELETE';

function DataGroup() {
  const sync = useSync();
  const [deleting, setDeleting] = useState(false);
  const [typed, setTyped] = useState('');
  const { busy, error, setError, run } = useAction();

  const download = () => {
    const url = URL.createObjectURL(new Blob([sync.exportData()], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${APP_NAME.toLowerCase()}-data.json`;
    link.click();
    // Some browsers read the file after the click returns.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  return (
    <Group title="Your data">
      <Row
        title="Download your data"
        detail="Everything in your account: progress, decks and settings."
        action={{ label: 'Download', name: 'Download my data', onClick: download }}
      />
      <Row
        title="Delete account"
        detail="Erases your account and all its progress on every device. It can’t be undone."
        action={{
          label: 'Delete',
          name: 'Delete account…',
          danger: true,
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
    </Group>
  );
}

function DisplayNameRow() {
  const sync = useSync();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [saved, setSaved] = useState(false);
  const { busy, error, setError, run } = useAction();

  const save = (e: FormEvent) => {
    e.preventDefault();
    const problem = nameProblem(name);
    if (problem) {
      setError(problem);
      return;
    }
    run(async () => {
      await sync.updateDisplayName(name.trim());
      setEditing(false);
      setSaved(true);
    });
  };

  return (
    <Row
      title="Display name"
      detail={
        <>
          {sync.displayName ?? 'Not set'}
          {saved && !editing && <span className="account-row__saved" role="status">Display name updated.</span>}
        </>
      }
      action={{
        label: sync.displayName ? 'Change' : 'Add',
        name: sync.displayName ? 'Change display name' : 'Add a display name',
        onClick: () => {
          setName(sync.displayName ?? '');
          setEditing(true);
          setSaved(false);
          setError(null);
        },
      }}
    >
      {editing && (
        <form className="auth-form" onSubmit={save}>
          <label className="auth-form__field">
            <span className="visually-hidden">Display name</span>
            <input
              type="text"
              required
              autoFocus
              maxLength={MAX_NAME}
              autoComplete="nickname"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="button-row auth-form__actions">
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save name'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setEditing(false)}>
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
      detail={saved && !changing ? <span className="account-row__saved" role="status">Password updated.</span> : 'Used to log in on any device.'}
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
