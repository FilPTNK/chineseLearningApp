import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { t } from '../lib/i18n';
import { Loading } from '../components/Loading';
import { REVIEW_SIZE, ReviewRound } from '../components/ReviewRound';
import { loadCards } from '../lib/chineseCourse';
import { buildCourseReview } from '../lib/courseQuiz';
import type { Question } from '../lib/hangulQuiz';
import { courseCards } from '../lib/language';
import { useVoice } from '../lib/speech';
import { shuffle } from '../lib/random';
import { buildQueue } from '../lib/srs';
import { CHECKPOINT_SIZE, endOfDay } from '../lib/studyPlan';
import { useProgress } from '../state/ProgressContext';

/**
 * Reviews the words and patterns of the Chinese lessons. Characters to write are reviewed in Practice. From the study
 * plan it takes everything due today (`?plan=1`), or a mix of all that was learned (`?plan=checkpoint`).
 */
export default function LessonReviewPage() {
  const { state, logStudy } = useProgress();
  const [params] = useSearchParams();
  const plan = params.get('plan');
  const checkpoint = plan === 'checkpoint';
  const voice = useVoice('zh');
  const cards = courseCards(state.srs);
  const queue = (ahead: boolean) =>
    checkpoint
      ? shuffle(Object.keys(cards), Math.random).slice(0, CHECKPOINT_SIZE)
      : buildQueue(cards, plan ? endOfDay(Date.now()) : Date.now(), { size: REVIEW_SIZE, includeNotDue: ahead });

  const [ids, setIds] = useState<string[]>(() => queue(false));
  const [round, setRound] = useState(0);
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [failed, setFailed] = useState(false);

  // Built once per round: answering changes the cards, which must not reshuffle the quiz.
  useEffect(() => {
    let active = true;
    setQuestions(null);
    setFailed(false);
    loadCards(ids).then(
      (course) => active && setQuestions(buildCourseReview(course, ids, { listen: voice, learned: (id) => Boolean(cards[id]) })),
      () => active && setFailed(true),
    );
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round]);

  if (!questions) {
    if (!failed) return <Loading label={t('Loading review…')} />;
    return (
      <section className="page quiz-page">
        <p role="alert">{t('Your review couldn’t be loaded. Check your connection and try again.')}</p>
        <button className="btn btn-primary" onClick={() => setRound((r) => r + 1)}>
          {t('Try again')}
        </button>
      </section>
    );
  }

  return (
    <ReviewRound
      language="zh"
      questions={questions}
      hasCards={Object.keys(cards).length > 0}
      emptyHint={t('Finish a lesson to add its words and pattern to your review deck.')}
      exitTo={plan ? '/zh/plan' : '/zh/lessons'}
      checkpoint={checkpoint}
      onDone={(r) => logStudy({ kind: checkpoint ? 'checkpoint' : 'review', words: r.total, score: (r.correct / r.total) * 100 })}
      round={round}
      onStart={(ahead) => {
        setIds(queue(ahead));
        setRound((r) => r + 1);
      }}
    />
  );
}
