import logo from '../lib/logo.json';
import { useSplashHold } from '../lib/splash';

/** Greetings that circle the globe. */
const HELLOS = [
  { text: '你好', lang: 'zh-Hans' },
  { text: 'Hello', lang: 'en' },
  { text: '안녕', lang: 'ko' },
  { text: 'Xin chào', lang: 'vi' },
];

/** A turning globe with the logo inside. index.html has the same markup for the opening screen, and the styles of both. */
export function LoaderArt() {
  return (
    <div className="loader__art" aria-hidden="true">
      <svg className="loader__globe" viewBox="0 0 200 200">
        <circle cx="100" cy="100" r="70" />
        <path d="M36 72H164M30 100H170M36 128H164" />
        <ellipse cx="100" cy="100" rx="70" ry="70" />
        <ellipse cx="100" cy="100" rx="70" ry="70" />
        <ellipse cx="100" cy="100" rx="70" ry="70" />
      </svg>
      <span className="loader__logo">
        <svg viewBox={logo.viewBox} strokeWidth="4" strokeLinejoin="round">
          <path d={logo.bubble} />
          <path d={logo.left} />
          <path d={logo.right} />
        </svg>
      </span>
      <div className="loader__orbit">
        {HELLOS.map(({ text, lang }) => (
          <span key={lang}>
            <b lang={lang}>{text}</b>
          </span>
        ))}
      </div>
    </div>
  );
}

/** A page that is still loading. Appears after a moment, so quick loads don't flash. */
export function Loading({ label }: { label: string }) {
  useSplashHold();
  return (
    <section className="page loader">
      <LoaderArt />
      <p className="loader__text" role="status">
        {label}
      </p>
      <span className="loader__bar" aria-hidden="true" />
    </section>
  );
}
