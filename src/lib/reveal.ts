/** When the three results at the end of a round appear, in ms. The opening notes play first; XP stops rolling before the next one comes. */
export const ROLL_MS = 900;
export const REVEAL_AT = [750, 750 + ROLL_MS + 250, 750 + ROLL_MS + 750] as const;

export interface RollStep {
  /** ms after the number appears. */
  at: number;
  value: number;
}

/**
 * The numbers a counter flashes through before it stops on `target`: random ones with as many digits,
 * very fast at first and slower towards the end. Never the same one twice in a row; the last is `target`.
 */
export function rollSteps(target: number, random: () => number = Math.random): RollStep[] {
  const low = target < 10 ? 1 : 10 ** (String(target).length - 1);
  const high = target < 10 ? 9 : low * 10 - 1;
  const steps: RollStep[] = [];
  let last = target;
  for (let at = 0, gap = 35; at < ROLL_MS - gap; at += gap, gap *= 1.09) {
    let value = low + Math.floor(random() * (high - low + 1));
    if (value === last) value = value === high ? low : value + 1;
    steps.push({ at: Math.round(at), value });
    last = value;
  }
  // The stop must be seen: never the right number just before it.
  const end = steps[steps.length - 1];
  if (end.value === target) end.value = target === high ? low : target + 1;
  return [...steps, { at: ROLL_MS, value: target }];
}
