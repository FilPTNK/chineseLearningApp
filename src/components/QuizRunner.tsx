import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../lib/i18n';
import type { Question, QuestionKind } from '../lib/hangulQuiz';
import { BLANK } from '../lib/course';
import { LANGUAGE_INFO, type Language } from '../lib/language';
import { playSyllable, stopRecording } from '../lib/recordings';
import { tonesDiffer } from '../lib/sounds';
import { playSfx } from '../lib/sfx';
import { fits, swapped } from '../lib/typing';
import { speak } from '../lib/speech';
import { Icon } from './Icon';
import { MatchBoard } from './MatchBoard';
import { ToneLine } from './ToneLine';

/** Only some lessons are written by hand, so the drawing code loads when it is needed. */
const TypeAnswer = lazy(() => import('./TypeAnswer'));
const WriteAnswer = lazy(() => import('./WriteAnswer'));
/** Only Chinese lessons ask about radicals. */
const RadicalPicture = lazy(() => import('./RadicalPicture').then((m) => ({ default: m.RadicalPicture })));

export interface QuizResult {
  /** Questions answered right on the first try. */
  correct: number;
  total: number;
}

interface Props {
  questions: Question[];
  language?: Language;
  /** Shown above each question, for example the unit name. */
  label: string;
  exitTo: string;
  /** Called once per question, on its first answer only. */
  onAnswer?: (question: Question, correct: boolean) => void;
  onFinish: (result: QuizResult) => void;
}

const PROMPT: Record<QuestionKind, string> = {
  read: t('How is this read?'),
  listen: t('Which one did you hear?'),
  spell: t('Build the word'),
  meaning: t('What does this mean?'),
  fill: t('Fill in the blank'),
  conjugate: t('Pick the right form'),
  order: t('Put the words in order'),
  translate: t('Which sentence means this?'),
  hear: t('What did you hear?'),
  choice: t('Pick the right answer'),
  pick: t('Which word means this?'),
  match: t('Match the words with their meanings'),
  write: t('Write this word'),
  finish: t('Write the missing part'),
  dictate: t('Write what you hear'),
  radical: t('What does this radical mean?'),
  use: t('Fill in the blank'),
  reply: t('What do you answer?'),
  situation: t('What do you say?'),
  sound: t('Which one did you hear?'),
  type: t('Write this in Chinese'),
  free: t('Answer in your own words'),
};

/** Kinds whose options are in the script being taught (the rest offer romanization or English). */
const SCRIPT_OPTIONS = new Set<QuestionKind>(['listen', 'fill', 'conjugate', 'translate', 'pick', 'use', 'reply', 'situation']);
const BY_HAND = new Set<QuestionKind>(['write', 'finish', 'dictate']);
const TYPED = new Set<QuestionKind>(['type', 'free']);
const TILES = new Set<QuestionKind>(['spell', 'order']);

/** A sentence with its ___ blank drawn as a box, showing the picked answer once there is one. */
function Blanked({ text, filled }: { text: string; filled: string | null }) {
  const [before, after = ''] = text.split(BLANK);
  return (
    <>
      {before}
      <span className={`blank${filled ? ' is-filled' : ''}`}>{filled ?? <span className="visually-hidden">{t('blank')}</span>}</span>
      {after}
    </>
  );
}

/**
 * Runs a list of questions. A missed question comes back once at the end, so the learner
 * always finishes on a right answer. Keys 1–9 pick an option or tile, Backspace takes a tile back,
 * Enter continues. Matching questions never come back: the last pair is always a given. Each answer plays a short sound (unless sounds are off in Settings).
 */
export function QuizRunner({ questions, language = 'ko', label, exitTo, onAnswer, onFinish }: Props) {
  const [queue, setQueue] = useState(questions);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  /** Spell questions: indexes of the tiles placed so far, in order. */
  const [tiles, setTiles] = useState<number[]>([]);
  const [correct, setCorrect] = useState(0);
  /** The sound being compared after an answer, and how often one was played, to draw its tone again. */
  const [compared, setCompared] = useState({ option: '', run: 0 });
  const answered = useRef(new Set<Question>());
  const continueRef = useRef<HTMLButtonElement>(null);

  /** The learner can't write now: ask the rest of the round in ways to tap. */
  const [tapOnly, setTapOnly] = useState(false);

  const asked = queue[index];
  const question = (tapOnly && asked?.fallback) || asked;
  const lang = LANGUAGE_INFO[language].lang;
  const right = (option: string) => (question?.fits !== undefined ? fits(option, question.fits) : option === question?.answer || Boolean(question?.accept?.includes(option)));
  const isRight = picked !== null && right(picked);
  /** An answer of the learner's own that we can't judge: it is compared with a good one, and counts for nothing. */
  const open = question?.kind === 'free' && picked !== null && !isRight;
  const tiled = question ? TILES.has(question.kind) : false;
  const pieces = question?.pieces ?? [...(question?.answer ?? '')];
  const joiner = question?.kind === 'order' && language === 'ko' ? ' ' : '';
  const slots = tiled ? pieces.length : 0;

  /** Sound questions play one syllable, the others their word. */
  const listenTo = (q: Question) => (q.sounds ? void playSyllable(q.sounds[q.options.indexOf(q.answer)]) : void speak(q.item.say, language));

  // Listening questions play as soon as they appear.
  useEffect(() => {
    if (question?.kind === 'sound') {
      listenTo(question);
      return stopRecording;
    }
    if (question?.kind === 'listen' || question?.kind === 'dictate' || (question?.kind === 'hear' && !question.written)) speak(question.item.say, language);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question, language]);

  useEffect(() => {
    if (picked !== null) continueRef.current?.focus();
  }, [picked]);

  const choose = (option: string) => {
    if (picked !== null || !question) return;
    setPicked(option);
    const correct = right(option);
    const unsure = question.kind === 'free' && !correct;
    // The board has already played a sound for each pair.
    if (question.kind !== 'match' && !unsure) playSfx(correct ? 'correct' : 'wrong');
    // Letters and lone blocks (the items with an example word) stay silent: voices read them unclearly.
    if ((question.kind === 'pick' || question.kind === 'radical' || BY_HAND.has(question.kind) || TYPED.has(question.kind)) && !question.item.example) speak(question.item.say, language);
    if (!unsure && !answered.current.has(asked)) {
      answered.current.add(asked);
      onAnswer?.(question, correct);
      if (correct) setCorrect((n) => n + 1);
      if (!correct && question.kind !== 'match') setQueue((q) => [...q, asked]);
    }
  };

  const placeTile = (i: number) => {
    if (picked !== null || !question || tiles.includes(i)) return;
    const next = [...tiles, i];
    setTiles(next);
    if (next.length === slots) choose(next.map((t) => question.options[t]).join(joiner));
  };

  const removeTile = () => {
    if (picked === null) setTiles((t) => t.slice(0, -1));
  };

  const next = () => {
    setPicked(null);
    setTiles([]);
    setCompared({ option: '', run: 0 });
    if (index + 1 >= queue.length) onFinish({ correct, total: answered.current.size });
    else setIndex(index + 1);
  };

  /** The learner can't listen now: leave out this question and the other sound questions. */
  const skipSounds = () => {
    const left = queue.filter((q, i) => i < index || q.kind !== 'sound');
    setQueue(left);
    if (index >= left.length) onFinish({ correct, total: answered.current.size });
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.metaKey || event.ctrlKey || event.altKey || !question || question.kind === 'match') return;
      if (tiled && event.key === 'Backspace') return removeTile();
      const n = Number(event.key);
      if (picked !== null || !(n >= 1 && n <= question.options.length)) return;
      if (tiled) placeTile(n - 1);
      else choose(question.options[n - 1]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!question) return null;
  const { item, kind } = question;
  const mixedUp = kind === 'type' && picked !== null && !isRight ? swapped(picked, question.answer) : [];
  const isWord = [...item.text].length > 1;
  const spoken = question.word ?? { word: item.text, roman: item.roman, meaning: item.meaning };
  // Whole sentences to say stand under each other, so they don't break in the middle of a word.
  const long = kind === 'reply' || kind === 'situation' || question.options.some((o) => [...o].length > 12);
  const showTones = Boolean(question.sounds && tonesDiffer(question.sounds));
  const placed = tiles.map((t) => question.options[t]).join(joiner);

  return (
    <section className="page quiz-page">
      <div className="quiz-bar">
        <Link to={exitTo} className="icon-button" aria-label={t('Leave')}>
          <Icon name="x" />
        </Link>
        <span
          className="progress"
          role="progressbar"
          aria-label={t('Progress')}
          aria-valuemin={0}
          aria-valuemax={queue.length}
          aria-valuenow={index}
        >
          <span className="progress__bar" style={{ width: `${(index / queue.length) * 100}%` }} />
        </span>
        <span className="quiz-bar__count">
          {index + 1} / {queue.length}
        </span>
      </div>

      <div className="card quiz">
        <p className="eyebrow">{label}</p>
        <h1>{kind === 'hear' && question.written ? t('What does this sentence mean?') : kind === 'write' && !item.meaning ? t('Write this letter') : question.picture ? t('Which radical is this?') : PROMPT[kind]}</h1>
        {question.picture && (
          <svg className="quiz__picture" viewBox="0 0 1024 1024" role="img" aria-label={item.meaning} lang="vi">
            <Suspense fallback={null}>
              <RadicalPicture id={question.picture} />
            </Suspense>
          </svg>
        )}
        {(kind === 'read' || kind === 'meaning' || (kind === 'radical' && !question.picture)) && (
          <span className={`quiz__glyph${isWord ? ' quiz__glyph--word' : ''}`} lang={lang}>
            {item.text}
          </span>
        )}
        {kind === 'read' && question.hint && <p className="quiz__hint">{question.hint}</p>}
        {kind === 'hear' && question.written && (
          <div>
            <p className="quiz__sentence" lang={lang}>
              {question.full?.text}
            </p>
            <p className="quiz__hint">{question.full?.roman}</p>
          </div>
        )}
        {kind === 'pick' && <p className="quiz__sentence">{item.meaning}</p>}
        {(kind === 'write' || kind === 'finish') && (
          <p className="spell__target">
            <b>{item.roman}</b>
            {item.meaning && ` · “${item.meaning}”`}
          </p>
        )}
        {(kind === 'listen' || kind === 'sound' || kind === 'dictate' || (kind === 'hear' && !question.written)) && (
          <button type="button" className="quiz__listen" onClick={() => listenTo(question)} aria-label={t('Play the sound again')}>
            <Icon name="sound" />
          </button>
        )}
        {(kind === 'fill' || kind === 'use') && question.prompt && (
          <>
            <p className="quiz__sentence" lang={lang}>
              <Blanked text={question.prompt} filled={picked} />
            </p>
            <p className="quiz__hint">“{question.hint}”</p>
          </>
        )}
        {kind === 'conjugate' && (
          <>
            <p className="quiz__sentence" lang={lang}>
              {question.prompt}
            </p>
            <p className="quiz__hint">
              {question.hint} · “{question.full?.en}”
            </p>
          </>
        )}
        {(kind === 'reply' || kind === 'free') && (
          <div>
            <p className="quiz__sentence" lang={lang}>
              {question.prompt}
            </p>
            <p className="quiz__hint">{question.hint}</p>
          </div>
        )}
        {(kind === 'choice' || kind === 'situation') && <p className="quiz__sentence quiz__sentence--plain">{question.prompt}</p>}
        {(kind === 'translate' || kind === 'order' || kind === 'type') && <p className="quiz__sentence">“{question.prompt}”</p>}

        {BY_HAND.has(kind) ? (
          <Suspense fallback={<p className="muted">{t('Loading…')}</p>}>
            <WriteAnswer
              key={index}
              question={question}
              answered={picked !== null}
              onAnswer={(right) => choose(right ? question.answer : 'missed')}
              onCannotWrite={() => setTapOnly(true)}
            />
          </Suspense>
        ) : TYPED.has(kind) ? (
          <Suspense fallback={<p className="muted">{t('Loading…')}</p>}>
            <TypeAnswer key={index} answered={picked !== null} onAnswer={choose} />
          </Suspense>
        ) : kind === 'match' ? (
          <MatchBoard key={index} pairs={question.pairs ?? []} meanings={question.options} lang={lang} onDone={(clean) => choose(clean ? question.answer : 'missed')} />
        ) : tiled ? (
          <>
            {kind === 'spell' && (
              <p className="spell__target">
                <b>{question.word?.roman}</b> · “{question.word?.meaning}”
              </p>
            )}
            <div
              className={`spell__slots${kind === 'order' ? ' spell__slots--words' : ''}${picked === null ? '' : isRight ? ' is-correct' : ' is-wrong'}`}
              lang={lang}
              aria-label={t('Your {0}: {1}', kind === 'order' ? t('sentence') : t('word'), placed || t('empty'))}
              aria-live="polite"
            >
              {Array.from({ length: slots }, (_, i) => (
                <span key={i} className={`spell__slot${tiles[i] === undefined ? '' : ' is-filled'}`}>
                  {tiles[i] === undefined ? '' : question.options[tiles[i]]}
                </span>
              ))}
            </div>
            <div className={`choices choices--tiles${kind === 'order' ? ' choices--words' : ''}`} role="group" aria-label={kind === 'order' ? t('Words') : language === 'zh' ? t('Characters') : t('Syllables')}>
              {question.options.map((syllable, i) => (
                <button
                  key={i}
                  type="button"
                  className="choice choice--tile"
                  lang={lang}
                  disabled={picked !== null || tiles.includes(i)}
                  onClick={() => placeTile(i)}
                >
                  <kbd aria-hidden="true">{i + 1}</kbd>
                  {syllable}
                </button>
              ))}
            </div>
            <button type="button" className="btn btn-ghost spell__undo" onClick={removeTile} disabled={picked !== null || tiles.length === 0}>
              <Icon name="back" />
              {t('Take back')}
            </button>
          </>
        ) : (
          <div className={`choices${long ? ' choices--long' : ''}${kind === 'pick' || question.picture ? ' choices--glyphs' : ''}${showTones ? ' choices--tones' : ''}`} role="group" aria-label={t('Answers')}>
            {question.options.map((option, i) => {
              const state =
                picked === null ? '' : option === question.answer ? ' is-correct' : option === picked ? ' is-wrong' : '';
              return (
                <button
                  key={option}
                  type="button"
                  className={`choice${state}`}
                  lang={SCRIPT_OPTIONS.has(kind) || question.picture ? lang : kind === 'radical' || (kind === 'meaning' && item.also) ? 'vi' : undefined}
                  disabled={picked !== null}
                  aria-pressed={picked === option}
                  onClick={() => choose(option)}
                >
                  <kbd aria-hidden="true">{i + 1}</kbd>
                  {showTones && <ToneLine syllable={question.sounds![i]} />}
                  {option}
                  {state === ' is-correct' && <Icon name="check" />}
                  {state === ' is-wrong' && <Icon name="x" />}
                </button>
              );
            })}
          </div>
        )}
        {kind === 'sound' && picked === null && queue.some((q) => q.kind !== 'sound') && (
          <button type="button" className="btn btn-ghost" onClick={skipSounds}>
            {t('Can’t listen now')}
          </button>
        )}
      </div>

      {picked !== null && (
        <div className={`feedback ${open ? 'is-open' : isRight || kind === 'match' ? 'is-correct' : 'is-wrong'}`} role="status">
          <div>
            <p className="feedback__title">
              {!open && <Icon name={isRight || kind === 'match' ? 'check' : 'x'} />}
              {open ? t('Compare your answer with this one') : kind === 'match' ? t('All matched') : isRight ? t('Correct') : t('Not quite')}
            </p>
            {kind === 'match' ? (
              <p>{isRight ? t('Every pair on the first try.') : t('You found every pair.')}</p>
            ) : question.sounds ? (
              <>
                <p>
                  {t('You heard {0}.', <b>{question.answer}</b>)}{!isRight && t(' It will come back at the end.')}
                </p>
                <div className="compare" role="group" aria-label={t('Compare the sounds')}>
                  {question.options.map((option, i) => (
                    <button
                      key={option}
                      type="button"
                      className="btn"
                      aria-label={t('Play {0}', option)}
                      onClick={() => {
                        setCompared({ option, run: compared.run + 1 });
                        void playSyllable(question.sounds![i]);
                      }}
                    >
                      {showTones ? <ToneLine syllable={question.sounds![i]} run={compared.option === option ? compared.run : 0} /> : <Icon name="sound" />}
                      {option}
                    </button>
                  ))}
                </div>
              </>
            ) : question.full ? (
              <p>
                <span lang={lang}>{question.full.text}</span>
                {question.full.roman && ` · ${question.full.roman}`}
                {question.full.en && ` · “${question.full.en}”`}
                {question.note && ` ${question.note}`}
                {open && t(' Yours may be right too, so it doesn’t count.')}
                {mixedUp.map(([wrong, correct]) => t(' You typed {0} where {1} belongs.', wrong, correct))}
                {!isRight && !open && t(' It will come back at the end.')}
              </p>
            ) : (
              <p>
                <span lang={lang}>{spoken.word}</span>{' '}{t('is read')}{' '}<b>{spoken.roman}</b>
                {spoken.meaning ? t(' and means “{0}”.', spoken.meaning) : '. '}
                {!spoken.meaning && item.sound}
                {!isRight && t(' It will come back at the end.')}
              </p>
            )}
          </div>
          <button ref={continueRef} type="button" className="btn btn-primary btn-large" onClick={next}>
            {t('Continue')}
            <Icon name="arrow" />
          </button>
        </div>
      )}
    </section>
  );
}
