import { useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { plural, t } from '../lib/i18n';
import { PasswordField, useAction } from '../components/AuthForm';
import { Icon, type IconName } from '../components/Icon';
import { Logo } from '../components/Logo';
import { authMessage, MAX_NAME, MIN_PASSWORD, nameProblem } from '../lib/auth';
import { useSync } from '../sync/SyncProvider';
import { ProfilePage } from './Profile';

/** An error Supabase or Google put in the address after a failed Google sign-in, if any. */
function redirectError(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.hash.slice(1) || window.location.search);
  const description = params.get('error_description');
  return description ? authMessage(new Error(description)) : null;
}

type Mode = 'login' | 'signup' | 'forgot';

export function AccountPage() {
  const sync = useSync();

  if (!sync.enabled) {
    return (
      <ProfilePage
        notice={
          <p className="set-offer">
            {t('Accounts aren’t set up on this site, so your progress is saved in this browser only. Clearing site data or switching devices starts you over.')}
          </p>
        }
      />
    );
  }

  if (sync.recovering) return <NewPasswordPage />;
  if (sync.email) return <ProfilePage notice={<GuestOffer />} />;
  return <AuthPage />;
}

/** What an account adds; everything else works without one. */
const BENEFITS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'cloud', title: t('On every device'), text: t('Start on your phone, carry on at your computer.') },
  { icon: 'flame', title: t('A streak that stays'), text: t('Clearing your browser won’t wipe your progress.') },
  { icon: 'trophy', title: t('Weekly leagues'), text: t('Earn XP beside other learners, if you choose to join.') },
];

function AuthPanel({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="page auth-page" aria-labelledby="auth-heading">
      <div className="auth-side">
        <p className="auth-side__title">{t('Keep everything you learn')}</p>
        <ul>
          {BENEFITS.map((b) => (
            <li key={b.title}>
              <span className="auth-side__icon" aria-hidden="true"><Icon name={b.icon} /></span>
              <span>
                <strong>{b.title}</strong>
                {b.text}
              </span>
            </li>
          ))}
        </ul>
      </div>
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
        (password.length < MIN_PASSWORD ? t('Use at least {0} characters for your password.', MIN_PASSWORD) : null);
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
              {t('Almost done. We sent a confirmation link to {0}. Open it, then log in here.', <strong>{address}</strong>)}
            </>,
          );
          setPassword('');
          setMode('login');
        }
      } else {
        await sync.sendPasswordReset(address);
        setNotice(
          <>
            {t('If an account exists for {0}, we’ve emailed a link to reset the password.', <strong>{address}</strong>)}
          </>,
        );
      }
    });
  };

  const title = mode === 'login' ? t('Log in') : mode === 'signup' ? t('Create an account') : t('Reset your password');
  const description = mode === 'forgot'
    ? t('Enter your email to get a link to reset your password.')
    : t('Save your progress and continue on any device.');

  return (
    <AuthPanel title={title} description={description}>
      {mode !== 'forgot' && (
        <div className="auth-tabs" role="tablist" aria-label={t('Account')} onKeyDown={moveTab}>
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
              {tab === 'login' ? t('Log in') : t('Sign up')}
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
              <span>{t('Display name')}</span>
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
            <span>{t('Email')}</span>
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
              label={t('Password')}
              value={password}
              onChange={setPassword}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              hint={mode === 'signup' ? t('At least {0} characters.', MIN_PASSWORD) : undefined}
            />
          )}

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}

          <button className="btn btn-primary auth-form__submit" type="submit" disabled={busy}>
            {busy ? t('Please wait…') : mode === 'login' ? t('Log in') : mode === 'signup' ? t('Create account') : t('Send reset link')}
          </button>

          {mode === 'signup' && (
            <small className="muted">
              {t('By creating an account you agree to the {0} and {1}.', <a href={`${import.meta.env.BASE_URL}terms`} target="_blank" rel="noreferrer">{t('Terms')}</a>, <a href={`${import.meta.env.BASE_URL}privacy`} target="_blank" rel="noreferrer">{t('Privacy policy')}</a>)}
            </small>
          )}
          {mode === 'login' && (
            <button type="button" className="link-button" onClick={() => switchTo('forgot')}>
              {t('Forgot your password?')}
            </button>
          )}
          {mode === 'forgot' && (
            <button type="button" className="link-button" onClick={() => switchTo('login')}>
              {t('← Back to log in')}
            </button>
          )}
        </form>
      </div>
    </AuthPanel>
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
      setError(t('Use at least {0} characters for your password.', MIN_PASSWORD));
      return;
    }
    run(() => sync.updatePassword(password));
  };

  return (
    <AuthPanel title={t('Choose a new password')}>
      <form className="auth-form" onSubmit={submit}>
        <PasswordField
          label={t('New password')}
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          hint={t('At least {0} characters.', MIN_PASSWORD)}
        />
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-primary auth-form__submit" type="submit" disabled={busy}>
          {busy ? t('Saving…') : t('Save new password')}
        </button>
      </form>
    </AuthPanel>
  );
}


/** Asked, never automatic: on a shared device the guest may be somebody else. */
function GuestOffer() {
  const { guest, addGuestProgress, keepGuestSeparate } = useSync();
  const [added, setAdded] = useState(false);
  if (added) return <p className="auth-notice" role="status">{t('Progress added to your account.')}</p>;
  if (!guest) return null;
  const parts = [guest.words && plural(guest.words, 'word'), guest.decks && plural(guest.decks, 'custom deck')];
  return (
    <section className="set-offer" aria-labelledby="guest-heading">
      <span className="set-row__icon" aria-hidden="true"><Icon name="plus" /></span>
      <div className="set-offer__text">
      <h2 id="guest-heading">{t('Add this progress to your account?')}</h2>
      <p>
        {t('{0} studied on this device before you logged in.', parts.filter(Boolean).join(t(' and ')))}
      </p>
      </div>
      <div className="button-row">
        <button
          className="btn btn-primary"
          onClick={() => {
            addGuestProgress();
            setAdded(true);
          }}
        >
          {t('Add to my account')}
        </button>
        <button className="btn btn-ghost" onClick={keepGuestSeparate}>
          {t('Not mine')}
        </button>
      </div>
    </section>
  );
}
