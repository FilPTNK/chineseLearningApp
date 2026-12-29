import { addGuest, clearGuest, guestProgressFor, keepGuestSeparate } from '../lib/guestProgress';
import { createInitialState, loadState, saveState, type AppState } from '../lib/storage';

const card = (lastReviewed: number | null) => ({ box: 2, nextDue: 50, lastReviewed, reviews: 1, lapses: 0 });
const guest = (patch: Partial<AppState> = {}): AppState => ({ ...createInitialState(), srs: { 你好: card(100) }, ...patch });
const account = (patch: Partial<AppState> = {}): AppState => ({ ...createInitialState(), syncedUserId: 'me', ...patch });

beforeEach(() => localStorage.clear());

it('offers guest progress once, and again only after more study', () => {
  expect(guestProgressFor('me')).toBeNull();
  saveState(guest());
  expect(guestProgressFor('me')?.srs).toHaveProperty('你好');
  keepGuestSeparate('me');
  expect(guestProgressFor('me')).toBeNull();
  expect(guestProgressFor('someone-else')).not.toBeNull();
  saveState(guest({ srs: { 你好: card(100), 再见: card(200) } }));
  expect(guestProgressFor('me')).not.toBeNull();
});

it('adds guest words without losing the account’s newer reviews, owner or settings', () => {
  const mine = account({ srs: { 你好: card(900), 谢谢: card(5) }, settingsUpdatedAt: 10, resetAt: 1 });
  mine.settings.dailyGoal = 30;
  const merged = addGuest(mine, guest({ srs: { 你好: card(100), 再见: card(200) }, settingsUpdatedAt: 999 }));
  expect(Object.keys(merged.srs).sort()).toEqual(['你好', '再见', '谢谢'].sort());
  expect(merged.srs.你好.lastReviewed).toBe(900);
  expect(merged).toMatchObject({ syncedUserId: 'me', resetAt: 1, settings: { dailyGoal: 30 } });
});

it('never lets a guest reset erase the account', () => {
  const merged = addGuest(account({ srs: { 谢谢: card(5) } }), guest({ resetAt: 5000 }));
  expect(merged.srs).toHaveProperty('谢谢');
  expect(merged.resetAt).toBe(0);
});

it('empties the guest copy, even when an old save exists', () => {
  localStorage.setItem('hanzi-trainer:v1', JSON.stringify(guest()));
  expect(loadState().srs).toHaveProperty('你好');
  clearGuest();
  expect(loadState().srs).toEqual({});
});
