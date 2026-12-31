import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FinishScreen } from './FinishScreen';
import { Icon } from './Icon';
import { DialogueScreen, GrammarScreen, Say } from './LessonScreens';
import { QuizRunner, type QuizResult } from './QuizRunner';
import { RadicalPlayer } from './RadicalPlayer';
import { WordPlayer } from './WordPlayer';
import { VoiceNote } from './korean/SoundButton';
import type { Question } from '../lib/hangulQuiz';
import { lessonLabel, type Course, type CourseLesson } from '../lib/course';
import { buildLessonQuiz } from '../lib/courseQuiz';
import { cardsOf } from '../lib/lessonParts';
import { useVoice } from '../lib/speech';
import { knownCharacters } from '../lib/wordScenes';
import { askedWord } from '../lib/partQuiz';
import { useProgress } from '../state/ProgressContext';

type Step = 'intro' | 'dialogue' | 'words' | 'grammar' | 'quiz' | 'done';
const STUDY_LABEL: Record<string, string> = { dialogue: 'Dialogue', words: 'New words', grammar: 'Grammar' };

/**
 * One lesson of a course. Korean: intro → dialogue → new words → grammar → quiz → done.
 * Chinese (`wordByWord`): intro → each word as a short animation → grammar → quiz → dialogue → done.
 * Finishing the quiz adds the lesson's words and its grammar pattern to the review deck.
 */
export function CourseLessonFlow({ course, lesson }: { course: Course; lesson: CourseLesson }) {
  const { completeLessonWord, logStudy } = useProgress();
  const voice = useVoice(course.language);
  const { lang, language, path, wordByWord } = course;
  // Study steps before the quiz. With `wordByWord` the dialogue comes after it.
  const study: Step[] = !wordByWord ? ['dialogue', 'words', 'grammar'] : lesson.words.length ? ['words', 'grammar'] : ['grammar'];
  // Each word is a card of its own. A radical comes on a card right before the first word that has it.
  const cards = useMemo(() => cardsOf(lesson), [lesson]);
  const [cardAt, setCardAt] = useState(0);
  const { word: wordAt, radical } = cards[cardAt] ?? { word: 0, radical: null };
  const known = useMemo(() => knownCharacters(lesson, wordAt), [lesson, wordAt]);
  const [saved, setSaved] = useState(false);
  const [step, setStep] = useState<Step>('intro');
  const [dialogueView, setDialogueView] = useState({ pinyin: true, english: true });
  const [result, setResult] = useState<QuizResult | null>(null);
  const [round, setRound] = useState(0);
  const [questions, setQuestions] = useState<Question[]>([]);

  // Every step starts at the top. The main button takes focus, so Enter moves on, without scrolling to it.
  const nextButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    nextButton.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [step, cardAt]);

  const next = course.after ? course.after(lesson) : course.lessons[course.lessons.indexOf(lesson) + 1];
  const label = `${lessonLabel(course, lesson)} · ${lesson.title}`;

  // Words answered wrong in this round, by their text.
  const missed = useRef(new Set<string>());
  const noteMiss = (question: Question, correct: boolean) => {
    if (!correct && askedWord(question)) missed.current.add(question.item.text);
  };

  const startQuiz = () => {
    missed.current = new Set();
    setQuestions(buildLessonQuiz(course, lesson, { listen: voice }));
    setRound((r) => r + 1);
    setStep('quiz');
  };

  const finish = (r: QuizResult) => {
    for (const word of lesson.words) completeLessonWord(lesson.id, course.wordId(word.text));
    completeLessonWord(lesson.id, lesson.id);
    if (language === 'zh') logStudy({ kind: 'lesson', words: saved ? 0 : lesson.words.length, score: (r.correct / r.total) * 100, slug: lesson.slug });
    setResult(r);
    // The dialogue is the reward for the first round; repeating the quiz goes straight to the end.
    setStep(wordByWord && !saved ? 'dialogue' : 'done');
    setSaved(true);
  };

  if (step === 'intro') {
    return (
      <section className="page quiz-page">
        <Link to={path} className="back-link">
          ← All lessons
        </Link>
        <p className="eyebrow">{lessonLabel(course, lesson)}</p>
        <h1>{lesson.title}</h1>
        <div className="card intro-card">
          <p className="pattern" lang={lang}>
            {lesson.pattern}
          </p>
          <p>{lesson.goal}</p>
          {wordByWord && lesson.words.length > 0 && <p className="muted">{lesson.words.length} new words{lesson.radicals && ` and ${lesson.radicals.length} new ${lesson.radicals.length === 1 ? 'radical' : 'radicals'}`}, one at a time</p>}
          {!wordByWord && lesson.words.length > 0 && (
            <p className="word-chips" lang={lang} aria-label="New words">
              {lesson.words.map((word) => (
                <span key={word.text} className="chip">
                  {word.text}
                </span>
              ))}
            </p>
          )}
          <VoiceNote language={language} />
          <div className="button-row">
            <button className="btn btn-primary btn-large" onClick={() => setStep(study[0])}>
              Start the lesson
              <Icon name="arrow" />
            </button>
            <button className="btn btn-ghost" onClick={startQuiz}>
              Skip to the quiz
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (step === 'quiz') {
    return <QuizRunner key={round} questions={questions} label={label} language={language} exitTo={path} onAnswer={noteMiss} onFinish={finish} />;
  }

  if (step === 'done') {
    return (
      <FinishScreen
        kind="lesson"
        title="Lesson complete"
        score={result ?? undefined}
        words={lesson.words.map((w) => ({ id: w.text, text: w.text, roman: w.roman, sound: '', say: w.text, meaning: w.en }))}
        missed={missed.current}
        lang={lang}
        actions={
          <>
            {next ? (
              <Link to={`${path}/${next.slug}`} className="btn btn-primary btn-large">
                Next: {next.title}
                <Icon name="arrow" />
              </Link>
            ) : (
              <Link to={course.reviewPath} className="btn btn-primary btn-large">
                Review now
              </Link>
            )}
            <button className="btn" onClick={startQuiz}>
              Quiz me again
            </button>
            <Link to={`/${language}`} className="btn btn-ghost">
              Home
            </Link>
          </>
        }
      >
        The words and the <span lang={lang}>{lesson.pattern}</span> pattern are now in your review deck.
      </FinishScreen>
    );
  }

  const oneByOne = wordByWord && step === 'words';
  const lastCard = cards.length - 1;
  // Progress counts every word as its own step, and the closing dialogue as the last one.
  const stops = study.flatMap((s) => (wordByWord && s === 'words' ? cards.map(() => s) : [s]));
  const at = step === 'dialogue' && wordByWord ? stops.length + 1 : stops.indexOf(step) + (oneByOne ? cardAt : 0);
  const total = stops.length + (wordByWord ? 2 : 1);

  const back = () => {
    if (oneByOne && cardAt > 0) return setCardAt(cardAt - 1);
    const before = study[study.indexOf(step) - 1];
    setStep(before ?? 'intro');
  };
  const forward = () => {
    if (oneByOne && cardAt < lastCard) return setCardAt(cardAt + 1);
    if (wordByWord && step === 'dialogue') return setStep('done');
    const after = study[study.indexOf(step) + 1];
    if (after) setStep(after);
    else startQuiz();
  };
  const forwardLabel =
    oneByOne && cardAt < lastCard ? (cards[cardAt + 1].radical ? 'Next radical' : 'Next word') : wordByWord && step === 'dialogue' ? 'Finish' : step === study.at(-1) ? 'Start the quiz' : 'Next';

  return (
    <section className="page quiz-page">
      <div className="quiz-bar">
        <Link to={path} className="icon-button" aria-label="Leave">
          <Icon name="x" />
        </Link>
        <span className="progress" role="progressbar" aria-label="Lesson progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={at + 1}>
          <span className="progress__bar" style={{ width: `${((at + 1) / total) * 100}%` }} />
        </span>
        <span className="quiz-bar__count">{oneByOne && radical ? 'New radical' : oneByOne ? `Word ${wordAt + 1} of ${lesson.words.length}` : STUDY_LABEL[step]}</span>
      </div>

      <article className="card study" aria-live={oneByOne ? undefined : 'polite'}>
        <p className="eyebrow">{label}</p>

        {step === 'dialogue' && <DialogueScreen lesson={lesson} lang={lang} language={language} markNew={wordByWord} view={dialogueView} onView={setDialogueView} />}

        {oneByOne && radical && <RadicalPlayer key={radical.id} radical={radical} />}
        {oneByOne && !radical && <WordPlayer key={lesson.words[wordAt].text} word={lesson.words[wordAt]} known={known} />}

        {step === 'words' && !wordByWord && (
          <>
            <h2>New words</h2>
            {lesson.words.length === 0 ? (
              <p className="muted">No new words in this lesson: it brings the unit together.</p>
            ) : (
              <ul className="vocab">
                {lesson.words.map((word) => (
                  <li key={word.text} className="vocab__row">
                    <span className="vocab__ko" lang={lang}>
                      {word.text}
                    </span>
                    <span className="vocab__body">
                      <b>{word.en}</b>
                      <span className="muted small">
                        {word.roman}
                        {word.note && ` · ${word.note}`}
                      </span>
                    </span>
                    <Say text={word.text} language={language} />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {step === 'grammar' && <GrammarScreen lesson={lesson} lang={lang} language={language} />}
      </article>

      <div className="quiz-nav">
        {wordByWord && step === 'dialogue' ? (
          <span />
        ) : (
          <button className="btn" onClick={back}>
            <Icon name="back" />
            Back
          </button>
        )}
        <button ref={nextButton} className="btn btn-primary btn-large" onClick={forward}>
          {forwardLabel}
          <Icon name="arrow" />
        </button>
      </div>
    </section>
  );
}
