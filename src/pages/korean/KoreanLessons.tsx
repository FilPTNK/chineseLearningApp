import { Link } from 'react-router-dom';
import { t } from '../../lib/i18n';
import { Icon } from '../../components/Icon';
import { RewardBar } from '../../components/Rewards';
import { VoiceNote } from '../../components/korean/SoundButton';
import { RoadmapLevels } from '../../components/Roadmap';
import { HANGUL_UNITS } from '../../lib/hangul';
import { COURSE_UNITS, KOREAN_COURSE, TOPIK_COURSE_LEVELS } from '../../lib/koreanCourse';
import { HANGUL_LEVEL, KOREAN_OUTLINE } from '../../lib/koreanOutline';
import { forLanguage } from '../../lib/language';
import { courseRoad, type RoadmapUnit } from '../../lib/roadmap';
import { isDue } from '../../lib/srs';
import type { AppState } from '../../lib/storage';
import { useProgress } from '../../state/ProgressContext';

/** The letters of a unit stand on its lightstick, not a number. */
const GLYPHS = new Map(HANGUL_UNITS.map((unit) => [unit.id, unit.glyph]));

const road = (level: string, progress: AppState): RoadmapUnit[] =>
  courseRoad(KOREAN_OUTLINE, level, progress).map((unit, i) => ({
    ...unit,
    label: level === HANGUL_LEVEL ? t('Hangul {0}', i + 1) : t('Unit {0}', COURSE_UNITS.find((u) => u.slug === unit.id)?.number),
    screen: KOREAN_OUTLINE.units.find((u) => u.slug === unit.id)?.screen,
    stops: unit.stops.map((stop) => ({ ...stop, mark: GLYPHS.get(stop.id) ?? stop.mark })),
  }));

export default function KoreanLessonsPage() {
  const { state } = useProgress();
  const now = Date.now();
  const due = Object.values(forLanguage(state.srs, 'ko')).filter((c) => isDue(c, now)).length;
  return (
    <section className="page library">
      <RewardBar />
      <header className="page-head">
        <h1>
          {t('Korean lessons')}<span className="h-zh" lang="ko" aria-hidden="true">한국어</span>
        </h1>
        <p>{t('Start with the alphabet, then learn to speak: one grammar pattern per lesson, with a dialogue, new words and a quiz.')}</p>
      </header>
      <VoiceNote />
      {due > 0 && (
        <p>
          <Link to={KOREAN_COURSE.reviewPath} className="btn btn-primary">
            {t('Review {0} {1}', due, due === 1 ? t('card') : t('cards'))}
            <Icon name="arrow" />
          </Link>
        </p>
      )}
      <RoadmapLevels
        label={t('Course level')}
        lang="ko"
        scenery="concert"
        levels={[
          {
            key: 'hangul',
            tab: t('Hangul'),
            heading: t('Hangul course'),
            units: road(HANGUL_LEVEL, state),
          },
          ...TOPIK_COURSE_LEVELS.map((level, i) => ({ key: String(i + 1), tab: level, heading: t('Korean · {0}', level), units: road(level, state) })),
        ]}
      />
    </section>
  );
}
