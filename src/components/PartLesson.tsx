import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { loadCards } from '../lib/chineseCourse';
import { unitOfLesson, type Course, type CourseLesson } from '../lib/course';
import type { HangulItem } from '../lib/hangul';
import type { Question } from '../lib/hangulQuiz';
import { cardsOf, doneParts, grammarPart, lessonParts, type LessonPart, type PartResult } from '../lib/lessonParts';
import { askedWord, buildPartQuiz, dueElsewhere, gradePart } from '../lib/partQuiz';
import { withRecordings } from '../lib/recordings';
import { useVoice } from '../lib/speech';
import type { Card } from '../lib/srs';
import { knownCharacters } from '../lib/wordScenes';
import { practisesWriting } from '../lib/writing';
import { useProgress } from '../state/ProgressContext';
import { Lightstick } from './Concert';
import { FinishScreen } from './FinishScreen';
import { Icon } from './Icon';
import { LessonTower } from './LessonTower';
import { DialogueScreen, GrammarScreen } from './LessonScreens';
import { Loading } from './Loading';
import { QuizRunner, type QuizResult } from './QuizRunner';
import { RadicalPlayer } from './RadicalPlayer';
import { SyllablePlayer } from './korean/SyllablePlayer';
import { WordPlayer } from './WordPlayer';
import { WritingPage } from './WritingPage';

interface Props {
  course: Course;
  lesson: CourseLesson;
}

/**
 * A lesson studied in short parts (see lessonParts.ts): radicals and words, in one part the grammar page, then
 * questions, and last the dialogue. Opening a lesson goes straight into its first part not done yet. When all are done
 * it is a review: the questions of the last part, which ask every word. `?part=2` opens one part.
 */
export function PartLessonFlow({ course, lesson }: Props) {
  const { state } = useProgress();
  const [params] = useSearchParams();
  const parts = useMemo(() => lessonParts(lesson.words.length), [lesson]);
  // Chosen once: finishing the part must not swap it for the next one under the end screen.
  const [next] = useState(() => {
    const done = doneParts(state, lesson.id, parts.length);
    return parts.find((p) => !done.has(p.number));
  });
  const asked = parts.find((p) => String(p.number) === params.get('part'));
  const part = asked ?? next ?? parts[parts.length - 1];
  return <PartRun key={part.number} course={course} lesson={lesson} parts={parts} part={part} review={!asked && !next} />;
}

/** Loading old words for a part must not hold it up for long. */
const LOAD_LIMIT_MS = 5000;
const DUE_WORDS = 12;

/** The course with the units that teach the cards due now and the lesson before. Without a connection, just the lesson's own unit. */
async function withOldWords(course: Course, lesson: CourseLesson, cards: Record<string, Card>): Promise<Course> {
  // The Korean course comes with the app, so its old words are already here.
  if (course.language === 'ko') return course;
  const own = course.units.find((u) => u.lessons.includes(lesson))!.number!;
  const due = dueElsewhere(cards, lesson, Date.now());
  const patterns = due.filter((id) => id.startsWith('zh:lesson:')).slice(0, 1);
  const words = due.filter((id) => !id.startsWith('zh:lesson:')).slice(0, DUE_WORDS);
  const late = new Promise<Course>((resolve) => setTimeout(() => resolve(course), LOAD_LIMIT_MS));
  return Promise.race([loadCards([...words, ...patterns], own > 1 ? [own - 1, own] : [own]), late]).catch(() => course);
}

type Step = 'study' | 'quiz' | 'dialogue' | 'done';
interface Outcome extends QuizResult {
  /** The words asked, and the ids of those that will come back soon. */
  words: HangulItem[];
  missed: string[];
  /** The lesson was already complete before this round. */
  repeat: boolean;
  /** This part was not done before, so its lamp lights up now. */
  lights: boolean;
}

function PartRun({ course, lesson, parts, part, review }: Props & { parts: LessonPart[]; part: LessonPart; review: boolean }) {
  const { state, finishPart, logStudy } = useProgress();
  const [params] = useSearchParams();
  const voice = useVoice(course.language);
  const { lang, language, path } = course;
  const cards = useMemo(() => (part.kind === 'words' ? cardsOf(lesson, part.from, part.to) : []), [lesson, part]);
  const hasGrammar = part.number === grammarPart(lesson);
  const isLast = part.number === parts.length;
  const hasWriting = cards.length > 0 && practisesWriting(unitOfLesson(course, lesson));
  /** What is taught before the questions: a card for each radical and word, the page to write them, then the grammar page. */
  const screens = cards.length + (hasWriting ? 1 : 0) + (hasGrammar ? 1 : 0);
  const hasStudy = screens > 0 && !review;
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
    void withOldWords(course, lesson, state.srs)
      .then((full) => withRecordings(buildPartQuiz(full, lesson, part, { cards: state.srs, listen: voice, sounds: true })))
      .then((list) => active && setQuestions(list));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, round]);

  // Back to this lesson's tower on the map, or to the study plan it was opened from.
  const Piece = language === 'ko' ? Lightstick : LessonTower;
  const map = params.has('plan') ? `/${language}/plan` : `${path}?level=${unitOfLesson(course, lesson).level.replace(/\D+/, '')}#${lesson.id}`;
  const partLabel = review ? 'Review' : `Part ${part.number} of ${parts.length}`;
  const label = `${lesson.title} · ${partLabel}`;

  const save = () => {
    const taught = lesson.words.slice(part.from, part.to).map((w) => course.wordId(w.text));
    const newWordIds = part.kind === 'words' ? taught : [];
    const grades = gradePart(answers.current, lesson, (id) => newWordIds.includes(id) && !state.srs[id]);
    const result: PartResult = { lessonId: lesson.id, part: part.number, partCount: parts.length, newWordIds, ...grades };
    const failed = new Set(grades.results.filter((r) => !r.passed && (state.srs[r.id] || newWordIds.includes(r.id))).map((r) => r.id));
    const words = new Map(answers.current.filter((a) => askedWord(a.question)).map((a) => [a.question.item.id, a.question.item]));
    const before = doneParts(state, lesson.id, parts.length);
    setOutcome({
      correct: answers.current.filter((a) => a.correct).length,
      total: answers.current.length,
      words: [...words.values()],
      missed: [...failed],
      repeat: before.size === parts.length,
      lights: !before.has(part.number),
    });
    finishPart(result);
    const right = answers.current.filter((a) => a.correct).length;
    logStudy({ kind: 'lesson', words: newWordIds.length, score: (right / answers.current.length) * 100, slug: lesson.slug, part: part.number }, language);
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
          exitTo={map}
          onAnswer={(question, correct) => answers.current.push({ question, correct })}
          onFinish={() => (isLast ? setStep('dialogue') : save())}
        />
      );
    }
    return <Loading label="Loading questions…" />;
  }

  if (step === 'done' && outcome) {
    const done = doneParts(state, lesson.id, parts.length);
    const complete = done.size === parts.length && !outcome.repeat;
    return (
      <FinishScreen
        kind="lesson"
        title={complete ? 'Lesson complete' : `${partLabel} done`}
        score={outcome}
        art={
          <Piece
            mark={unitOfLesson(course, lesson).lessons.indexOf(lesson) + 1}
            done={done.size === parts.length}
            lamps={{ done: done.size, total: parts.length }}
            lighting={outcome.lights}
          />
        }
        words={outcome.words}
        missed={new Set(outcome.missed)}
        lang={lang}
        actions={
          <>
            <Link ref={mainLink} to={map} className="btn btn-primary btn-large">
              Continue
              <Icon name="arrow" />
            </Link>
            <button className="btn btn-large" onClick={again}>
              {review ? 'Review again' : 'Do this part again'}
            </button>
          </>
        }
      >
        {!complete && !outcome.repeat && <span className="visually-hidden">{`${done.size} of ${parts.length} parts done. `}</span>}
        {complete && (
          <>
            The <span lang={lang}>{lesson.pattern}</span> pattern is now in your review deck.
          </>
        )}
      </FinishScreen>
    );
  }

  const inDialogue = step === 'dialogue';
  const writing = hasWriting && cardAt === cards.length;
  const isLastScreen = cardAt >= screens - 1;
  const total = screens + 1;
  const now = inDialogue ? total : cardAt + 1;
  const heading = inDialogue ? 'Dialogue' : writing ? 'Writing' : !card ? 'Grammar' : card.radical ? 'New radical' : `Word ${card.word - part.from + 1} of ${part.to - part.from}`;
  const forward = () => (inDialogue ? save() : isLastScreen ? setStep('quiz') : setCardAt(cardAt + 1));

  return (
    <section className="page quiz-page">
      <div className="quiz-bar">
        <Link to={map} className="icon-button" aria-label="Leave">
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
        ) : writing ? (
          <WritingPage words={lesson.words.slice(part.from, part.to).map((word, i) => ({ word, known: knownCharacters(lesson, part.from + i) }))} lang={lang} language={language} />
        ) : !card ? (
          <GrammarScreen lesson={lesson} lang={lang} language={language} />
        ) : card.radical ? (
          <RadicalPlayer key={card.radical.id} radical={card.radical} />
        ) : language === 'ko' ? (
          <SyllablePlayer key={lesson.words[card.word].text} word={lesson.words[card.word]} />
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
          <Link to={map} className="btn">
            <Icon name="back" />
            Back
          </Link>
        )}
        <button ref={mainButton} className="btn btn-primary btn-large" onClick={forward}>
          {inDialogue ? 'Finish' : isLastScreen ? 'Start the quiz' : hasWriting && cardAt + 1 === cards.length ? 'Write' : !cards[cardAt + 1] ? 'Grammar' : cards[cardAt + 1].radical ? 'Next radical' : 'Next word'}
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
