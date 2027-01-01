import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { t } from '../../lib/i18n';
import { HANGUL_UNITS, type HangulItem, type HangulUnit } from '../../lib/hangul';
import { buildHangulQuiz } from '../../lib/hangulPartQuiz';
import type { Question } from '../../lib/hangulQuiz';
import { JAMO } from '../../lib/jamo';
import { doneParts, lessonParts, type LessonPart } from '../../lib/lessonParts';
import { useKoreanVoice } from '../../lib/speech';
import { useProgress } from '../../state/ProgressContext';
import { Lightstick } from '../Concert';
import { FinishScreen } from '../FinishScreen';
import { Icon } from '../Icon';
import { QuizRunner, type QuizResult } from '../QuizRunner';
import { WritingPage } from '../WritingPage';
import { LetterBuild } from './LetterBuild';
import { SoundButton, VoiceNote } from './SoundButton';
import { SyllablePlayer } from './SyllablePlayer';

const NOTHING: ReadonlySet<string> = new Set();
/** The letter card for a letter; a block or word is taught like the words of the course. */
const wordOf = (item: HangulItem) => ({ text: item.text, roman: item.roman, en: item.meaning ?? '', note: item.sound });

/** A Hangul unit studied in short parts, opened straight from the map like the lessons (see PartLesson.tsx). */
export function HangulLesson({ unit }: { unit: HangulUnit }) {
  const { state } = useProgress();
  const [params] = useSearchParams();
  const parts = useMemo(() => lessonParts(unit.items.length), [unit]);
  // Chosen once: finishing the part must not swap it for the next one under the end screen.
  const [next] = useState(() => {
    const done = doneParts(state, unit.id, parts.length, unit.items.map((i) => i.id));
    return parts.find((p) => !done.has(p.number));
  });
  const asked = parts.find((p) => String(p.number) === params.get('part'));
  const part = asked ?? next ?? parts[parts.length - 1];
  return <HangulPart key={part.number} unit={unit} parts={parts} part={part} review={!asked && !next} />;
}

/** A letter is played inside a word, so the button says which one. */
const HearIn = ({ word }: { word: string }) => (
  <span>
    {t('Hear it in')}{' '}<span lang="ko">{word}</span>
  </span>
);

type Step = 'study' | 'quiz' | 'done';

function HangulPart({ unit, parts, part, review }: { unit: HangulUnit; parts: LessonPart[]; part: LessonPart; review: boolean }) {
  const { state, finishPart, logStudy } = useProgress();
  const [params] = useSearchParams();
  const voice = useKoreanVoice();
  const items = unit.items.slice(part.from, part.to);
  const ids = unit.items.map((i) => i.id);
  const [step, setStep] = useState<Step>(review ? 'quiz' : 'study');
  const [at, setAt] = useState(0);
  const [round, setRound] = useState(0);
  const build = () => buildHangulQuiz(unit, part, { cards: state.srs, listen: voice });
  const [questions, setQuestions] = useState<Question[]>(() => (review ? build() : []));
  const [outcome, setOutcome] = useState<(QuizResult & { words: HangulItem[]; repeat: boolean; lights: boolean }) | null>(null);
  const answers = useRef<{ question: Question; correct: boolean }[]>([]);

  const mainButton = useRef<HTMLButtonElement>(null);
  const mainLink = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    (mainButton.current ?? mainLink.current)?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [step, at]);

  const number = HANGUL_UNITS.indexOf(unit) + 1;
  const map = params.has('plan') ? '/ko/plan' : `/ko/lessons?level=hangul#${unit.id}`;
  const partLabel = review ? t('Review') : t('Part {0} of {1}', part.number, parts.length);
  const label = `${unit.title} · ${partLabel}`;

  const startQuiz = () => {
    answers.current = [];
    setQuestions(build());
    setRound(round + 1);
    setStep('quiz');
  };

  const save = () => {
    const graded = new Map<string, boolean[]>();
    for (const { question, correct } of answers.current) graded.set(question.item.id, [...(graded.get(question.item.id) ?? []), correct]);
    const newWordIds = items.map((i) => i.id);
    // A letter taught just now may be missed once; one from before may not.
    const results = [...graded].map(([id, list]) => ({
      id,
      passed: newWordIds.includes(id) && !state.srs[id] ? list.filter(Boolean).length > list.length / 2 : list.every(Boolean),
    }));
    const before = doneParts(state, unit.id, parts.length, ids);
    const right = answers.current.filter((a) => a.correct).length;
    const total = answers.current.length;
    setOutcome({
      correct: right,
      total,
      words: [...new Map(answers.current.map((a) => [a.question.item.id, a.question.item])).values()],
      repeat: before.size === parts.length,
      lights: !before.has(part.number),
    });
    finishPart({ lessonId: unit.id, part: part.number, partCount: parts.length, newWordIds, results, sentences: { right: 0, total: 0 }, cardsOnly: true });
    logStudy({ kind: 'lesson', words: review ? 0 : items.length, score: (right / total) * 100, slug: unit.slug, part: part.number }, 'ko');
    setStep('done');
  };

  if (step === 'quiz') {
    return (
      <QuizRunner
        key={round}
        questions={questions}
        label={label}
        exitTo={map}
        onAnswer={(question, correct) => answers.current.push({ question, correct })}
        onFinish={save}
      />
    );
  }

  if (step === 'done' && outcome) {
    const done = doneParts(state, unit.id, parts.length, ids);
    const complete = done.size === parts.length && !outcome.repeat;
    return (
      <FinishScreen
        kind="lesson"
        title={complete ? t('Unit complete') : t('{0} done', partLabel)}
        score={outcome}
        art={<Lightstick mark={unit.glyph} lang="ko" done={done.size === parts.length} lamps={{ done: done.size, total: parts.length }} lighting={outcome.lights} />}
        words={outcome.words}
        lang="ko"
        actions={
          <>
            <Link ref={mainLink} to={map} className="btn btn-primary btn-large">
              {t('Continue')}
              <Icon name="arrow" />
            </Link>
            <button
              className="btn btn-large"
              onClick={() => {
                setAt(0);
                setOutcome(null);
                if (review) startQuiz();
                else setStep('study');
              }}
            >
              {review ? t('Review again') : t('Do this part again')}
            </button>
          </>
        }
      >
        {!complete && !outcome.repeat && <span className="visually-hidden">{t('{0} of {1} parts done. ', done.size, parts.length)}</span>}
      </FinishScreen>
    );
  }

  /** The letters, the page to write them, and in the first part how they work. */
  const screens = items.length + 1 + (part.number === 1 ? 1 : 0);
  const item = items[at];
  const writing = at === items.length;
  const isLast = at === screens - 1;
  const total = screens + 1;
  const letter = unit.items.every((i) => JAMO[i.text]) ? t('Letter') : t('Word');

  return (
    <section className="page quiz-page">
      <div className="quiz-bar">
        <Link to={map} className="icon-button" aria-label={t('Leave')}>
          <Icon name="x" />
        </Link>
        <span className="progress" role="progressbar" aria-label={t('Part progress')} aria-valuemin={0} aria-valuemax={total} aria-valuenow={at + 1}>
          <span className="progress__bar" style={{ width: `${((at + 1) / total) * 100}%` }} />
        </span>
        <span className="quiz-bar__count">{item ? t('{0} {1} of {2}', letter, at + 1, items.length) : writing ? t('Writing') : t('How it works')}</span>
      </div>

      <article className={`card study${item && JAMO[item.text] ? ' letter-card' : ''}`} aria-live="polite">
        <p className="eyebrow">{label}</p>
        {writing ? (
          // Longer words are written once: their syllables were practised one by one.
          <WritingPage words={items.map((i) => ({ word: { ...wordOf(i), note: undefined }, known: [...i.text].length > 1 ? new Set(i.text) : NOTHING, example: i.example?.word }))} lang="ko" language="ko" />
        ) : !item ? (
          <>
            <h2>
              {t('Unit {0}: {1}', number, unit.title)}
            </h2>
            {unit.intro.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            <VoiceNote />
          </>
        ) : JAMO[item.text] ? (
          <>
            <LetterBuild key={item.id} text={item.text} />
            <p className="letter-card__roman">
              <span className="letter-card__char" lang="ko">
                {item.text}
              </span>
              {item.roman}
            </p>
            <p className="letter-card__sound muted">{item.sound}</p>
            {item.example && <SoundButton text={item.example.word} label={<HearIn word={item.example.word} />} />}
            {item.example && (
              <p className="letter-card__example">
                Example: <span lang="ko">{item.example.word}</span> · {item.example.roman} · {item.example.meaning}
              </p>
            )}
          </>
        ) : (
          <SyllablePlayer key={item.id} word={wordOf(item)} letters example={item.example} />
        )}
      </article>

      <div className="quiz-nav">
        {at > 0 ? (
          <button className="btn" onClick={() => setAt(at - 1)}>
            <Icon name="back" />
            {t('Back')}
          </button>
        ) : (
          <Link to={map} className="btn">
            <Icon name="back" />
            {t('Back')}
          </Link>
        )}
        <button ref={mainButton} className="btn btn-primary btn-large" onClick={() => (isLast ? startQuiz() : setAt(at + 1))}>
          {isLast ? t('Start the quiz') : at + 1 === items.length ? t('Write') : writing ? t('How it works') : t('Next')}
          <Icon name="arrow" />
        </button>
      </div>
      {!isLast && (
        <p className="skip-row">
          <button className="btn btn-ghost" onClick={startQuiz}>
            {t('Skip to the quiz')}
          </button>
        </p>
      )}
    </section>
  );
}
