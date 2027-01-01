import { fireEvent, render as renderBare, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { authMessage } from '../lib/auth';
import { AccountPage } from '../pages/Account';
import { AccountSettings } from '../pages/AccountSettings';
import { createInitialState } from '../lib/storage';

const sync = {
  enabled: true,
  email: null as string | null,
  displayName: null as string | null,
  joinedAt: '2026-12-15T12:00:00Z',
  status: 'signed-out',
  lastSyncedAt: null,
  recovering: false,
  logIn: vi.fn(),
  signUp: vi.fn(),
  updateDisplayName: vi.fn(),
  sendPasswordReset: vi.fn(),
  updatePassword: vi.fn(),
  signOut: vi.fn(),
  syncNow: vi.fn(),
  guest: null as { words: number; decks: number } | null,
  addGuestProgress: vi.fn(),
  keepGuestSeparate: vi.fn(),
  exportData: vi.fn(() => '{}'),
  deleteAccount: vi.fn(),
};

vi.mock('../sync/SyncProvider', () => ({ useSync: () => sync }));
const progress = { state: createInitialState(), updateSettings: vi.fn(), resetProgress: vi.fn(), play: vi.fn() };
vi.mock('../state/ProgressContext', () => ({ useProgress: () => progress }));

const render = (page: ReactNode) => renderBare(<MemoryRouter>{page}</MemoryRouter>);
const type = (label: RegExp | string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(sync, { enabled: true, email: null, displayName: null, recovering: false, guest: null });
  window.history.replaceState(null, '', '/account');
});

describe('AccountPage', () => {
  it('logs in with email and password', async () => {
    sync.logIn.mockResolvedValue(undefined);
    render(<AccountPage />);
    type('Email', '  me@example.com ');
    type(/^Password/, 'secret-pass');
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(sync.logIn).toHaveBeenCalledWith('me@example.com', 'secret-pass');
  });

  it('explains a wrong password', async () => {
    sync.logIn.mockRejectedValue(new Error('Invalid login credentials'));
    render(<AccountPage />);
    type('Email', 'me@example.com');
    type(/^Password/, 'nope-nope');
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong email or password.');
  });

  it('signs up, then asks the user to confirm their email', async () => {
    sync.signUp.mockResolvedValue({ confirmEmail: true });
    render(<AccountPage />);
    fireEvent.click(screen.getByRole('tab', { name: 'Sign up' }));
    type('Email', 'new@example.com');
    type(/^Password/, 'long-enough');
    // The browser blocks an empty name; a name of only spaces still gets through to our check.
    type('Display name', '   ');
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a display name');

    type('Display name', '  Mei  ');

    type(/^Password/, 'short');
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(screen.getByRole('alert')).toHaveTextContent('at least 8 characters');
    expect(sync.signUp).not.toHaveBeenCalled();

    type(/^Password/, 'long-enough');
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('status')).toHaveTextContent('confirmation link to new@example.com');
    expect(sync.signUp).toHaveBeenCalledWith('new@example.com', 'long-enough', 'Mei');
    expect(screen.getByRole('tab', { name: 'Log in' })).toHaveAttribute('aria-selected', 'true');
  });

  it('shows only email and password as the sign-in option', () => {
    render(<AccountPage />);
    expect(screen.queryByRole('button', { name: 'Continue with Google' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Sign up' }));
    expect(screen.queryByRole('button', { name: 'Continue with Google' })).not.toBeInTheDocument();
  });

  it('switches account tabs with the keyboard', () => {
    render(<AccountPage />);
    const logIn = screen.getByRole('tab', { name: 'Log in' });
    const signUp = screen.getByRole('tab', { name: 'Sign up' });

    logIn.focus();
    fireEvent.keyDown(logIn, { key: 'ArrowRight' });
    expect(signUp).toHaveFocus();
    expect(screen.getByRole('tabpanel', { name: 'Sign up' })).toBeVisible();
    fireEvent.keyDown(signUp, { key: 'Home' });
    expect(logIn).toHaveFocus();
    expect(screen.getByRole('tabpanel', { name: 'Log in' })).toBeVisible();
  });

  it('shows an error Google sent back in the address', () => {
    window.history.replaceState(null, '', '/account#error=access_denied&error_description=access_denied');
    render(<AccountPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('Google sign-in was cancelled.');
  });

  it('sends a password reset link', async () => {
    sync.sendPasswordReset.mockResolvedValue(undefined);
    render(<AccountPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Forgot your password?' }));
    type('Email', 'me@example.com');
    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
    expect(await screen.findByRole('status')).toHaveTextContent('emailed a link to reset the password');
    expect(sync.sendPasswordReset).toHaveBeenCalledWith('me@example.com');
  });

  it('asks for a new password after opening a reset link', () => {
    sync.recovering = true;
    sync.email = 'me@example.com';
    sync.updatePassword.mockResolvedValue(undefined);
    render(<AccountPage />);
    type(/^New password/, 'brand-new-pass');
    fireEvent.click(screen.getByRole('button', { name: 'Save new password' }));
    expect(sync.updatePassword).toHaveBeenCalledWith('brand-new-pass');
  });

  it('shows the display name and lets the user change it', async () => {
    sync.email = 'me@example.com';
    sync.displayName = 'Mei';
    sync.updateDisplayName.mockResolvedValue(undefined);
    render(<AccountPage />);
    expect(screen.getByText('Mei', { selector: 'h1' })).toBeInTheDocument();
    expect(screen.getByText('Joined December 2026')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Change display name'));
    expect(screen.getByLabelText('Display name')).toHaveValue('Mei');
    type('Display name', ' Mei Lin ');
    fireEvent.click(screen.getByText('Save name'));
    expect(await screen.findByLabelText('Change display name')).toBeInTheDocument();
    expect(sync.updateDisplayName).toHaveBeenCalledWith('Mei Lin');
  });

  it('changes the picture and cover with the pens', () => {
    sync.email = 'me@example.com';
    render(<AccountPage />);
    fireEvent.click(screen.getByLabelText('Change picture'));
    expect(screen.getByLabelText('First letter of your name')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByLabelText('Panda'));
    expect(progress.updateSettings).toHaveBeenCalledWith({ avatar: 'panda' });
    fireEvent.click(screen.getByLabelText('Change cover'));
    fireEvent.click(screen.getByLabelText('Lanterns'));
    expect(progress.updateSettings).toHaveBeenCalledWith({ cover: 'lanterns' });
    expect(screen.getByLabelText('Upload a photo')).toHaveAttribute('type', 'file');
  });

  it('shows the account and lets a logged-in user change their password', async () => {
    sync.email = 'me@example.com';
    sync.updatePassword.mockResolvedValue(undefined);
    render(<AccountSettings />);
    expect(screen.getByText('me@example.com')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Change password' }));
    type(/^New password/, 'another-pass');
    fireEvent.click(screen.getByRole('button', { name: 'Save password' }));
    expect(await screen.findByText('Password updated.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Change password' })).toHaveFocus();
  });

  it('shows the password only when asked', () => {
    render(<AccountPage />);
    const input = screen.getByLabelText(/^Password/);
    expect(input).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(input).toHaveAttribute('type', 'text');
  });
});

describe('authMessage', () => {
  it('rewrites common Supabase errors', () => {
    expect(authMessage(new Error('Email not confirmed'))).toMatch(/Confirm your email/);
    expect(authMessage(new Error('User already registered'))).toMatch(/already exists/);
    expect(authMessage(new Error('Failed to fetch'))).toMatch(/connection/);
  });

  it('asks before adding guest progress', () => {
    sync.email = 'me@example.com';
    sync.guest = { words: 1, decks: 2 };
    render(<AccountPage />);
    expect(screen.getByText(/1 word and 2 custom decks studied/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Not mine' }));
    expect(sync.keepGuestSeparate).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Add to my account' }));
    expect(sync.addGuestProgress).toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('Progress added');
  });

  it('deletes the account only after the word is typed', () => {
    sync.email = 'me@example.com';
    sync.deleteAccount.mockResolvedValue(undefined);
    render(<AccountSettings />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete account…' }));
    const confirm = screen.getByRole('button', { name: 'Delete my account' });
    expect(confirm).toBeDisabled();
    type('Type DELETE to confirm', 'DELETE');
    fireEvent.click(confirm);
    expect(sync.deleteAccount).toHaveBeenCalledOnce();
  });
});
