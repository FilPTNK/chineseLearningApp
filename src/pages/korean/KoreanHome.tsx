import { Link } from 'react-router-dom';
import { t } from '../../lib/i18n';
import { Dashboard, TodayPlan } from '../../components/Dashboard';
import { GoalCard, greeting, Tiles } from '../../components/HomeParts';
import { Icon } from '../../components/Icon';
import { DailyQuests, RewardBar } from '../../components/Rewards';
import { learnedIn, nextUnit, UnitList } from '../../components/korean/UnitList';
import { Roadmap } from '../../components/Roadmap';
import { HANGUL_UNITS } from '../../lib/hangul';
import { lessonDone, lessonLabel, unitOfLesson } from '../../lib/course';
import { COURSE_LESSONS, KOREAN_COURSE } from '../../lib/koreanCourse';
import { KOREAN_VOCAB, TOPIK_LEVELS } from '../../lib/koreanVocab';
import { forLanguage } from '../../lib/language';
import { lessonUpNext, partProgress } from '../../lib/lessonParts';
import { courseRoad } from '../../lib/roadmap';
import { isDue } from '../../lib/srs';
import { dayKey } from '../../lib/streak';
import { useProgress } from '../../state/ProgressContext';
import { useGame } from '../../state/useGame';
import { useSync } from '../../sync/SyncProvider';

/** Roughly how long a unit takes: a quick look at each item, then one or two questions on it. */
const minutesFor = (items: number) => Math.max(2, Math.round(items * 0.6));

export function KoreanHomePage() {
  const { state } = useProgress();
  const { streak } = useGame();
  const now = new Date();
  const korean = forLanguage(state.srs, 'ko');
  const cards = Object.values(korean);
  const due = cards.filter((c) => isDue(c, now.getTime())).length;
  const unit = nextUnit(state.srs);
  const unitNumber = unit ? HANGUL_UNITS.indexOf(unit) + 1 : 0;
  const learned = unit ? learnedIn(state.srs, unit) : 0;
  const finished =
    HANGUL_UNITS.filter((u) => learnedIn(state.srs, u) >= u.items.length).length +
    COURSE_LESSONS.filter((l) => lessonDone(state.srs, l)).length;
  const total = HANGUL_UNITS.length + COURSE_LESSONS.length;
  const lesson = unit ? undefined : lessonUpNext(KOREAN_COURSE.units, state);
  const currentUnit = unitOfLesson(KOREAN_COURSE, lesson ?? COURSE_LESSONS[COURSE_LESSONS.length - 1]);
  const lessonParts = lesson && partProgress(state, currentUnit.level, lesson);
  const sync = useSync();
  // Home shows only the unit being studied; the whole road is on the Lessons page.
  const currentRoad = courseRoad(KOREAN_COURSE, currentUnit.level, state).filter((u) => u.id === currentUnit.slug);
  const isNew = cards.length === 0;

  return (
    <section className="page home">
      <header className="hello">
        <div>
          <p className="hello__eyebrow">{greeting(now)}</p>
          <h1>{isNew ? t('Learn to read and write Korean') : due > 0 ? t('Time for a quick review') : t('Keep your streak going')}</h1>
          {isNew && (
            <p className="hello__lead">
              {t('Start with the alphabet. In {0} short units you go from single letters to reading real words.', HANGUL_UNITS.length)}
            </p>
          )}
        </div>
        <RewardBar />
      </header>

      <TodayPlan language="ko" />

      <div className="grid-top">
        {unit ? (
          <article className="card continue">
            <Tiles chars={unit.items.map((i) => i.text)} lang="ko" />
            <div className="continue__body">
              <p className="eyebrow">{t('Hangul · Unit {0}', unitNumber)}</p>
              <h2>{unit.title}</h2>
              <span
                className="progress"
                role="progressbar"
                aria-label={t('Unit progress')}
                aria-valuemin={0}
                aria-valuemax={unit.items.length}
                aria-valuenow={learned}
              >
                <span className="progress__bar" style={{ width: `${(learned / unit.items.length) * 100}%` }} />
              </span>
              <p className="muted small">
                {t('{0} of {1} learned · about {2} minutes', learned, unit.items.length, minutesFor(unit.items.length - learned))}
              </p>
              <Link to={`/ko/lessons/${unit.slug}`} className="btn btn-primary btn-large">
                {learned > 0 ? t('Continue unit') : unitNumber === 1 ? t('Start the first unit') : t('Start unit')}
                <Icon name="arrow" />
              </Link>
            </div>
          </article>
        ) : lesson ? (
          <article className="card continue">
            <Tiles chars={[...lesson.words.map((w) => w.text).filter((ko) => [...ko].length <= 2), '한', '국', '어'].slice(0, 3)} lang="ko" />
            <div className="continue__body">
              <p className="eyebrow">{currentUnit.level} · {lessonLabel(KOREAN_COURSE, lesson)}</p>
              <h2>{lesson.title}</h2>
              <p className="muted small" lang="ko">
                {lesson.pattern}
              </p>
              {lessonParts && (
                <>
                  <span className="progress" role="progressbar" aria-label={t('Lesson progress')} aria-valuemin={0} aria-valuemax={lessonParts.total} aria-valuenow={lessonParts.done}>
                    <span className="progress__bar" style={{ width: `${(lessonParts.done / lessonParts.total) * 100}%` }} />
                  </span>
                  <p className="muted small">
                    {t('{0} of {1} parts done', lessonParts.done, lessonParts.total)}
                  </p>
                </>
              )}
              <Link to={`/ko/lessons/${lesson.slug}`} className="btn btn-primary btn-large">
                {COURSE_LESSONS.indexOf(lesson) === 0 && !lessonParts?.done ? t('Start speaking Korean') : lessonParts?.done ? t('Continue lesson') : t('Start lesson')}
                <Icon name="arrow" />
              </Link>
            </div>
          </article>
        ) : (
          <article className="card continue">
            <div className="continue__body">
              <h2>{t('TOPIK 1 to 6 are done')}</h2>
              <p className="muted">{t('You have finished every lesson. Keep the words and patterns fresh with short reviews.')}</p>
              <Link to="/ko/review" className="btn btn-primary btn-large">
                {t('Review now')}
              </Link>
            </div>
          </article>
        )}
        <GoalCard
          today={state.activity[dayKey(now)] ?? 0}
          goal={state.settings.dailyGoal}
          streak={streak.current}
          best={streak.best}
        />
      </div>

      <div className="stats">
        <Link to="/ko/review" className="card stat">
          <b>{due}</b>
          {t('Due for review')}
        </Link>
        <Link to="/ko/dictionary" className="card stat">
          <b>{cards.length}</b>
          {t('Letters and words learned')}
        </Link>
        <Link to="/ko/lessons" className="card stat">
          <b>
            {finished}/{total}
          </b>
          {t('Lessons finished')}
        </Link>
      </div>

      <DailyQuests more />

      <div className="section-head">
        <h2>{unit ? t('Hangul course') : t('Korean · {0}', currentUnit.level)}</h2>
        <Link to="/ko/lessons" className="text-link">
          {t('See all lessons')}
        </Link>
      </div>
      {unit ? <UnitList cards={state.srs} /> : <Roadmap units={currentRoad} lang="ko" />}

      {sync.enabled && sync.status === 'signed-out' && !isNew && (
        <p className="hint">
          {t('Your progress is saved in this browser only. {0} to keep it safe and use it on other devices.', <Link to="/account">{t('Log in or create an account')}</Link>)}
        </p>
      )}

      <div className="section-head">
        <h2>{t('Your progress')}</h2>
      </div>
      {isNew ? (
        <p className="dash-empty">{t('Finish your first lesson to see your progress charts here.')}</p>
      ) : (
        <Dashboard cards={korean} vocab={KOREAN_VOCAB} levels={TOPIK_LEVELS} levelsTitle={t('TOPIK levels')} />
      )}
    </section>
  );
}
