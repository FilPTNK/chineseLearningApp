/** The arithmetic behind the scroll-built Great Wall (components/useWallScroll.ts). */
export const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
/** Where v sits between a and b, 0 to 1. */
export const range = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);

/** How far down the screen the wall is being built. */
const FRONT = 0.9;
/** Scroll distance over which a tower rises once the wall reaches it. */
const RISE = 260;

/**
 * How far down the page the wall is built. Near the end of the page it runs ahead, so the last towers are
 * finished even though they can't be scrolled any higher.
 */
export function builtTo(scroll: number, viewport: number, page: number): number {
  const left = Math.max(0, page - viewport - scroll);
  return scroll + lerp(viewport + RISE * 2, viewport * FRONT, range(left, 0, 400));
}

/** The fastest the wall is built, in pixels a second. Lower is slower. */
const SPEED = 220;
/** Over the last stretch it slows down: the time, in ms, to close most of what is left. */
const SETTLE = 350;
/** The furthest the building may trail behind the scroll, in screens, so there is always wall to look at. */
const TRAIL = 0.5;

/**
 * The scroll position the wall is drawn for, `ms` later. It trails the real one, so a quick flick still builds the
 * wall at a pace the eye can follow.
 */
export function follow(seen: number, scroll: number, viewport: number, ms: number): number {
  const from = clamp(seen, scroll - viewport * TRAIL, scroll + viewport * TRAIL);
  const most = (SPEED * ms) / 1000;
  const next = from + clamp((scroll - from) * (1 - Math.exp(-ms / SETTLE)), -most, most);
  return Math.abs(scroll - next) < 0.5 ? scroll : next;
}

/** 0 while a tower is only a slab on the ground, 1 when it stands. */
export const risen = (built: number, y: number) => smooth(range(built, y, y + RISE));

/** Seen from above, tops drift away from the middle of the screen. -1 at the top edge, 1 at the bottom. */
export const drift = (y: number, scroll: number, viewport: number) => clamp(((y - scroll) / viewport) * 2 - 1, -1, 1);

/**
 * Where the wall is, 0 to 1 across the lane, `row` rows below the start of a unit. Towers stand at 0.5, 1.5…
 * and the wall swings between them on the same curve that GreatWall draws.
 */
export function wallAt(row: number, lanes: number[]): number {
  const at = row - 0.5;
  const i = Math.floor(at);
  if (i < 0) return lanes[0];
  if (i >= lanes.length - 1) return lanes[lanes.length - 1];
  // The curve's height is 1.5t(1 - t) + t³ and always grows, so halving finds t.
  let low = 0;
  let high = 1;
  for (let n = 0; n < 16; n++) {
    const t = (low + high) / 2;
    if (1.5 * t * (1 - t) + t ** 3 < at - i) low = t;
    else high = t;
  }
  return lerp(lanes[i], lanes[i + 1], smooth(low));
}
