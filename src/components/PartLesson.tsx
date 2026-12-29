import { useEffect, useMemo, useRef, useState, type Ref } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { loadCards } from '../lib/chineseCourse';
import { lessonLabel, unitOfLesson, type Course, type CourseLesson } from '../lib/course';
import type { HangulItem } from '../lib/hangul';
import type { Question } from '../lib/hangulQuiz';
import { cardsOf, doneParts, grammarPart, lessonParts, type LessonPart, type PartResult } from '../lib/lessonParts';
import { askedWord, buildPartQuiz, dueElsewhere, gradePart } from '../lib/partQuiz';
import { useVoice } from '../lib/speech';
import type { Card } from '../lib/srs';
import { knownCharacters } from '../lib/wordScenes';
import { useProgress } from '../state/ProgressContext';
import { Icon } from './Icon';
import { LessonTower, PartLamp } from './LessonTower';
import { DialogueScreen, GrammarScreen } from './LessonScreens';
import { QuizRunner, type QuizResult } from './QuizRunner';
import { RadicalPlayer } from './RadicalPlayer';
import { VoiceNote } from './korean/SoundButton';
import { WordPlayer } from './WordPlayer';

interface Props {
  course: Course;
  lesson: CourseLesson;
}

/**
 * A lesson studied in short parts (see lessonParts.ts). Its own page is a tower with a floor and a lamp for each
 * part; `?part=2` runs one: radicals and words, in one part the grammar page, then questions, and last the dialogue.
 */
export function PartLessonFlow({ course, lesson }: Props) {
  const [params] = useSearchParams();
  const parts = useMemo(() => lessonParts(lesson.words.length), [lesson]);
  const part = parts.find((p) => String(p.number) === params.get('part'));
  return part ? <PartRun key={part.number} course={course} lesson={lesson} parts={parts} part={part} /> : <LessonPage course={course} lesson={lesson} parts={parts} />;
}

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** What a part holds, piece by piece. New words are counted, never listed: they are met one at a time. */
function contents(part: LessonPart, lesson: CourseLesson): string[] {
  if (part.kind === 'unit') return [part.from ? 'The other words of this unit' : 'Words of this unit', 'weakest first'];
  if (part.kind === 'pattern') return ['All patterns of this unit', 'grammar'];
  if (part.kind === 'mix') return ['Everything together', 'dialogue'];
  const radicals = cardsOf(lesson, part.from, part.to).filter((c) => c.radical).length;
  return [
    count(part.to - part.from, 'new word'),
    ...(radicals ? [count(radicals, 'radical')] : []),
    ...(part.number === grammarPart(lesson) ? ['grammar'] : []),
    ...(part.to === lesson.words.length ? ['dialogue'] : []),
  ];
}

/** Which earlier words come back in a part, said only for the one that is up next. */
function comingBack(part: LessonPart, lesson: CourseLesson): string[] {
  if (part.kind !== 'words' || !part.from) return [];
  return [part.to === lesson.words.length ? 'every earlier word again' : `words from part ${part.number - 1} again`];
}

const nextLessonOf = (course: Course, lesson: CourseLesson) =>
  course.after ? course.after(lesson) : course.lessons[course.lessons.indexOf(lesson) + 1];

function LessonPage({ course, lesson, parts }: Props & { parts: LessonPart[] }) {
  const { state } = useProgress();
  const { lang, language, path } = course;
  const done = doneParts(state, lesson.id, parts.length);
  const next = parts.find((p) => !done.has(p.number));

  return (
    <section className="page quiz-page lesson-page">
      <Link to={path} className="back-link">
        ← All lessons
      </Link>
      <div className={`lesson-tower${next ? '' : ' is-gold'}`}>
        <header className="lesson-tower__sign">
          <p className="eyebrow">{lessonLabel(course, lesson)}</p>
          <h1>{lesson.title}</h1>
          <p className="lesson-tower__pattern" lang={lang}>
            {lesson.pattern}
          </p>
          <p className="muted">{lesson.goal}</p>
          {!next && <NextLesson course={course} lesson={lesson} />}
        </header>
        <ol className="floors" aria-label="Parts of this lesson">
          {parts.map((part) => {
            const isDone = done.has(part.number);
            const words = lesson.words.slice(part.from, part.to);
            const [first, ...rest] = contents(part, lesson);
            const more = [...rest, ...comingBack(part, lesson)];
            return (
              <li key={part.number} className={`floor${isDone ? ' is-done' : part === next ? ' is-next' : ''}`}>
                <span className="floor__lamp" aria-hidden="true">
                  {part.number}
                  <PartLamp lit={isDone} />
                </span>
                {part === next ? (
                  <div className="floor__room">
                    <h2>{first}</h2>
                    {more.length > 0 && <p>{more.join(' · ')}</p>}
                    <Link to={`?part=${part.number}`} className="btn btn-primary btn-large">
                      Start part {part.number}
                      <Icon name="arrow" />
                    </Link>
                  </div>
                ) : (
                  <Link to={`?part=${part.number}`} className="floor__room">
                    <span className="visually-hidden">
                      Part {part.number}
                      {isDone ? ', done:' : ':'}{' '}
                    </span>
                    {isDone && words.length > 0
                      ? words.map((w) => (
                          <span key={w.text} className="floor__word">
                            <b lang={lang}>{w.text}</b> {w.roman}
                          </span>
                        ))
                      : [first, ...rest].join(' · ')}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      <VoiceNote language={language} />
    </section>
  );
}

/** Where to go once every lamp is lit. */
function NextLesson({ course, lesson, linkRef }: Props & { linkRef?: Ref<HTMLAnchorElement> }) {
  const after = nextLessonOf(course, lesson);
  return (
    <Link ref={linkRef} to={after ? `${course.path}/${after.slug}` : course.reviewPath} className="btn btn-primary btn-large">
      {after ? (
        <>
          Next: {after.title}
          <Icon name="arrow" />
        </>
      ) : (
        'Review now'
      )}
    </Link>
  );
}

/** Loading old words for a part must not hold it up for long. */
const LOAD_LIMIT_MS = 5000;
const DUE_WORDS = 12;

/** The course with the units that teach the cards due now and the lesson before. Without a connection, just the lesson's own unit. */
async function withOldWords(course: Course, lesson: CourseLesson, cards: Record<string, Card>): Promise<Course> {
  const own = course.units.find((u) => u.lessons.includes(lesson))!.number!;
  const due = dueElsewhere(cards, lesson, Date.now());
  const patterns = due.filter((id) => id.startsWith('zh:lesson:')).slice(0, 1);
  const words = due.filter((id) => !id.startsWith('zh:lesson:')).slice(0, DUE_WORDS);
  const late = new Promise<Course>((resolve) => setTimeout(() => resolve(course), LOAD_LIMIT_MS));
  return Promise.race([loadCards([...words, ...patterns], own > 1 ? [own - 1, own] : [own]), late]).catch(() => course);
}

type Step = 'study' | 'quiz' | 'dialogue' | 'done';
interface Outcome extends QuizResult {
  missed: HangulItem[];
  /** The lesson was already complete before this round. */
  repeat: boolean;
  /** This part was not done before, so its lamp lights up now. */
  lights: boolean;
}

function PartRun({ course, lesson, parts, part }: Props & { parts: LessonPart[]; part: LessonPart }) {
  const { state, finishPart } = useProgress();
  const voice = useVoice(course.language);
  const { lang, language, path } = course;
  const cards = useMemo(() => (part.kind === 'words' ? cardsOf(lesson, part.from, part.to) : []), [lesson, part]);
  const hasGrammar = part.number === grammarPart(lesson);
  const isLast = part.number === parts.length;
  /** What is taught before the questions: a card for each radical and word, then the grammar page. */
  const screens = cards.length + (hasGrammar ? 1 : 0);
  const hasStudy = screens > 0;
  const [step, setStep] = useState<Step>(hasStudy ? 'study' : 'quiz');
  const [cardAt, setCardAt] = useState(0);
  const [dialogueView, setDialogueView] = useState({ pinyin: true, english: true });
  const [round, setRound] = useState(0);
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const answers = useRef<{ question: Question; correct: boolean }[]>([]);

  const card = cards[cardAt];
  const known = useMemo(() => knownCharacters(lesson, card?.word ?? 0), [lesson, card]);

  // Every screen starts at the top. The main button takes focus, so Enter moves on, without scrolling to it.
  const mainButton = useRef<HTMLButtonElement>(null);
  const mainLink = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    (mainButton.current ?? mainLink.current)?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [step, cardAt]);

  // Fetch the old words while the new ones are being taught.
  useEffect(() => {
    if (hasStudy) void withOldWords(course, lesson, state.srs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Built once per round: saving the part changes the cards, which must not reshuffle the quiz.
  useEffect(() => {
    if (step !== 'quiz') return;
    let active = true;
    answers.current = [];
    setQuestions(null);
    void withOldWords(course, lesson, state.srs).then((full) => active && setQuestions(buildPartQuiz(full, lesson, part, { cards: state.srs, listen: voice })));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, round]);

  const here = `${path}/${lesson.slug}`;
  const partLabel = `Part ${part.number} of ${parts.length}`;
  const label = `${lesson.title} · ${partLabel}`;

  const save = () => {
    const taught = lesson.words.slice(part.from, part.to).map((w) => course.wordId(w.text));
    const newWordIds = part.kind === 'words' ? taught : [];
    const grades = gradePart(answers.current, lesson, (id) => newWordIds.includes(id) && !state.srs[id]);
    const result: PartResult = { lessonId: lesson.id, part: part.number, partCount: parts.length, newWordIds, ...grades };
    const failed = new Set(grades.results.filter((r) => !r.passed && (state.srs[r.id] || newWordIds.includes(r.id))).map((r) => r.id));
    const missed = new Map(answers.current.filter((a) => askedWord(a.question) && failed.has(a.question.item.id)).map((a) => [a.question.item.id, a.question.item]));
    const before = doneParts(state, lesson.id, parts.length);
    setOutcome({
      correct: answers.current.filter((a) => a.correct).length,
      total: answers.current.length,
      missed: [...missed.values()],
      repeat: before.size === parts.length,
      lights: !before.has(part.number),
    });
    finishPart(result);
    setStep('done');
  };

  const again = () => {
    setCardAt(0);
    setOutcome(null);
    setQuestions(null);
    setRound(round + 1);
    setStep(hasStudy ? 'study' : 'quiz');
  };

  if (step === 'quiz') {
    if (questions) {
      return (
        <QuizRunner
          key={round}
          questions={questions}
          label={label}
          language={language}
          exitTo={here}
          onAnswer={(question, correct) => answers.current.push({ question, correct })}
          onFinish={() => (isLast ? setStep('dialogue') : save())}
        />
      );
    }
    return (
      <section className="page quiz-page">
        <p className="muted" role="status">
          Loading questions…
        </p>
      </section>
    );
  }

  if (step === 'done' && outcome) {
    const done = doneParts(state, lesson.id, parts.length);
    const complete = done.size === parts.length && !outcome.repeat;
    // Go on from here first; parts skipped earlier come after.
    const left = outcome.repeat ? parts.slice(part.number) : [...parts.slice(part.number), ...parts].filter((p) => !done.has(p.number));
    const nextPart = left[0];
    return (
      <section className="page quiz-page lesson-done">
        <LessonTower
          mark={unitOfLesson(course, lesson).lessons.indexOf(lesson) + 1}
          done={done.size === parts.length}
          lamps={{ done: done.size, total: parts.length }}
          lighting={outcome.lights}
        />
        <h1>{complete ? 'Lesson complete' : `${partLabel} done`}</h1>
        {!complete && !outcome.repeat && <p className="visually-hidden">{`${done.size} of ${parts.length} parts done`}</p>}
        <p className="muted">
          {outcome.correct} of {outcome.total} right on the first try.
          {complete && (
            <>
              {' '}
              The <span lang={lang}>{lesson.pattern}</span> pattern is now in your review deck.
            </>
          )}
        </p>
        <div className="button-row">
          {nextPart ? (
            <Link ref={mainLink} to={`${here}?part=${nextPart.number}`} className="btn btn-primary btn-large">
              Start part {nextPart.number}
              <Icon name="arrow" />
            </Link>
          ) : (
            <NextLesson course={course} lesson={lesson} linkRef={mainLink} />
          )}
          <button className="btn" onClick={again}>
            Do this part again
          </button>
          <Link to={complete ? path : here} className="btn btn-ghost">
            {complete ? 'All lessons' : 'Back to the lesson'}
          </Link>
        </div>
        {outcome.missed.length > 0 && (
          <div className="card missed">
            <h2>These will come back soon</h2>
            <ul className="missed__list">
              {outcome.missed.map((item) => (
                <li key={item.id}>
                  <b lang={lang}>{item.text}</b>
                  <span>{item.roman}</span>
                  <span className="muted">{item.meaning}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    );
  }

  const inDialogue = step === 'dialogue';
  const isLastScreen = cardAt >= screens - 1;
  const total = screens + 1;
  const now = inDialogue ? total : cardAt + 1;
  const heading = inDialogue ? 'Dialogue' : !card ? 'Grammar' : card.radical ? 'New radical' : `Word ${card.word - part.from + 1} of ${part.to - part.from}`;
  const forward = () => (inDialogue ? save() : isLastScreen ? setStep('quiz') : setCardAt(cardAt + 1));

  return (
    <section className="page quiz-page">
      <div className="quiz-bar">
        <Link to={here} className="icon-button" aria-label="Leave">
          <Icon name="x" />
        </Link>
        <span className="progress" role="progressbar" aria-label="Part progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={now}>
          <span className="progress__bar" style={{ width: `${(now / total) * 100}%` }} />
        </span>
        <span className="quiz-bar__count">{heading}</span>
      </div>

      <article className="card study" aria-live={card && !inDialogue ? undefined : 'polite'}>
        <p className="eyebrow">{label}</p>
        {inDialogue ? (
          <DialogueScreen lesson={lesson} lang={lang} language={language} markNew view={dialogueView} onView={setDialogueView} />
        ) : !card ? (
          <GrammarScreen lesson={lesson} lang={lang} language={language} />
        ) : card.radical ? (
          <RadicalPlayer key={card.radical.id} radical={card.radical} />
        ) : (
          <WordPlayer key={lesson.words[card.word].text} word={lesson.words[card.word]} known={known} />
        )}
      </article>

      <div className="quiz-nav">
        {inDialogue ? (
          <span />
        ) : cardAt > 0 ? (
          <button className="btn" onClick={() => setCardAt(cardAt - 1)}>
            <Icon name="back" />
            Back
          </button>
        ) : (
          <Link to={here} className="btn">
            <Icon name="back" />
            Back
          </Link>
        )}
        <button ref={mainButton} className="btn btn-primary btn-large" onClick={forward}>
          {inDialogue ? 'Finish' : isLastScreen ? 'Start the quiz' : !cards[cardAt + 1] ? 'Grammar' : cards[cardAt + 1].radical ? 'Next radical' : 'Next word'}
          <Icon name="arrow" />
        </button>
      </div>
      {!inDialogue && !isLastScreen && (
        <p className="skip-row">
          <button className="btn btn-ghost" onClick={() => setStep('quiz')}>
            Skip to the quiz
          </button>
        </p>
      )}
    </section>
  );
}
