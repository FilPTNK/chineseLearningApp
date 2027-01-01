import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, type ReactNode } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { t } from './lib/i18n';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Icon, type IconName } from './components/Icon';
import { Loading } from './components/Loading';
import { Logo } from './components/Logo';
import { APP_NAME } from './lib/brand';
import { courseCards, forLanguage, LANGUAGE_INFO, LANGUAGES, languageOfPath, setLastLanguage, useLastLanguage, writingCards, type Language } from './lib/language';
import { isDue, type Card } from './lib/srs';
import { toCollect } from './lib/rewards';
import { useSplashDone } from './lib/splash';
import { refreshThemeColor, toggleTheme, useTheme } from './lib/theme';
import { AboutPage } from './pages/About';
import { AccountPage } from './pages/Account';
import { DictionaryPage } from './pages/Dictionary';
import { DeckEditorPage } from './pages/DeckEditor';
import { FlashcardsPage } from './pages/Flashcards';
import { HomePage } from './pages/Home';
import { PrivacyPage, TermsPage } from './pages/Legal';
import { PracticePage } from './pages/Practice';
import { SettingsPage } from './pages/Settings';
import { WelcomePage } from './pages/Welcome';
import { useProgress } from './state/ProgressContext';
import { useSync } from './sync/SyncProvider';

const LessonsPage = lazy(() => import('./pages/Lessons'));
const ChineseLessonPage = lazy(() => import('./pages/ChineseLesson'));
const SoundsPage = lazy(() => import('./pages/Sounds'));
const SoundRoundPage = lazy(() => import('./pages/Sounds').then((module) => ({ default: module.SoundRoundPage })));
const LessonReviewPage = lazy(() => import('./pages/LessonReview'));
const RewardsPage = lazy(() => import('./pages/Rewards'));
const StudyPlanPage = lazy(() => import('./pages/StudyPlan'));
const StudyPlanSettingsPage = lazy(() => import('./pages/StudyPlanSettings'));
const LessonPage = lazy(() => import('./pages/Lesson').then((module) => ({ default: module.LessonPage })));
const KoreanHomePage = lazy(() => import('./pages/korean/KoreanHome').then((module) => ({ default: module.KoreanHomePage })));
const KoreanLessonsPage = lazy(() => import('./pages/korean/KoreanLessons'));
const KoreanUnitPage = lazy(() => import('./pages/korean/KoreanUnit'));
const KoreanReviewPage = lazy(() => import('./pages/korean/KoreanReview'));
const KoreanDictionaryPage = lazy(() => import('./pages/korean/KoreanDictionary'));
const KoreanPracticePage = lazy(() => import('./pages/korean/KoreanPractice'));
const KoreanWordsPage = lazy(() => import('./pages/korean/KoreanWords'));
const KoreanFlashcardsPage = lazy(() => import('./pages/korean/KoreanFlashcards'));

interface Destination {
  path: string;
  label: string;
  icon: IconName;
  end?: boolean;
  /** Shows the number of these cards that are due for review, or of rewards to collect. */
  due?: 'writing' | 'course' | 'ko' | 'rewards';
  /** Only in the bottom bar on phones: beside it, the logo of the rail does the same. */
  narrow?: boolean;
  /** Left out of the bottom bar on phones, which holds five. Home links to it there. */
  wide?: boolean;
  /** Other pages that belong to this destination, so it stays highlighted there. */
  also?: string[];
}

const REWARDS: Destination = { path: '/rewards', label: t('Rewards'), icon: 'trophy', due: 'rewards' };

const NAV: Record<Language, Destination[]> = {
  zh: [
    { path: '/zh', label: t('Home'), icon: 'home', end: true, narrow: true },
    { path: '/zh/plan', label: t('Plan'), icon: 'calendar', wide: true },
    { path: '/zh/lessons', label: t('Lessons'), icon: 'book', due: 'course', also: ['/zh/review', '/zh/sounds'] },
    { path: '/zh/dictionary', label: t('Dictionary'), icon: 'search', due: 'writing', also: ['/zh/practice'] },
    { path: '/zh/flashcards', label: t('Flashcards'), icon: 'cards' },
    REWARDS,
  ],
  ko: [
    { path: '/ko', label: t('Home'), icon: 'home', end: true, narrow: true },
    { path: '/ko/plan', label: t('Plan'), icon: 'calendar', wide: true },
    { path: '/ko/lessons', label: t('Lessons'), icon: 'book', due: 'ko', also: ['/ko/review'] },
    { path: '/ko/dictionary', label: t('Dictionary'), icon: 'search', also: ['/ko/practice'] },
    { path: '/ko/flashcards', label: t('Flashcards'), icon: 'cards' },
    REWARDS,
  ],
};

/** Chinese pages lived at the root before the app learned Korean; old links and bookmarks still work. */
const LEGACY_PATHS = ['/lessons', '/lessons/*', '/radicals', '/skills', '/practice', '/flashcards', '/flashcards/*'];

function LegacyRedirect() {
  const { pathname, search } = useLocation();
  // The HSK lessons that used to live at /lessons are now in the Dictionary.
  const path = pathname.replace(/^\/lessons/, '/dictionary');
  return <Navigate to={`/zh${path}${search}`} replace />;
}

function DictionaryRedirect() {
  const { pathname, search } = useLocation();
  if (pathname.includes('/vocabulary')) return <Navigate to={`${pathname.replace('/vocabulary', '/dictionary')}${search}`} replace />;
  const q = new URLSearchParams(search).get('q');
  return <Navigate to={`/zh/dictionary?hsk=radicals${q ? `&q=${encodeURIComponent(q)}` : ''}`} replace />;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

/** Sun/moon button that flips between light and dark. */
function ThemeToggle() {
  const dark = useTheme() === 'dark';
  const label = dark ? t('Switch to light mode') : t('Switch to dark mode');
  return (
    <button type="button" className="theme-toggle" onClick={toggleTheme} aria-label={label} title={label}>
      {/* Shows the mode you'd switch to: a sun at night, a crescent moon by day. */}
      <Icon name={dark ? 'sun' : 'moon'} />
    </button>
  );
}

function LanguageSwitch({ current }: { current: Language }) {
  return (
    <nav className="lang-switch" aria-label={t('Choose a language')}>
      {LANGUAGES.map((lang) => {
        const info = LANGUAGE_INFO[lang];
        return (
          <Link key={lang} to={`/${lang}`} aria-current={lang === current ? 'true' : undefined} title={info.name}>
            <span className="lang-switch__glyph" lang={info.lang} aria-hidden="true">
              {info.glyph}
            </span>
            <span className="lang-switch__label">{info.name}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function Lazy({ children, label }: { children: ReactNode; label: string }) {
  return <Suspense fallback={<Loading label={t('Loading {0}…', label)} />}>{children}</Suspense>;
}

/** The first visit shows the language picker; after that the root opens the language used last. */
function RootRoute() {
  const last = useLastLanguage();
  return last ? <Navigate to={`/${last}`} replace /> : <WelcomePage />;
}

export function App() {
  useSplashDone();
  const { state } = useProgress();
  const sync = useSync();
  const { pathname } = useLocation();
  const last = useLastLanguage();
  const pathLanguage = languageOfPath(pathname);
  // Shared pages (settings, account, about) keep the skin of the language used last.
  const language: Language = pathLanguage ?? last ?? 'zh';
  // They keep its navigation too. Only the language picker, before any language is chosen, has none.
  const showNav = (pathLanguage ?? last) !== null;
  // Course lessons and quizzes are full screen; the page has its own close button.
  const immersive = /^\/(?:ko|zh)\/(lessons\/[^/]+|sounds\/[^/]+|review)$/.test(pathname);

  // Before children paint: the writing canvas reads its colors from the active skin.
  useLayoutEffect(() => {
    document.documentElement.dataset.lang = language;
    refreshThemeColor();
  }, [language]);
  useEffect(() => {
    if (pathLanguage) setLastLanguage(pathLanguage);
  }, [pathLanguage]);

  const now = Date.now();
  const countDue = (cards: Record<string, Card>) => Object.values(cards).filter((c) => isDue(c, now)).length;
  const { srs, lessons, activity } = state;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only these parts of the state matter
  const rewards = useMemo(() => toCollect(state, new Date()), [srs, lessons, activity]);
  const dueCounts = {
    rewards,
    writing: countDue(writingCards(state.srs)),
    course: countDue(courseCards(state.srs)),
    ko: countDue(forLanguage(state.srs, 'ko')),
  };

  return (
    <div className={`app app--${language}${immersive ? ' is-immersive' : ''}`}>
      <ScrollToTop />
      <header className="topbar">
        <Link to={showNav ? `/${language}` : '/'} className="brand" title={showNav ? t('Home') : undefined} aria-current={showNav && pathname === `/${language}` ? 'page' : undefined}>
          <span className="brand__seal">
            <Logo />
          </span>
          <span className="brand__name">{APP_NAME}</span>
        </Link>
        {showNav && (
          <nav className="nav" aria-label={t('Learning')}>
            {NAV[language].map(({ path, label, icon, end, due: deck, also, wide, narrow }) => {
              const due = deck ? dueCounts[deck] : 0;
              const content = (
                <>
                  <Icon name={icon} />
                  {label}
                  {due > 0 && <span className="badge">{due}</span>}
                </>
              );
              // A page that belongs to this destination (Practice under Dictionary) highlights it too.
              return also?.includes(pathname) ? (
                <Link key={path} to={path} className="active" aria-current="page">
                  {content}
                </Link>
              ) : (
                <NavLink key={path} to={path} end={end} className={({ isActive }) => [isActive && 'active', wide && 'is-wide', narrow && 'is-narrow'].filter(Boolean).join(' ')}>
                  {content}
                </NavLink>
              );
            })}
          </nav>
        )}
        <div className="topbar__end">
          {showNav && <LanguageSwitch current={language} />}
          <nav className="topbar__tools" aria-label={t('Personal')}>
            <ThemeToggle />
            <NavLink to="/settings" className="topbar__link topbar__link--icon" aria-label={t('Settings')} title={t('Settings')}>
              <Icon name="gear" />
            </NavLink>
            {sync.enabled && (
              <NavLink
                to="/account"
                className="topbar__link topbar__account"
                aria-label={sync.email ? t('Account') : t('Log in')}
                title={sync.displayName ?? sync.email ?? t('Log in')}
              >
                <Icon name="user" />
              </NavLink>
            )}
          </nav>
        </div>
      </header>
      <main>
        <ErrorBoundary>
          <Routes>
            <Route path="/" element={<RootRoute />} />

            <Route path="/zh" element={<HomePage />} />
            <Route path="/zh/lessons" element={<Lazy label={t('lessons')}><LessonsPage /></Lazy>} />
            <Route path="/zh/lessons/:slug" element={<Lazy label={t('lesson')}><ChineseLessonPage /></Lazy>} />
            <Route path="/zh/plan" element={<Lazy label={t('your plan')}><StudyPlanPage key="zh" language="zh" /></Lazy>} />
            <Route path="/zh/plan/settings" element={<Lazy label={t('your plan')}><StudyPlanSettingsPage key="zh" language="zh" /></Lazy>} />
            <Route path="/zh/review" element={<Lazy label={t('review')}><LessonReviewPage /></Lazy>} />
            <Route path="/zh/sounds" element={<Lazy label={t('sounds')}><SoundsPage /></Lazy>} />
            <Route path="/zh/sounds/:set" element={<Lazy label={t('sounds')}><SoundRoundPage /></Lazy>} />
            <Route path="/zh/dictionary/:lessonId" element={<Lazy label={t('lesson')}><LessonPage /></Lazy>} />
            <Route path="/zh/dictionary" element={<DictionaryPage />} />
            {/* Vocabulary and Radicals became the Dictionary. */}
            <Route path="/zh/vocabulary/*" element={<DictionaryRedirect />} />
            <Route path="/zh/radicals" element={<DictionaryRedirect />} />
            {/* The Skills page was removed; send old links home. */}
            <Route path="/zh/skills" element={<Navigate to="/zh" replace />} />
            <Route path="/zh/practice" element={<PracticePage />} />
            <Route path="/zh/flashcards" element={<FlashcardsPage />} />
            <Route path="/zh/flashcards/decks/new" element={<DeckEditorPage />} />
            <Route path="/zh/flashcards/decks/:deckId" element={<DeckEditorPage />} />

            <Route path="/ko" element={<Lazy label={t('home page')}><KoreanHomePage /></Lazy>} />
            <Route path="/ko/lessons" element={<Lazy label={t('lessons')}><KoreanLessonsPage /></Lazy>} />
            <Route path="/ko/lessons/:slug" element={<Lazy label={t('lesson')}><KoreanUnitPage /></Lazy>} />
            <Route path="/ko/review" element={<Lazy label={t('review')}><KoreanReviewPage /></Lazy>} />
            <Route path="/ko/plan" element={<Lazy label={t('your plan')}><StudyPlanPage key="ko" language="ko" /></Lazy>} />
            <Route path="/ko/plan/settings" element={<Lazy label={t('your plan')}><StudyPlanSettingsPage key="ko" language="ko" /></Lazy>} />
            <Route path="/ko/practice" element={<Lazy label={t('practice')}><KoreanPracticePage /></Lazy>} />
            <Route path="/ko/dictionary" element={<Lazy label={t('dictionary')}><KoreanDictionaryPage /></Lazy>} />
            <Route path="/ko/vocabulary/*" element={<DictionaryRedirect />} />
            <Route path="/ko/dictionary/:lessonId" element={<Lazy label={t('words')}><KoreanWordsPage /></Lazy>} />
            <Route path="/ko/flashcards/*" element={<Lazy label={t('flashcards')}><KoreanFlashcardsPage /></Lazy>} />
            {/* The chart is now the first tab of the Dictionary. */}
            <Route path="/ko/chart" element={<Navigate to="/ko/dictionary" replace />} />

            <Route path="/rewards" element={<Lazy label={t('rewards')}><RewardsPage /></Lazy>} />
            <Route path="/rewards/:tab" element={<Lazy label={t('rewards')}><RewardsPage /></Lazy>} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/settings/:section" element={<SettingsPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            {LEGACY_PATHS.map((path) => (
              <Route key={path} path={path} element={<LegacyRedirect />} />
            ))}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ErrorBoundary>
      </main>
      <footer className="footer">
        <Link to="/about">{t('About & credits')}</Link>
        <Link to="/privacy">{t('Privacy')}</Link>
        <Link to="/terms">{t('Terms')}</Link>
      </footer>
    </div>
  );
}
