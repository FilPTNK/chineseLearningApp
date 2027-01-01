import { Link } from 'react-router-dom';
import { t } from '../lib/i18n';
import { Icon } from '../components/Icon';
import { RewardBar } from '../components/Rewards';
import { VoiceNote } from '../components/korean/SoundButton';
import { RoadmapLevels, type RoadmapLevel } from '../components/Roadmap';
import { CHINESE_OUTLINE } from '../lib/chineseCourse';
import { courseCards } from '../lib/language';
import { courseRoad } from '../lib/roadmap';
import { isDue } from '../lib/srs';
import { useProgress } from '../state/ProgressContext';

const LEVELS = ['HSK 1', 'HSK 2', 'HSK 3', 'HSK 4', 'HSK 5'];

/** The structured course, level by level. Writing characters is taught in the Dictionary. */
export default function LessonsPage() {
  const { state } = useProgress();
  const now = Date.now();
  const due = Object.values(courseCards(state.srs)).filter((c) => isDue(c, now)).length;
  const levels = LEVELS.map(
    (name): RoadmapLevel => ({ key: name.replace('HSK ', ''), tab: name, heading: name, units: courseRoad(CHINESE_OUTLINE, name, state) }),
  );
  return (
    <section className="page library">
      <RewardBar />
      <header className="page-head">
        <h1>
          {t('Chinese lessons')}<span className="h-zh" lang="zh-Hans" aria-hidden="true">课程</span>
        </h1>
        <p>{t('Learn to speak and read: one grammar pattern per lesson, with new words, a quiz and a dialogue.')}</p>
      </header>
      <VoiceNote language="zh" />
      <p className="button-row lessons__actions">
        {due > 0 && (
          <Link to={CHINESE_OUTLINE.reviewPath} className="btn btn-primary">
            {t('Review {0} {1}', due, due === 1 ? t('card') : t('cards'))}
            <Icon name="arrow" />
          </Link>
        )}
        <Link to="/zh/sounds" className="btn">
          <Icon name="sound" />
          {t('Practise sounds')}
        </Link>
      </p>
      <RoadmapLevels levels={levels} label={t('Course level')} lang="zh-Hans" later="HSK 6–9" scenery="wall" />
    </section>
  );
}
