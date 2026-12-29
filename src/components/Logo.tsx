import logo from '../lib/logo.json';

/** The Globally mark: an open book inside a speech bubble. Colors come from `.logo` in global.css. */
export function Logo() {
  return (
    <svg className="logo" viewBox={logo.viewBox} aria-hidden="true" strokeWidth="4" strokeLinejoin="round">
      <path className="logo__bubble" d={logo.bubble} />
      <path className="logo__left" d={logo.left} />
      <path className="logo__right" d={logo.right} />
    </svg>
  );
}
