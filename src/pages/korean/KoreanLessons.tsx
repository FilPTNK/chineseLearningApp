import { Link } from 'react-router-dom';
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
    label: level === HANGUL_LEVEL ? `Hangul ${i + 1}` : `Unit ${COURSE_UNITS.find((u) => u.slug === unit.id)?.number}`,
    screen: KOREAN_OUTLINE.units.find((u) => u.slug === unit.id)?.screen,
    stops: unit.stops.map((stop) => ({ ...stop, mark: GLYPHS.get(stop.id) ?? stop.mark })),
  }));

const ABOUT: Record<string, string> = {
  'TOPIK 1': 'from saying hello to a visit to a friend’s family',
  'TOPIK 2': 'from describing things to writing a letter home',
  'TOPIK 3': 'from a busy week at work to a surprise party',
  'TOPIK 4': 'from an email to a client to advice for a friend',
  'TOPIK 5': 'from telling a strange story to writing an essay',
  'TOPIK 6': 'from careful opinions to dramas, poems and a thesis',
};

export default function KoreanLessonsPage() {
  const { state } = useProgress();
  const now = Date.now();
  const due = Object.values(forLanguage(state.srs, 'ko')).filter((c) => isDue(c, now)).length;
  return (
    <section className="page library">
      <RewardBar />
      <header className="page-head">
        <h1>
          Korean lessons<span className="h-zh" lang="ko" aria-hidden="true">한국어</span>
        </h1>
        <p>Start with the alphabet, then learn to speak: one grammar pattern per lesson, with a dialogue, new words and a quiz.</p>
      </header>
      <VoiceNote />
      {due > 0 && (
        <p>
          <Link to={KOREAN_COURSE.reviewPath} className="btn btn-primary">
            Review {due} {due === 1 ? 'card' : 'cards'}
            <Icon name="arrow" />
          </Link>
        </p>
      )}
      <RoadmapLevels
        label="Course level"
        lang="ko"
        scenery="concert"
        levels={[
          {
            key: 'hangul',
            tab: 'Hangul',
            heading: 'Hangul course',
            intro: `${HANGUL_UNITS.length} short units. Each one is split into short parts: a few letters at a time, how to write them, then questions.`,
            units: road(HANGUL_LEVEL, state),
          },
          ...TOPIK_COURSE_LEVELS.map((level, i) => {
            const units = COURSE_UNITS.filter((u) => u.level === level);
            return {
              key: String(i + 1),
              tab: level,
              heading: `Korean · ${level}`,
              intro: `${units.flatMap((u) => u.lessons).length} lessons in ${units.length} units, ${ABOUT[level]}. Every lesson is open, so start wherever you like.`,
              units: road(level, state),
            };
          }),
        ]}
      />
    </section>
  );
}
