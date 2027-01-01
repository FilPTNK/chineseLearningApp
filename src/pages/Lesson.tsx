import { useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { t } from '../lib/i18n';
import { FinishScreen } from '../components/FinishScreen';
import { Loading } from '../components/Loading';
import { PromptCard } from '../components/PromptCard';
import { StudyLink } from '../components/StudyLink';
import { lessonComponentNotes, RadicalNotes } from '../components/RadicalNotes';
import { ResultBanner } from '../components/ResultBanner';
import { StrokeStepper } from '../components/StrokeStepper';
import { WordContextNotes } from '../components/WordContextNotes';
import { WordWriter, type WordWriterHandle } from '../components/WordWriter';
import { vocabItem } from '../lib/vocabItem';
import { isPass } from '../lib/srs';
import type { Lesson } from '../lib/types';
import { CHINESE_VOCAB, getLesson } from '../lib/vocab';
import type { VocabSource } from '../lib/vocabSource';
import { LANGUAGE_INFO, textOfId } from '../lib/language';
import { useProgress } from '../state/ProgressContext';
import { useWords } from '../state/useWords';

type Step = 'intro' | 'strokes' | 'trace' | 'recall';

const STEPS: { key: Step; label: string }[] = [
  { key: 'intro', label: t('Watch') },
  { key: 'strokes', label: t('Stroke by stroke') },
  { key: 'trace', label: t('Trace') },
  { key: 'recall', label: t('From memory') },
];

export function LessonPage() {
  const { lessonId = '' } = useParams();
  const lesson = getLesson(lessonId);
  if (!lesson) {
    return (
      <section className="page">
        <h1>{t('Lesson not found')}</h1>
        <Link to="/zh/dictionary" className="btn">
          {t('Back to Dictionary')}
        </Link>
      </section>
    );
  }
  // Remount when navigating between lessons so all step state resets.
  return <LessonFlow key={lesson.id} vocab={CHINESE_VOCAB} lesson={lesson} />;
}

/** Learns to write ten words: watch, stroke by stroke, trace, from memory. `quizTo` adds a link to questions about them. */
export function LessonFlow({ vocab, lesson, quizTo }: { vocab: VocabSource; lesson: Lesson; quizTo?: string }) {
  const { language } = vocab;
  const { lang } = LANGUAGE_INFO[language];
  const home = `/${language}/dictionary`;
  const { state, completeLessonWord } = useProgress();
  // Counted from review cards, so words learned in an earlier version of the list stay done.
  const completed = lesson.wordIds.filter((id) => id in state.srs);

  const [params] = useSearchParams();
  const [wordIndex, setWordIndex] = useState(() => {
    const asked = lesson.wordIds.indexOf(params.get('word') ?? '');
    if (asked >= 0) return asked;
    const firstOpen = lesson.wordIds.findIndex((id) => !completed.includes(id));
    return firstOpen === -1 ? 0 : firstOpen;
  });
  const [step, setStep] = useState<Step>('intro');
  const [attempt, setAttempt] = useState(0);
  const [traced, setTraced] = useState(false);
  const [recallMistakes, setRecallMistakes] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const writerRef = useRef<WordWriterHandle>(null);
  const { words, error } = useWords(lesson.wordIds, vocab);

  const wordId = lesson.wordIds[wordIndex];
  const word = words?.[wordId];
  const { settings } = state;
  const nextLesson = vocab.getNextLesson(lesson.id);

  const goToStep = (next: Step) => {
    setStep(next);
    setAttempt((a) => a + 1);
    setTraced(false);
    setRecallMistakes(null);
  };

  const goToWord = (index: number) => {
    setWordIndex(index);
    setFinished(false);
    goToStep('intro');
  };

  const nextWord = () => {
    if (wordIndex + 1 < lesson.wordIds.length) goToWord(wordIndex + 1);
    else setFinished(true);
  };

  const handleRecallComplete = (mistakes: number) => {
    setRecallMistakes(mistakes);
    completeLessonWord(lesson.id, wordId);
  };

  if (finished) {
    return (
      <FinishScreen
        kind="writing"
        title={t('Lesson complete')}
        words={lesson.wordIds.flatMap((id) => (words?.[id] ? [vocabItem(words[id])] : []))}
        lang={lang}
        actions={
          <>
            <Link to={quizTo ?? `/${language}/practice`} className="btn btn-primary">
              {quizTo ? t('Take the quiz') : t('Practice now')}
            </Link>
            {nextLesson && (
              <Link to={`${home}/${textOfId(nextLesson.id)}`} className="btn">
                {t('Next lesson →')}
              </Link>
            )}
            <Link to={home} className="btn btn-ghost">
              {t('All lessons')}
            </Link>
          </>
        }
      >
        {t('You learned {0} words. They’re now in your review deck, so practice them over the next few days to make them stick.', lesson.wordIds.length)}
      </FinishScreen>
    );
  }

  if (!word && !error) return <Loading label={t('Loading lesson…')} />;
  if (!word) {
    return (
      <section className="page empty-state">
        <h1>{t('Couldn’t load this lesson')}</h1>
        <p className="muted">{t('Check your connection and try again.')}</p>
        <button className="btn btn-primary" onClick={() => window.location.reload()}>
          {t('Retry')}
        </button>
      </section>
    );
  }

  const writerKey = `${wordId}-${step}-${attempt}`;
  const radicalEntries = language === 'zh' && (step !== 'recall' || recallMistakes !== null) ? lessonComponentNotes(word.hanzi) : [];

  return (
    <section className="page lesson">
      <header className="lesson__header">
        <StudyLink to={`${home}?${language === 'zh' ? 'hsk' : 'level'}=${lesson.hsk}`} back>{t('Dictionary')}</StudyLink>
        <h1>{t('{0} · Lesson {1}', vocab.levelName(lesson.hsk), lesson.number)}</h1>
        <p className="muted">
          {t('Word {0} of {1}', wordIndex + 1, lesson.wordIds.length)}
        </p>
        {quizTo && (
          <Link to={quizTo} className="btn btn-small">
            {t('Word list and quiz')}
          </Link>
        )}
      </header>

      <nav className="word-chips" aria-label={t('Words in this lesson')}>
        {lesson.wordIds.map((id, i) => (
          <button
            key={id}
            className={`chip${i === wordIndex ? ' is-active' : ''}${completed.includes(id) ? ' is-done' : ''}`}
            onClick={() => goToWord(i)}
            aria-current={i === wordIndex ? 'true' : undefined}
            lang={lang}
            title={words?.[id] ? `${words[id].pinyin}: ${words[id].english}` : undefined}
          >
            {textOfId(id)}
          </button>
        ))}
      </nav>

      <ol className="steps" aria-label={t('Learning steps')}>
        {STEPS.map((s, i) => (
          <li key={s.key}>
            <button
              className={`step${s.key === step ? ' is-active' : ''}`}
              onClick={() => goToStep(s.key)}
              aria-current={s.key === step ? 'step' : undefined}
            >
              <span className="step__num">{i + 1}</span> {s.label}
            </button>
          </li>
        ))}
      </ol>

      <div className="lesson__body">
        <PromptCard word={word} language={language} showHanzi={step !== 'recall' || recallMistakes !== null} />
        {radicalEntries.length > 0 && <a className="lesson-radical-link" href="#character-radicals">{t('View radicals ↓')}</a>}

        {step === 'intro' && (
          <>
            <WordWriter key={writerKey} ref={writerRef} hanzi={word.hanzi} mode="animate" showGrid={settings.showGrid} />
            <p className="hint">{t('Watch the stroke order. Each stroke is drawn in the order you should write it.')}</p>
            <div className="button-row">
              <button className="btn" onClick={() => writerRef.current?.replay()}>
                {t('↻ Replay')}
              </button>
              <button className="btn btn-primary" onClick={() => goToStep('strokes')}>
                {t('Stroke by stroke →')}
              </button>
            </div>
          </>
        )}

        {step === 'strokes' && (
          <StrokeStepper key={writerKey} hanzi={word.hanzi} showGrid={settings.showGrid} onFinished={() => goToStep('trace')} />
        )}

        {step === 'trace' && (
          <>
            <WordWriter
              key={writerKey}
              hanzi={word.hanzi}
              mode="trace"
              showGrid={settings.showGrid}
              leniency={settings.leniency}
              onComplete={() => setTraced(true)}
            />
            <p className="hint">{t('Trace over the outline. The next stroke lights up if you miss.')}</p>
            <div className="button-row">
              <button className="btn" onClick={() => goToStep('trace')}>
                {t('↻ Again')}
              </button>
              <button className={`btn${traced ? ' btn-primary' : ''}`} onClick={() => goToStep('recall')}>
                {t('Write from memory →')}
              </button>
            </div>
          </>
        )}

        {step === 'recall' && (
          <>
            <WordWriter
              key={writerKey}
              ref={writerRef}
              hanzi={word.hanzi}
              mode="quiz"
              showGrid={settings.showGrid}
              leniency={settings.leniency}
              hintAfterMisses={settings.hintAfterMisses}
              onComplete={handleRecallComplete}
            />
            {recallMistakes === null ? (
              <>
                <p className="hint">{t('Now write it without the outline.')}</p>
                <div className="button-row">
                  <button className="btn btn-ghost" onClick={() => goToStep('strokes')}>
                    {t('I need another look')}
                  </button>
                </div>
              </>
            ) : (
              <ResultBanner passed={isPass(recallMistakes, [...word.hanzi].filter((c) => c !== ' ').length)} mistakes={recallMistakes}>
                <button className="btn" onClick={() => goToStep('recall')}>
                  {t('Try again')}
                </button>
                <button className="btn btn-primary" onClick={nextWord} autoFocus>
                  {wordIndex + 1 < lesson.wordIds.length ? t('Next word →') : t('Finish lesson')}
                </button>
              </ResultBanner>
            )}
          </>
        )}
        {radicalEntries.length > 0 && <RadicalNotes word={word} entries={radicalEntries} />}
        {language === 'zh' && step === 'intro' && <WordContextNotes key={wordId} word={wordId} />}
      </div>
    </section>
  );
}
