import { useState } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../lib/i18n';
import type { Question } from '../lib/hangulQuiz';
import { LANGUAGE_INFO, type Language } from '../lib/language';
import { isTyped } from '../lib/courseQuiz';
import { useProgress } from '../state/ProgressContext';
import { FinishScreen } from './FinishScreen';
import { Loading } from './Loading';
import { QuizRunner, type QuizResult } from './QuizRunner';

/** How many cards one review round holds. */
export const REVIEW_SIZE = 15;

interface Props {
  language: Language;
  /** Null while the words are loading. */
  questions: Question[] | null;
  error?: boolean;
  hasCards: boolean;
  /** Shown when there is nothing in the review deck yet. */
  emptyHint: string;
  /** Page the close button goes to. */
  exitTo: string;
  /** Changes with every new round. */
  round: number;
  /** Starts another round; `ahead` also takes cards that are not due. */
  onStart: (ahead: boolean) => void;
  /** A checkpoint asks words before their time, which must not make them wait longer. */
  checkpoint?: boolean;
  onDone?: (result: QuizResult) => void;
}

/** A review round as a quiz, with its loading, empty and finished screens. Shared by both languages. */
export function ReviewRound({ language, questions, error, hasCards, emptyHint, exitTo, round, onStart, checkpoint = false, onDone }: Props) {
  const { recordReview } = useProgress();
  const [result, setResult] = useState<QuizResult | null>(null);
  const start = () => {
    setResult(null);
    onStart(true);
  };

  if (result) {
    const asked = questions ?? [];
    return (
      <FinishScreen
        kind="review"
        title={checkpoint ? t('Checkpoint complete') : t('Review complete')}
        score={result}
        words={asked.filter((q) => !isTyped(q)).map((q) => q.item).filter((item, i, all) => all.findIndex((other) => other.id === item.id) === i)}
        lang={LANGUAGE_INFO[language].lang}
        actions={
          <>
            <Link to={exitTo} className="btn btn-primary btn-large">
              {t('Done')}
            </Link>
            {!checkpoint && (
              <button className="btn btn-large" onClick={start}>
                {t('Keep practicing')}
              </button>
            )}
          </>
        }
      />
    );
  }

  if (!questions) {
    if (!error) return <Loading label={t('Loading words…')} />;
    return (
      <section className="page quiz-page empty-state">
        <h1>{t('Couldn’t load your words. Check your connection and try again.')}</h1>
      </section>
    );
  }

  if (questions.length === 0) {
    return (
      <section className="page quiz-page empty-state">
        <h1>{hasCards ? t('You’re all caught up') : t('Nothing to review yet')}</h1>
        <p className="muted">{hasCards ? t('Nothing is due right now. Come back later, or practice ahead of schedule.') : emptyHint}</p>
        <div className="button-row">
          {hasCards ? (
            <button className="btn btn-primary btn-large" onClick={start}>
              {t('Practice ahead')}
            </button>
          ) : (
            <Link to={`/${language}/lessons`} className="btn btn-primary btn-large">
              {t('Go to lessons')}
            </Link>
          )}
          <Link to={`/${language}`} className="btn">
            {t('Home')}
          </Link>
        </div>
      </section>
    );
  }

  return (
    <QuizRunner
      key={round}
      questions={questions}
      label={checkpoint ? t('Checkpoint') : t('Review')}
      language={language}
      exitTo={exitTo}
      onAnswer={(question, correct) => {
        if (!isTyped(question)) recordReview(question.item.id, correct, checkpoint);
      }}
      onFinish={(r) => {
        setResult(r);
        onDone?.(r);
      }}
    />
  );
}
