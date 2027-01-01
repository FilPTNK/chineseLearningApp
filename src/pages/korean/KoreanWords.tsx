import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { t } from '../../lib/i18n';
import { FinishScreen } from '../../components/FinishScreen';
import { Icon } from '../../components/Icon';
import { Loading } from '../../components/Loading';
import { SoundButton, VoiceNote } from '../../components/korean/SoundButton';
import { QuizRunner, type QuizResult } from '../../components/QuizRunner';
import { buildWordsQuiz, type Question } from '../../lib/hangulQuiz';
import { KOREAN_VOCAB, topikLesson } from '../../lib/koreanVocab';
import { vocabItem } from '../../lib/vocabItem';
import { textOfId } from '../../lib/language';
import type { Lesson } from '../../lib/types';
import { LessonFlow } from '../Lesson';
import { useProgress } from '../../state/ProgressContext';
import { useWords } from '../../state/useWords';

/** Ten TOPIK words: learn to write them, or read the list and take the quiz (`?mode=quiz`). */
export default function KoreanWordsPage() {
  const { lessonId = '' } = useParams();
  const [params] = useSearchParams();
  const lesson = topikLesson(lessonId);
  if (!lesson) {
    return (
      <section className="page">
        <h1>{t('Lesson not found')}</h1>
        <Link to="/ko/dictionary" className="btn">
          {t('Back to Dictionary')}
        </Link>
      </section>
    );
  }
  if (params.get('mode') !== 'quiz') return <LessonFlow key={lesson.id} vocab={KOREAN_VOCAB} lesson={lesson} quizTo={`/ko/dictionary/${lessonId}?mode=quiz`} />;
  return <WordsFlow key={lesson.id} lesson={lesson} />;
}

/** Ten TOPIK words: read through the list, then a quiz. Finishing it adds them to the review deck. */
function WordsFlow({ lesson }: { lesson: Lesson }) {
  const { state, completeLessonWord } = useProgress();
  const { words, error } = useWords(lesson.wordIds, KOREAN_VOCAB);
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [result, setResult] = useState<QuizResult | null>(null);
  const listPath = `/ko/dictionary?level=${lesson.hsk}`;
  const next = KOREAN_VOCAB.getNextLesson(lesson.id);

  if (!words && !error) return <Loading label={t('Loading words…')} />;
  if (error || !words) {
    return (
      <section className="page empty-state">
        <h1>{t('Couldn’t load words')}</h1>
        <p className="muted">{t('Check your connection and try again.')}</p>
        <button className="btn btn-primary" onClick={() => window.location.reload()}>
          {t('Retry')}
        </button>
      </section>
    );
  }

  const items = lesson.wordIds.map((id) => vocabItem(words[id]));

  if (result) {
    return (
      <FinishScreen
        kind="lesson"
        title={t('{0} words learned', items.length)}
        score={result}
        words={items}
        lang="ko"
        actions={
          <>
            {next && (
              <Link to={`/ko/dictionary/${textOfId(next.id)}`} className="btn btn-primary btn-large">
                {t('Next lesson')}
                <Icon name="arrow" />
              </Link>
            )}
            <Link to={listPath} className="btn">
              {t('All lessons')}
            </Link>
          </>
        }
      >
        {t('The words are now in your review deck.')}
      </FinishScreen>
    );
  }

  if (questions) {
    return (
      <QuizRunner
        questions={questions}
        label={lesson.title}
        exitTo={listPath}
        onFinish={(r) => {
          lesson.wordIds.forEach((id) => completeLessonWord(lesson.id, id));
          setResult(r);
        }}
      />
    );
  }

  return (
    <section className="page library">
      <Link to={listPath} className="back-link">
        {t('← Dictionary')}
      </Link>
      <header className="page-head">
        <h1>{lesson.title}</h1>
        <p>{t('Read each word aloud, then take the quiz to add them to your review deck.')}</p>
      </header>
      <VoiceNote />
      <ul className="vocab">
        {items.map((item) => (
          <li key={item.id} className="vocab__row">
            <span className="vocab__ko" lang="ko">
              {item.text}
            </span>
            <span className="vocab__body">
              <b>{item.meaning}</b>
              <span className="muted small">{item.roman}</span>
            </span>
            {state.srs[item.id] && <span className="pill">{t('Learned')}</span>}
            <SoundButton text={item.say} label={<span className="visually-hidden">{t('Play {0}', item.text)}</span>} className="icon-button" />
          </li>
        ))}
      </ul>
      <div className="button-row">
        <button type="button" className="btn btn-primary btn-large" onClick={() => setQuestions(buildWordsQuiz(items))}>
          {t('Start the quiz')}
          <Icon name="arrow" />
        </button>
      </div>
    </section>
  );
}
