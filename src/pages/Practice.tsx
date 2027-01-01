import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { t } from '../lib/i18n';
import { FinishScreen } from '../components/FinishScreen';
import { Loading } from '../components/Loading';
import { PromptCard } from '../components/PromptCard';
import { ResultBanner } from '../components/ResultBanner';
import { WordWriter, type WordWriterHandle } from '../components/WordWriter';
import { forLanguage, LANGUAGE_INFO, writingCards } from '../lib/language';
import { vocabItem } from '../lib/vocabItem';
import { buildQueue, isPass, type Card } from '../lib/srs';
import type { LessonProgress } from '../lib/storage';
import { CHINESE_VOCAB } from '../lib/vocab';
import type { VocabSource } from '../lib/vocabSource';
import { useProgress } from '../state/ProgressContext';
import { endOfDay } from '../lib/studyPlan';
import { useWords } from '../state/useWords';
import '../styles/listening.css';

export const SESSION_SIZE = 10;
const ListeningPractice = lazy(() => import('./ListeningPractice'));

interface Result {
  mistakes: number;
  passed: boolean;
  gaveUp: boolean;
}

/** Words from lessons the user has started that aren't in the deck yet. */
function startedLessonWordIds(vocab: VocabSource, lessons: Record<string, LessonProgress>): string[] {
  // The HSK lists changed in 2026: a lesson only counts as started if one of its current words was learned in it.
  return vocab.lessons.filter((l) => lessons[l.id]?.completedWordIds.some((id) => l.wordIds.includes(id))).flatMap((l) => l.wordIds);
}

function makeQueue(vocab: VocabSource, srs: Record<string, Card>, lessons: Record<string, LessonProgress>, includeNotDue = false, plan = false) {
  // Skip cards for words no longer in the vocabulary.
  const known = Object.fromEntries(Object.entries(srs).filter(([id]) => vocab.levelOf(id) !== undefined));
  // The study plan asks for what is due today, and nothing new.
  return buildQueue(known, plan ? endOfDay(Date.now()) : Date.now(), {
    size: SESSION_SIZE,
    newWordIds: plan ? [] : startedLessonWordIds(vocab, lessons),
    includeNotDue,
  });
}

export function PracticePage() {
  const [params] = useSearchParams();
  const listening = params.get('mode') === 'listening';
  return (
    <>
      <nav className="page practice-modes" aria-label={t('Practice mode')}>
        <Link className={listening ? 'btn' : 'btn btn-primary'} aria-current={!listening ? 'page' : undefined} to="/zh/practice">{t('Handwriting')}</Link>
        <Link className={listening ? 'btn btn-primary' : 'btn'} aria-current={listening ? 'page' : undefined} to="/zh/practice?mode=listening">{t('Listening')}</Link>
      </nav>
      {listening ? (
        <Suspense fallback={<Loading label={t('Loading recordings…')} />}><ListeningPractice /></Suspense>
      ) : <WritingPractice vocab={CHINESE_VOCAB} plan={params.has('plan')} />}
    </>
  );
}

/** Due words, each written from its meaning. */
export function WritingPractice({ vocab, plan }: { vocab: VocabSource; plan: boolean }) {
  const { language } = vocab;
  const { state, recordReview, logStudy } = useProgress();
  const { settings } = state;
  const [queue, setQueue] = useState<string[]>(() => makeQueue(vocab, state.srs, state.lessons, false, plan));
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [tally, setTally] = useState({ passed: 0, failed: 0 });
  const requeued = useRef(new Set<string>());
  const writerRef = useRef<WordWriterHandle>(null);

  const { words, error } = useWords(queue, vocab);
  const wordId = queue[index];
  const word = wordId ? words?.[wordId] : undefined;

  // Cloud sync can bring in due words after the page opened; pick them up while idle.
  useEffect(() => {
    if (queue.length === 0) setQueue(makeQueue(vocab, state.srs, state.lessons, false, plan));
  }, [vocab, state.srs, state.lessons, queue.length, plan]);

  const finish = (mistakes: number, passed: boolean, gaveUp: boolean) => {
    if (!word || result) return;
    recordReview(word.id, passed);
    setTally((t) => (passed ? { ...t, passed: t.passed + 1 } : { ...t, failed: t.failed + 1 }));
    // Missed words come back once at the end of the session.
    if (!passed && !requeued.current.has(word.id)) {
      requeued.current.add(word.id);
      setQueue((q) => [...q, word.id]);
    }
    setResult({ mistakes, passed, gaveUp });
  };

  const next = () => {
    const total = tally.passed + tally.failed;
    if (index + 1 >= queue.length) logStudy({ kind: 'writing', words: total, score: (tally.passed / total) * 100 }, language);
    setResult(null);
    setIndex((i) => i + 1);
  };

  const restart = (includeNotDue: boolean) => {
    requeued.current.clear();
    setQueue(makeQueue(vocab, state.srs, state.lessons, includeNotDue, plan));
    setIndex(0);
    setResult(null);
    setTally({ passed: 0, failed: 0 });
  };

  const hasCards = Object.keys(language === 'zh' ? writingCards(state.srs) : forLanguage(state.srs, language)).length > 0;

  if (queue.length === 0) {
    return (
      <section className="page empty-state">
        <h1>{t('Nothing to review right now')}</h1>
        {hasCards ? (
          <>
            <p className="muted">{t('You’re all caught up. Come back later, or practice ahead of schedule.')}</p>
            <div className="button-row">
              <button className="btn btn-primary" onClick={() => restart(true)}>
                {t('Practice ahead')}
              </button>
              <Link to={`/${language}/dictionary`} className="btn">
                {t('Learn new words')}
              </Link>
            </div>
          </>
        ) : (
          <>
            <p className="muted">{t('Start a lesson to add words to your review deck.')}</p>
            <Link to={`/${language}/dictionary`} className="btn btn-primary">
              {t('Go to Dictionary')}
            </Link>
          </>
        )}
      </section>
    );
  }

  if (index >= queue.length) {
    const asked = [...new Set(queue)];
    return (
      <FinishScreen
        kind="writing"
        title={t('Session complete')}
        score={{ correct: asked.length - requeued.current.size, total: asked.length }}
        words={asked.flatMap((id) => (words?.[id] ? [vocabItem(words[id])] : []))}
        lang={LANGUAGE_INFO[language].lang}
        actions={
          <>
            <button className="btn btn-primary" onClick={() => restart(false)}>
              {t('Practice more')}
            </button>
            <Link to={plan ? `/${language}/plan` : `/${language}`} className="btn">
              {plan ? t('Study plan') : t('Home')}
            </Link>
          </>
        }
      />
    );
  }

  if (!word && !error) return <Loading label={t('Loading words…')} />;
  if (!word) {
    return (
      <section className="page empty-state">
        <h1>{t('Couldn’t load words')}</h1>
        <p className="muted">{t('Check your connection and try again.')}</p>
        <button className="btn btn-primary" onClick={() => window.location.reload()}>
          {t('Retry')}
        </button>
      </section>
    );
  }

  return (
    <section className="page practice">
      <header className="practice__header">
        <h1>{t('Practice')}</h1>
        <p className="muted" aria-live="polite">
          {Math.min(index + 1, queue.length)} / {queue.length}
        </p>
      </header>
      <div className="progress" aria-hidden="true">
        <div className="progress__bar" style={{ width: `${(index / queue.length) * 100}%` }} />
      </div>

      <PromptCard word={word} language={language} showHanzi={result !== null} />

      <WordWriter
        key={`${word.id}-${index}`}
        ref={writerRef}
        hanzi={word.hanzi}
        mode="quiz"
        showGrid={settings.showGrid}
        leniency={settings.leniency}
        hintAfterMisses={settings.hintAfterMisses}
        onComplete={(mistakes) => finish(mistakes, isPass(mistakes, [...word.hanzi].filter((c) => c !== ' ').length), false)}
      />

      {result ? (
        <ResultBanner passed={result.passed} mistakes={result.mistakes} gaveUp={result.gaveUp}>
          {result.gaveUp && (
            <button className="btn" onClick={() => writerRef.current?.replay()}>
              {t('↻ Replay')}
            </button>
          )}
          <button className="btn btn-primary" onClick={next} autoFocus>
            {t('Next →')}
          </button>
        </ResultBanner>
      ) : (
        <>
          <p className="hint">{language === 'ko' ? t('Write this in Hangul') : t('Draw the characters for this word')}{t(', one stroke at a time.')}</p>
          <div className="button-row">
            <button
              className="btn btn-ghost"
              onClick={() => {
                writerRef.current?.reveal();
                finish(0, false, true);
              }}
            >
              {t('Show answer')}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
