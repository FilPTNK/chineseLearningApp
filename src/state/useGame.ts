import { useMemo } from 'react';
import { boostEnds, FLAMES, gameStreak, owns, readGame, type FlameColor } from '../lib/rewards';
import { useProgress } from './ProgressContext';

/** The learner's streak, XP and pearls, worked out from saved progress. */
export function useGame() {
  const { state } = useProgress();
  const { lessons, activity, settings } = state;
  return useMemo(() => {
    const now = new Date();
    const game = readGame(lessons);
    const flame: FlameColor | undefined = FLAMES.find((color) => color === settings.flame && owns(game, `flame-${color}`));
    return { game, flame, now, streak: gameStreak(state, now, game), boost: boostEnds(game, now.getTime()) };
    // `state` changes with every answer; only these parts matter here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessons, activity, settings.flame]);
}
