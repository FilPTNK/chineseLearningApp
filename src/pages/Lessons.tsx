import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { RewardBar } from '../components/Rewards';
import { VoiceNote } from '../components/korean/SoundButton';
import { RoadmapLevels, type RoadmapLevel } from '../components/Roadmap';
import { CHINESE_OUTLINE } from '../lib/chineseCourse';
import { courseCards } from '../lib/language';
import { courseRoad } from '../lib/roadmap';
import { isDue } from '../lib/srs';
import { useProgress } from '../state/ProgressContext';

const INTRO: Record<string, string> = {
  'HSK 1': 'Greetings first, then your first dialogues.',
  'HSK 2': 'Compare, explain and tell stories: the next step after HSK 1.',
  'HSK 3': 'Handle everyday life in Chinese: work, travel, health and opinions.',
  'HSK 4': 'Talk in detail about study, work, home and society, and link your ideas.',
  'HSK 5': 'Argue a point, follow the news and read formal Chinese.',
};

/** The structured course, level by level. Writing characters is taught in the Dictionary. */
export default function LessonsPage() {
  const { state } = useProgress();
  const now = Date.now();
  const due = Object.values(courseCards(state.srs)).filter((c) => isDue(c, now)).length;
  const levels = Object.keys(INTRO).map((name): RoadmapLevel => {
    const units = CHINESE_OUTLINE.units.filter((u) => u.level === name);
    const lessons = units.flatMap((u) => u.lessons);
    return {
      key: name.replace('HSK ', ''),
      tab: name,
      heading: name,
      intro: (
        <>
          {INTRO[name]} {lessons.length} lessons teach all {lessons.reduce((n, l) => n + l.words, 0).toLocaleString('en')} {name} words in our list,
          which follows the HSK 3.0 syllabus. Every lesson is open, so start wherever you like. To write the characters, go
          to the <Link to="/zh/dictionary">Dictionary</Link>.
        </>
      ),
      units: courseRoad(CHINESE_OUTLINE, name, state),
    };
  });
  return (
    <section className="page library">
      <RewardBar />
      <header className="page-head">
        <h1>
          Chinese lessons<span className="h-zh" lang="zh-Hans" aria-hidden="true">课程</span>
        </h1>
        <p>Learn to speak and read: one grammar pattern per lesson, with new words, a quiz and a dialogue.</p>
      </header>
      <VoiceNote language="zh" />
      <p className="button-row lessons__actions">
        {due > 0 && (
          <Link to={CHINESE_OUTLINE.reviewPath} className="btn btn-primary">
            Review {due} {due === 1 ? 'card' : 'cards'}
            <Icon name="arrow" />
          </Link>
        )}
        <Link to="/zh/sounds" className="btn">
          <Icon name="sound" />
          Practise sounds
        </Link>
      </p>
      <RoadmapLevels levels={levels} label="Course level" lang="zh-Hans" later="HSK 6–9" scenery="wall" />
    </section>
  );
}
