import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Question } from '../lib/hangulQuiz';
import { LANGUAGE_INFO, type Language } from '../lib/language';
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
  const missed = useRef(new Set<string>());
  const start = () => {
    missed.current = new Set();
    setResult(null);
    onStart(true);
  };

  if (result) {
    const asked = questions ?? [];
    return (
      <FinishScreen
        kind="review"
        title={checkpoint ? 'Checkpoint complete' : 'Review complete'}
        score={result}
        words={asked.map((q) => q.item).filter((item, i, all) => all.findIndex((other) => other.id === item.id) === i)}
        missed={missed.current}
        lang={LANGUAGE_INFO[language].lang}
        actions={
          <>
            <Link to={exitTo} className="btn btn-primary btn-large">
              Done
            </Link>
            {!checkpoint && (
              <button className="btn btn-large" onClick={start}>
                Keep practicing
              </button>
            )}
          </>
        }
      />
    );
  }

  if (!questions) {
    if (!error) return <Loading label="Loading words…" />;
    return (
      <section className="page quiz-page empty-state">
        <h1>Couldn’t load your words. Check your connection and try again.</h1>
      </section>
    );
  }

  if (questions.length === 0) {
    return (
      <section className="page quiz-page empty-state">
        <h1>{hasCards ? 'You’re all caught up' : 'Nothing to review yet'}</h1>
        <p className="muted">{hasCards ? 'Nothing is due right now. Come back later, or practice ahead of schedule.' : emptyHint}</p>
        <div className="button-row">
          {hasCards ? (
            <button className="btn btn-primary btn-large" onClick={start}>
              Practice ahead
            </button>
          ) : (
            <Link to={`/${language}/lessons`} className="btn btn-primary btn-large">
              Go to lessons
            </Link>
          )}
          <Link to={`/${language}`} className="btn">
            Home
          </Link>
        </div>
      </section>
    );
  }

  return (
    <QuizRunner
      key={round}
      questions={questions}
      label={checkpoint ? 'Checkpoint' : 'Review'}
      language={language}
      exitTo={exitTo}
      onAnswer={(question, correct) => {
        if (!correct) missed.current.add(question.item.id);
        recordReview(question.item.id, correct, checkpoint);
      }}
      onFinish={(r) => {
        setResult(r);
        onDone?.(r);
      }}
    />
  );
}
