import { useEffect } from 'react';

/**
 * The opening screen is plain HTML in index.html, so it shows before any script has loaded. It leaves once the app has
 * rendered and no page is still showing its own loading screen, so the learner sees one loading screen, not two.
 */
const MIN_MS = 700;
const MAX_WAIT_MS = 4000;
const FADE_MS = 400;

let ready = false;
let loading = 0;

function remove() {
  const splash = document.getElementById('splash');
  if (!splash || splash.classList.contains('is-gone')) return;
  splash.classList.add('is-gone');
  setTimeout(() => splash.remove(), FADE_MS);
}

/** Waits a moment first: one loading page is often followed right away by another. */
function settle() {
  setTimeout(() => ready && loading === 0 && remove(), Math.max(50, MIN_MS - performance.now()));
}

/** Call once from the app: it is on the page now. */
export function useSplashDone() {
  useEffect(() => {
    ready = true;
    settle();
    const late = setTimeout(remove, MAX_WAIT_MS);
    return () => clearTimeout(late);
  }, []);
}

/** Keeps the opening screen up while this component is loading something. */
export function useSplashHold() {
  useEffect(() => {
    loading++;
    return () => {
      loading--;
      settle();
    };
  }, []);
}
