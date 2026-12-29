import { mergeStates } from '../sync/merge';
import { createInitialState, loadState, saveState, type AppState } from './storage';

const KEPT = 'hanzi-trainer:guest-kept:';

const liveDeckCount = (state: AppState) => Object.values(state.decks).filter((deck) => !deck.deleted).length;

/** Changes whenever the guest studies more, so an account that said no is asked again only then. */
const signature = (guest: AppState) =>
  [
    Object.keys(guest.srs).length,
    Object.values(guest.activity).reduce((sum, count) => sum + count, 0),
    liveDeckCount(guest),
  ].join(':');

/** Progress made on this device while logged out, unless there is none or this account already said no to it. */
export function guestProgressFor(userId: string): AppState | null {
  const guest = loadState();
  if (!Object.keys(guest.srs).length && !liveDeckCount(guest)) return null;
  try {
    if (localStorage.getItem(KEPT + userId) === signature(guest)) return null;
  } catch {
    // Storage blocked: ask.
  }
  return guest;
}

/** What the guest has, for the question on the Account page. */
export const guestSummary = (guest: AppState) => ({ words: Object.keys(guest.srs).length, decks: liveDeckCount(guest) });

export function keepGuestSeparate(userId: string): void {
  try {
    localStorage.setItem(KEPT + userId, signature(loadState()));
  } catch {
    // Storage blocked: the question comes back next time.
  }
}

/**
 * The account with the guest's progress added. The account's own settings win unless it has none yet,
 * and a reset done as a guest never erases the account.
 */
export function addGuest(account: AppState, guest: AppState): AppState {
  return mergeStates(account, {
    ...guest,
    resetAt: account.resetAt,
    settingsUpdatedAt: account.settingsUpdatedAt === 0 ? guest.settingsUpdatedAt : 0,
  });
}

/** Empties the guest copy once an account holds it, so the next person on this device starts fresh. */
export const clearGuest = () => void saveState(createInitialState());
