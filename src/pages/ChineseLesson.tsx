import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { t } from '../lib/i18n';
import { CourseLessonFlow } from '../components/CourseLesson';
import { Loading } from '../components/Loading';
import { PartLessonFlow } from '../components/PartLesson';
import { loadUnits, unitNumberOf } from '../lib/chineseCourse';
import { unitOfLesson, type Course } from '../lib/course';
import { SPLIT_LEVELS } from '../lib/lessonParts';

export default function ChineseLessonPage() {
  const { slug = '' } = useParams();
  const number = unitNumberOf(slug);
  const [course, setCourse] = useState<Course | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    if (!number) return;
    let active = true;
    setFailed(false);
    loadUnits([number]).then(
      (c) => active && setCourse(c),
      () => active && setFailed(true),
    );
    return () => {
      active = false;
    };
  }, [number, tries]);

  // HSK word lessons (hsk1-1) moved from Lessons to the Dictionary; old links still open them.
  if (/^hsk\d+-\d+$/.test(slug)) return <Navigate to={`/zh/dictionary/${slug}`} replace />;
  if (!number) return <Navigate to="/zh/lessons" replace />;
  const lesson = course?.lessons.find((l) => l.slug === slug);
  if (course && lesson) {
    const Flow = SPLIT_LEVELS.has(unitOfLesson(course, lesson).level) ? PartLessonFlow : CourseLessonFlow;
    return <Flow key={lesson.id} course={course} lesson={lesson} />;
  }
  if (!failed) return <Loading label={t('Loading lesson…')} />;
  return (
    <section className="page quiz-page">
      <Link to="/zh/lessons" className="back-link">
        {t('← All lessons')}
      </Link>
      <p role="alert">{t('This lesson couldn’t be loaded. Check your connection and try again.')}</p>
      <button className="btn btn-primary" onClick={() => setTries((t) => t + 1)}>
        {t('Try again')}
      </button>
    </section>
  );
}
