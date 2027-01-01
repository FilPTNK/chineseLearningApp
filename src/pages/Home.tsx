import { Link } from 'react-router-dom';
import { t } from '../lib/i18n';
import { Dashboard, TodayPlan } from '../components/Dashboard';
import { GoalCard, greeting, Tiles } from '../components/HomeParts';
import { Icon } from '../components/Icon';
import { DailyQuests, RewardBar } from '../components/Rewards';
import { CHINESE_OUTLINE } from '../lib/chineseCourse';
import { lessonLabel, unitOfLesson } from '../lib/course';
import { courseCards, writingCards } from '../lib/language';
import { lessonUpNext, partProgress } from '../lib/lessonParts';
import { isDue } from '../lib/srs';
import { dayKey } from '../lib/streak';
import { CHINESE_VOCAB, LESSONS, levelName } from '../lib/vocab';
import { learnedWords } from '../lib/vocabSource';
import type { Lesson } from '../lib/types';
import { useProgress } from '../state/ProgressContext';
import { useGame } from '../state/useGame';
import { useSync } from '../sync/SyncProvider';

/** Chinese home: the next lesson, today's goal, a few numbers and the progress charts. */
export function HomePage() {
  const { state } = useProgress();
  const sync = useSync();
  const { streak } = useGame();
  const now = new Date();
  const srs = writingCards(state.srs);
  const cards = Object.values(srs);
  const due = cards.filter((c) => isDue(c, now.getTime())).length;
  const doneCount = (lesson: Lesson) => learnedWords(srs, lesson);
  const nextLesson = LESSONS.find((l) => doneCount(l) < l.wordIds.length);
  const course = courseCards(state.srs);
  const courseDue = Object.values(course).filter((c) => isDue(c, now.getTime())).length;
  const courseNext = lessonUpNext(CHINESE_OUTLINE.units, state);
  const courseParts = courseNext && partProgress(state, unitOfLesson(CHINESE_OUTLINE, courseNext).level, courseNext);
  const today = state.activity[dayKey(now)] ?? 0;
  const goal = state.settings.dailyGoal;
  const isNew = cards.length === 0;

  return (
    <section className="page home">
      <header className="hello">
        <div>
          <p className="hello__eyebrow">{greeting(now)}</p>
          <h1>{isNew ? t('Learn to write Chinese, stroke by stroke') : due > 0 ? t('Time for a quick review') : t('Keep your streak going')}</h1>
          {isNew && (
            <p className="hello__lead">
              {t('Follow the HSK lessons from your first character to HSK 9. Watch each stroke, then write it yourself.')}
            </p>
          )}
        </div>
        <RewardBar />
      </header>

      <TodayPlan language="zh" />

      <div className="grid-top">
        {nextLesson ? (
          <article className="card continue">
            <Tiles chars={[...nextLesson.wordIds.join('')]} lang="zh-Hans" />
            <div className="continue__body">
              <p className="eyebrow">
                {t('{0} · Lesson {1}', levelName(nextLesson.hsk), nextLesson.number)}
              </p>
              <h2>{doneCount(nextLesson) > 0 ? t('Continue your lesson') : isNew ? t('Your first lesson') : t('Next lesson')}</h2>
              <p className="muted" lang="zh-Hans">
                {nextLesson.wordIds.slice(0, 5).join(' ')}
              </p>
              <span
                className="progress"
                role="progressbar"
                aria-label={t('Lesson progress')}
                aria-valuemin={0}
                aria-valuemax={nextLesson.wordIds.length}
                aria-valuenow={doneCount(nextLesson)}
              >
                <span className="progress__bar" style={{ width: `${(doneCount(nextLesson) / nextLesson.wordIds.length) * 100}%` }} />
              </span>
              <p className="muted small">
                {t('{0} of {1} words', doneCount(nextLesson), nextLesson.wordIds.length)}
              </p>
              <Link to={`/zh/dictionary/${nextLesson.id}`} className="btn btn-primary btn-large">
                {isNew ? t('Start lesson {0}', nextLesson.number) : t('Continue lesson')}
                <Icon name="arrow" />
              </Link>
            </div>
          </article>
        ) : (
          <article className="card continue">
            <div className="continue__body">
              <h2>{t('Every lesson done')}</h2>
              <p className="muted">{t('You have learned every HSK word. Keep them fresh with reviews.')}</p>
            </div>
          </article>
        )}
        <GoalCard today={today} goal={goal} streak={streak.current} best={streak.best} />
      </div>

      <div className="stats">
        <Link to="/zh/practice" className="card stat">
          <b>{due}</b>
          {t('Due for review')}
        </Link>
        <Link to="/zh/flashcards" className="card stat">
          <b>{cards.length}</b>
          {t('Words learned')}
        </Link>
        <Link to="/zh/dictionary" className="card stat">
          <b>{LESSONS.filter((l) => doneCount(l) >= l.wordIds.length).length}</b>
          {t('Lessons finished')}
        </Link>
      </div>

      <DailyQuests more />

      <div className="section-head">
        <h2>{t('Speak and read')}</h2>
        <Link to="/zh/lessons">{t('All lessons')}</Link>
      </div>
      <ul className="units units--wide">
        {courseNext && (
          <li>
            <Link to={`/zh/lessons/${courseNext.slug}`} className="card unit is-current">
              <span className="unit__glyph unit__glyph--long" aria-hidden="true">
                {CHINESE_OUTLINE.lessons.indexOf(courseNext) + 1}
              </span>
              <div className="unit__body">
                <h3>{courseNext.title}</h3>
                <p>{unitOfLesson(CHINESE_OUTLINE, courseNext).level} · {lessonLabel(CHINESE_OUTLINE, courseNext)}</p>
                {courseParts && courseParts.done > 0 && (
                  <p>
                    {t('{0} of {1} parts done', courseParts.done, courseParts.total)}
                  </p>
                )}
              </div>
              <span className="pill">{t('Up next')}</span>
            </Link>
          </li>
        )}
        {courseDue > 0 && (
          <li>
            <Link to="/zh/review" className="card unit">
              <span className="unit__glyph unit__glyph--long" aria-hidden="true">
                {courseDue}
              </span>
              <div className="unit__body">
                <h3>{t('Review your lessons')}</h3>
                <p>{t('Words and patterns that are due')}</p>
              </div>
            </Link>
          </li>
        )}
        <li>
          <Link to="/zh/sounds" className="card unit">
            <span className="unit__glyph" aria-hidden="true">
              <Icon name="sound" />
            </span>
            <div className="unit__body">
              <h3>{t('Practise sounds')}</h3>
              <p>{t('Tell tones and similar sounds apart by ear')}</p>
            </div>
          </Link>
        </li>
      </ul>

      {sync.enabled && sync.status === 'signed-out' && Object.keys(state.srs).length > 0 && (
        <p className="hint">
          {t('Your progress is saved in this browser only. {0} to keep it safe and use it on other devices.', <Link to="/account">{t('Log in or create an account')}</Link>)}
        </p>
      )}

      <div className="section-head">
        <h2>{t('Your progress')}</h2>
      </div>
      {isNew ? <p className="dash-empty">{t('Finish your first lesson to see your progress charts here.')}</p> : <Dashboard cards={srs} vocab={CHINESE_VOCAB} levels={CHINESE_VOCAB.levels} levelsTitle={t('HSK levels')} />}
    </section>
  );
}
