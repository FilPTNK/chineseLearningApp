import { useState } from 'react';
import { t } from '../lib/i18n';
import { authMessage, MIN_PASSWORD } from '../lib/auth';

/** Runs an async form action with a busy flag and a friendly error. */
export function useAction(initialError?: () => string | null) {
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

export function PasswordField({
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
          aria-label={visible ? t('Hide password') : t('Show password')}
          aria-pressed={visible}
        >
          {visible ? t('Hide') : t('Show')}
        </button>
      </span>
      {hint && <small className="muted">{hint}</small>}
    </label>
  );
}
