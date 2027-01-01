import { t } from './i18n';
export const MIN_PASSWORD = 8;
export const MAX_NAME = 40;

/** Checks a display name; returns an error sentence, or null when it's fine. */
export function nameProblem(name: string): string | null {
  if (!name.trim()) return t('Enter a display name.');
  if (name.trim().length > MAX_NAME) return t('Keep your display name under {0} characters.', MAX_NAME);
  return null;
}

/** Turns Supabase auth errors into plain sentences. */
export function authMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : '';
  const message = raw.toLowerCase();
  if (message.includes('invalid login credentials')) return t('Wrong email or password.');
  if (message.includes('email not confirmed')) return t('Confirm your email first: open the link we sent you, then log in.');
  if (message.includes('already registered')) return t('An account with this email already exists. Log in instead.');
  if (message.includes('rate limit') || message.includes('too many')) return t('Too many attempts. Wait a minute and try again.');
  if (message.includes('provider is not enabled') || message.includes('unsupported provider'))
    return t('Google sign-in isn’t turned on for this site yet. Use your email and password instead.');
  if (message.includes('access_denied') || message.includes('access denied')) return t('Google sign-in was cancelled.');
  if (message.includes('should be different')) return t('Choose a password different from your current one.');
  if (message.includes('password')) return raw;
  if (message.includes('fetch') || message.includes('network')) return t('Couldn’t reach the server. Check your connection.');
  return raw || t('Something went wrong. Please try again.');
}
