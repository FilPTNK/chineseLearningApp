import { useLayoutEffect, type RefObject } from 'react';
import type { RoadmapUnit } from '../lib/roadmap';
import { builtTo, drift, follow, risen } from '../lib/wallScroll';

/** Each course of stone follows this many pixels behind the one under it. */
const COURSE_GAP = 64;

/**
 * Builds the wall as the page scrolls. Everything is a function of the scroll
 * position, written straight to the elements, so nothing re-renders. Without it (reduced motion) the wall simply
 * stands: no clipping, and every variable defaults to "built".
 */
export function useWallScroll(ref: RefObject<HTMLDivElement | null>, units: RoadmapUnit[]) {
  // The road is rebuilt on every render; only its shape matters here.
  const shape = units.map((u) => `${u.id}:${u.stops.length}`).join();
  useLayoutEffect(() => {
    const wall = ref.current;
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!wall || !calm || typeof ResizeObserver === 'undefined') return;

    // A gate starts to rise when the wall reaches the top of its sign, a tower when it reaches the middle.
    const pieces = [...wall.querySelectorAll<HTMLElement>('.gate, .wall__stop')].map((el) => ({ el, y: 0, rise: '', lean: '', gate: el.matches('.gate') }));
    const lines = [...wall.querySelectorAll<HTMLElement>('.wall__line')].map((el) => {
      const courses = [...el.querySelectorAll<SVGElement>('.wall__course')];
      return { el, courses, top: 0, height: 0, shown: -1 };
    });
    let page = 0;
    let seen = window.scrollY;
    let frame = 0;
    let before = 0;

    const measure = () => {
      const down = window.scrollY;
      page = document.documentElement.scrollHeight;
      for (const p of pieces) {
        const r = p.el.getBoundingClientRect();
        p.y = r.top + down + r.height / 2;
      }
      for (const l of lines) {
        const r = l.el.getBoundingClientRect();
        l.top = r.top + down;
        l.height = r.height;
        l.shown = -1;
      }
    };

    const draw = () => {
      const view = window.innerHeight;
      const built = builtTo(seen, view, page);
      for (const l of lines) {
        // Set on the drawings themselves: a variable would restyle every path inside them.
        const down = Math.round(Math.min(Math.max(built - l.top, 0), l.height * 2));
        if (down === l.shown) continue;
        l.shown = down;
        l.courses.forEach((c, i) => (c.style.clipPath = `inset(-32px -80px ${Math.round(l.height) - down + i * COURSE_GAP}px)`));
      }
      for (const p of pieces) {
        // In steps too small to see (under half a pixel): restyling every tower on every frame is slow on phones.
        const rise = risen(built, p.y).toFixed(2);
        if (rise !== p.rise) p.el.style.setProperty('--rise', (p.rise = rise));
        if (p.gate) continue;
        const lean = drift(p.y, window.scrollY, view).toFixed(1);
        if (lean === p.lean) continue;
        p.el.style.setProperty('--drift', (p.lean = lean));
        // The signal fire rests while it is off the screen.
        p.el.classList.toggle('is-away', Math.abs(Number(lean)) === 1);
      }
    };

    const tick = (now: number) => {
      // The first frame after a rest has nothing to measure from; a slow frame must not leap.
      seen = follow(seen, window.scrollY, window.innerHeight, before ? Math.min(now - before, 50) : 16);
      before = now;
      draw();
      frame = seen === window.scrollY ? 0 : requestAnimationFrame(tick);
      if (!frame) before = 0;
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(tick);
    };
    const settle = () => {
      measure();
      seen = window.scrollY;
      draw();
    };

    const sizes = new ResizeObserver(settle);
    const stop = () => {
      sizes.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', settle);
      cancelAnimationFrame(frame);
      frame = 0;
      wall.classList.remove('is-live');
      for (const l of lines) {
        l.shown = -1;
        for (const c of l.courses) c.style.clipPath = '';
      }
      for (const p of pieces) {
        p.rise = p.lean = '';
        p.el.style.removeProperty('--rise');
        p.el.style.removeProperty('--drift');
        p.el.classList.remove('is-away');
      }
    };
    const start = () => {
      stop();
      if (calm.matches) return;
      wall.classList.add('is-live');
      settle();
      // The body too: something above the wall may appear or go away and push it.
      sizes.observe(wall);
      sizes.observe(document.body);
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', settle);
    };
    start();
    calm.addEventListener('change', start);
    return () => {
      calm.removeEventListener('change', start);
      stop();
    };
  }, [ref, shape]);
}
