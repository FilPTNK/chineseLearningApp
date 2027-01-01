import { Link, useParams } from 'react-router-dom';
import { t } from '../../lib/i18n';
import { HangulLesson } from '../../components/korean/HangulLesson';
import { PartLessonFlow } from '../../components/PartLesson';
import { getHangulUnit } from '../../lib/hangul';
import { getCourseLesson, KOREAN_COURSE } from '../../lib/koreanCourse';

/** A Hangul unit or a lesson of the course. Each starts fresh when moving to another. */
export default function KoreanUnitPage() {
  const { slug = '' } = useParams();
  const unit = getHangulUnit(slug);
  if (unit) return <HangulLesson key={unit.id} unit={unit} />;
  const lesson = getCourseLesson(slug);
  if (lesson) return <PartLessonFlow key={lesson.id} course={KOREAN_COURSE} lesson={lesson} />;
  return (
    <section className="page empty-state">
      <h1>{t('Lesson not found')}</h1>
      <Link to="/ko/lessons" className="btn btn-primary">
        {t('See all lessons')}
      </Link>
    </section>
  );
}
