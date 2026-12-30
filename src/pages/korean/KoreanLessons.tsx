import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { VoiceNote } from '../../components/korean/SoundButton';
import { RoadmapLevels } from '../../components/Roadmap';
import { HANGUL_UNITS } from '../../lib/hangul';
import { COURSE_LESSONS, COURSE_UNITS, KOREAN_COURSE } from '../../lib/koreanCourse';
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
    label: level === HANGUL_LEVEL ? `Hangul ${i + 1}` : `Unit ${i + 1}`,
    screen: KOREAN_OUTLINE.units.find((u) => u.slug === unit.id)?.screen,
    stops: unit.stops.map((stop) => ({ ...stop, mark: GLYPHS.get(stop.id) ?? stop.mark })),
  }));

export default function KoreanLessonsPage() {
  const { state } = useProgress();
  const now = Date.now();
  const due = Object.values(forLanguage(state.srs, 'ko')).filter((c) => isDue(c, now)).length;
  return (
    <section className="page library">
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
        later="Part 2"
        scenery="concert"
        levels={[
          {
            key: 'hangul',
            tab: 'Hangul',
            heading: 'Hangul course',
            intro: `${HANGUL_UNITS.length} short units. Each one is split into short parts: a few letters at a time, how to write them, then questions.`,
            units: road(HANGUL_LEVEL, state),
          },
          {
            key: '1',
            tab: 'Part 1',
            heading: 'Beginner Korean · Part 1',
            intro: `${COURSE_LESSONS.length} lessons in ${COURSE_UNITS.length} units, from saying hello to making weekend plans. Every lesson is open, so start wherever you like.`,
            units: road('Part 1', state),
          },
        ]}
      />
    </section>
  );
}
