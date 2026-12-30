import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { newDeckId } from '../lib/decks';
import { applyPart, reviewInLesson, type PartResult } from '../lib/lessonParts';
import type { Language } from '../lib/language';
import { newCard, review } from '../lib/srs';
import { createInitialState, loadState, saveState, type AppState, type Settings } from '../lib/storage';
import { addActivity } from '../lib/streak';
import { logId, logLine, PLAN_KEY, type LogEntry } from '../lib/studyPlan';

interface ProgressApi {
  state: AppState;
  /** Records a practice result for a word already in (or new to) the deck. `gentle` leaves a word that is right before its time where it is. */
  recordReview: (wordId: string, passed: boolean, gentle?: boolean) => void;
  /** Notes a finished task in the study plan, if there is one. */
  logStudy: (entry: Omit<LogEntry, 'at'>, language?: Language) => void;
  /** Adds a newly learned word to lesson progress, the review deck and daily activity. */
  completeLessonWord: (lessonId: string, wordId: string) => void;
  /** Saves a finished part of a lesson: its words, their cards and today's activity, in one update. */
  finishPart: (result: PartResult) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  /** Creates a deck (no id) or replaces an existing one's name and words; returns its id. */
  saveDeck: (deck: { name: string; wordIds: string[] }, id?: string) => string;
  deleteDeck: (id: string) => void;
  resetProgress: () => void;
  /** Replaces state wholesale (used by cloud sync). */
  replaceState: (update: (current: AppState) => AppState) => void;
}

const ProgressContext = createContext<ProgressApi | null>(null);

export function ProgressProvider({ children, userId = null }: { children: ReactNode; userId?: string | null }) {
  const [state, setState] = useState<AppState>(() => loadState(undefined, userId));

  useEffect(() => {
    saveState(state);
  }, [state]);

  const recordReview = useCallback((wordId: string, passed: boolean, gentle = false) => {
    setState((s) => {
      const now = Date.now();
      const card = s.srs[wordId] ?? newCard(now);
      return {
        ...s,
        srs: { ...s.srs, [wordId]: gentle ? reviewInLesson(card, passed, now) : review(card, passed, now) },
        activity: addActivity(s.activity, new Date(now)),
      };
    });
  }, []);

  const completeLessonWord = useCallback((lessonId: string, wordId: string) => {
    setState((s) => {
      const done = s.lessons[lessonId]?.completedWordIds ?? [];
      if (done.includes(wordId)) return s;
      const lessons = { ...s.lessons, [lessonId]: { completedWordIds: [...done, wordId] } };
      const now = Date.now();
      return {
        ...s,
        srs: s.srs[wordId] ? s.srs : { ...s.srs, [wordId]: newCard(now) },
        lessons,
        activity: addActivity(s.activity, new Date(now)),
      };
    });
  }, []);

  const logStudy = useCallback((entry: Omit<LogEntry, 'at'>, language: Language = 'zh') => {
    setState((s) => {
      if (!s.settings[PLAN_KEY[language]]) return s;
      const id = logId(language);
      const lines = s.lessons[id]?.completedWordIds ?? [];
      return { ...s, lessons: { ...s.lessons, [id]: { completedWordIds: [...lines, logLine({ ...entry, at: Date.now() })] } } };
    });
  }, []);

  const finishPart = useCallback((result: PartResult) => setState((s) => applyPart(s, result, Date.now())), []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setState((s) => ({ ...s, settings: { ...s.settings, ...patch }, settingsUpdatedAt: Date.now() }));
  }, []);

  const saveDeck = useCallback((deck: { name: string; wordIds: string[] }, id?: string) => {
    const deckId = id ?? newDeckId();
    const now = Date.now();
    setState((s) => ({
      ...s,
      decks: {
        ...s.decks,
        [deckId]: { name: deck.name, wordIds: deck.wordIds, createdAt: s.decks[deckId]?.createdAt ?? now, updatedAt: now },
      },
    }));
    return deckId;
  }, []);

  const deleteDeck = useCallback((id: string) => {
    setState((s) =>
      s.decks[id] ? { ...s, decks: { ...s.decks, [id]: { ...s.decks[id], wordIds: [], deleted: true, updatedAt: Date.now() } } } : s,
    );
  }, []);

  const resetProgress = useCallback(() => {
    setState((s) => ({
      ...createInitialState(),
      settings: s.settings,
      decks: s.decks,
      settingsUpdatedAt: s.settingsUpdatedAt,
      syncedUserId: s.syncedUserId,
      resetAt: Date.now(),
    }));
  }, []);

  const replaceState = useCallback((update: (current: AppState) => AppState) => setState(update), []);

  const api = useMemo(
    () => ({ state, recordReview, logStudy, completeLessonWord, finishPart, updateSettings, saveDeck, deleteDeck, resetProgress, replaceState }),
    [state, recordReview, logStudy, completeLessonWord, finishPart, updateSettings, saveDeck, deleteDeck, resetProgress, replaceState],
  );

  return <ProgressContext.Provider value={api}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressApi {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress must be used inside <ProgressProvider>');
  return ctx;
}
