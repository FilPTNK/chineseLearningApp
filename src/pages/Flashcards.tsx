import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { plural, t } from '../lib/i18n';
import { FinishScreen } from '../components/FinishScreen';
import { Loading } from '../components/Loading';
import { vocabItem } from '../lib/vocabItem';
import { Icon } from '../components/Icon';
import { WordWriter } from '../components/WordWriter';
import { DECK_SETS } from '../lib/deckSets';
import { liveDecks } from '../lib/decks';
import {
  answer,
  currentCard,
  isFinished,
  remainingCount,
  startSession,
  type FlashcardFront,
  type FlashcardSession,
} from '../lib/flashcards';
import type { Word } from '../lib/types';
import { LANGUAGE_INFO, type Language } from '../lib/language';
import { setPaid, xpFor } from '../lib/rewards';
import { speak, useVoice } from '../lib/speech';
import { CHINESE_VOCAB } from '../lib/vocab';
import type { VocabSource } from '../lib/vocabSource';
import { useProgress } from '../state/ProgressContext';
import { useGame } from '../state/useGame';
import { useWords } from '../state/useWords';

interface Run {
  /** Changes for every new deck, so each one starts fresh. */
  id: number;
  name: string;
  session: FlashcardSession;
  /** Only the cards missed the last time. */
  missedOnly: boolean;
  /** The ready-made set this round pays for. */
  set?: string;
  /** Why it earns nothing. */
  unpaid?: string;
}

const COPY: Record<Language, { title: string; empty: string; fronts: Record<FlashcardFront, string> }> = {
  zh: {
    title: '字卡',
    empty: t('any HSK words'),
    fronts: { hanzi: t('Characters → meaning'), english: t('Meaning → characters') },
  },
  ko: {
    title: '단어 카드',
    empty: t('any words from your lessons or TOPIK 1–6'),
    fronts: { hanzi: t('Hangul → meaning'), english: t('Meaning → Hangul') },
  },
};

export function FlashcardsPage({ vocab = CHINESE_VOCAB }: { vocab?: VocabSource }) {
  const { language, levelOf } = vocab;
  const copy = COPY[language];
  const { lang } = LANGUAGE_INFO[language];
  const path = `/${language}/flashcards`;
  const { state, updateSettings } = useProgress();
  const [params] = useSearchParams();
  const front = state.settings.flashcardFront;
  const decks = liveDecks(state.decks, language);
  const sets = DECK_SETS[language];
  const { game } = useGame();
  /** The deck that was just saved in the editor. */
  const saved = params.get('deck');

  const [shuffled, setShuffled] = useState(true);
  const [run, setRun] = useState<Run | null>(null);

  const begin = (name: string, wordIds: string[], set: string | undefined, missedOnly = false) => {
    const unpaid = !set
      ? t('Decks you make yourself don’t earn XP.') + (sets.length ? t(' The ready-made sets do.') : '')
      : missedOnly
        ? t('Only the whole set earns XP.')
        : setPaid(game, set, new Date())
          ? t('This set has earned its XP for today. It earns again tomorrow.')
          : undefined;
    const ids = wordIds.filter((id) => levelOf(id) !== undefined);
    setRun((prev) => ({ id: (prev?.id ?? 0) + 1, name, session: startSession(ids, { shuffle: shuffled }), missedOnly, set, unpaid }));
    window.scrollTo(0, 0);
  };

  if (run) {
    return (
      <FlashcardRun
        key={run.id}
        run={run}
        vocab={vocab}
        front={front}
        onChange={(session) => setRun({ ...run, session })}
        onRestart={(wordIds, missedOnly) => begin(run.name, wordIds, run.set, missedOnly)}
        onExit={() => setRun(null)}
      />
    );
  }

  return (
    <section className="page flashcards flashcards--list">
      <header className="flashcards__head">
        <h1>
          {t('Flashcards')}<span className="h-zh" lang={lang} aria-hidden="true">{copy.title}</span>
        </h1>
        <div className="flashcards__options">
          <div className="segmented" role="radiogroup" aria-label={t('Side shown first')}>
            {(Object.keys(copy.fronts) as FlashcardFront[]).map((value) => (
              <button
                key={value}
                role="radio"
                aria-checked={front === value}
                className={front === value ? 'is-active' : ''}
                onClick={() => updateSettings({ flashcardFront: value })}
              >
                {copy.fronts[value]}
              </button>
            ))}
          </div>
          <label className="checkbox">
            <input type="checkbox" checked={shuffled} onChange={(e) => setShuffled(e.target.checked)} />
            {t('Shuffle cards')}
          </label>
        </div>
      </header>

      {sets.length > 0 && (
        <section aria-labelledby="ready-made">
          <h2 id="ready-made">{t('Ready-made sets')}</h2>
          <ul className="set-list">
            {sets.map((s) => {
              const paid = setPaid(game, s.id, new Date());
              return (
                <li key={s.id}>
                  <button type="button" className={`set-card set-card--${s.level}`} onClick={() => begin(s.name, s.wordIds, s.id)}>
                    <span className="set-card__cover" lang={lang} aria-hidden="true">
                      {s.glyph}
                    </span>
                    <span className="set-card__text">
                      <b>{s.name}</b>
                      <span className="muted">
                        {t('{0} · {1} words', vocab.levelName(s.level), s.wordIds.length)}
                      </span>
                      <span className={`set-card__xp${paid ? ' is-done' : ''}`}>
                        <Icon name={paid ? 'check' : 'bolt'} />
                        {paid ? t('Earned today') : t('Up to {0} XP', xpFor(s.wordIds.length, s.wordIds.length))}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby="own-decks">
        <h2 id="own-decks">{t('Your decks')}</h2>
        <p className="muted flashcards__note">
          {decks.length === 0 && t('No decks yet. Make one by picking {0}. ', copy.empty)}
          {sets.length > 0 && t('Decks you make yourself don’t earn XP.')}
        </p>
        <ul className="own-decks">
          {decks.map(([id, d]) => (
            <li key={id} className={`own-deck${id === saved ? ' is-saved' : ''}`}>
              <button type="button" className="own-deck__start" disabled={d.wordIds.length === 0} onClick={() => begin(d.name, d.wordIds, undefined)}>
                <span className="own-deck__icon" aria-hidden="true">
                  <Icon name="cards" />
                </span>
                <span className="own-deck__text">
                  <b>{d.name}</b>
                  <span className="muted">
                    {plural(d.wordIds.length, 'word')}
                  </span>
                </span>
              </button>
              <Link to={`${path}/decks/${id}`} className="icon-button" aria-label={t('Edit {0}', d.name)} title={t('Edit')}>
                <Icon name="pen" />
              </Link>
            </li>
          ))}
          <li>
            <Link to={`${path}/decks/new`} className="own-deck own-deck--new">
              <span className="own-deck__icon" aria-hidden="true">
                <Icon name="plus" />
              </span>
              <b>{t('New deck')}</b>
            </Link>
          </li>
        </ul>
      </section>
    </section>
  );
}

interface RunProps {
  run: Run;
  vocab: VocabSource;
  front: FlashcardFront;
  onChange: (session: FlashcardSession) => void;
  onRestart: (ids: string[], missedOnly: boolean) => void;
  onExit: () => void;
}

function FlashcardRun({ run, vocab, front, onChange, onRestart, onExit }: RunProps) {
  const { session } = run;
  const title = run.missedOnly ? t('{0} · missed', run.name) : run.name;
  const { words, error } = useWords(session.deck, vocab);
  const wordId = currentCard(session);
  const word = wordId ? words?.[wordId] : undefined;
  const known = session.deck.length - remainingCount(session);

  if (isFinished(session)) {
    const firstTry = session.deck.length - session.missed.length;
    return (
      <FinishScreen
        kind="cards"
        set={run.set}
        unpaid={run.unpaid}
        title={t('Deck complete')}
        score={{ correct: firstTry, total: session.deck.length }}
        words={session.deck.flatMap((id) => (words?.[id] ? [vocabItem(words[id])] : []))}
        lang={LANGUAGE_INFO[vocab.language].lang}
        actions={
          <>
            {session.missed.length > 0 && (
              <button className="btn btn-primary" onClick={() => onRestart(session.missed, true)}>
                {t('Review {0} missed', session.missed.length)}
              </button>
            )}
            <button
              className={`btn${session.missed.length ? '' : ' btn-primary'}`}
              onClick={() => onRestart(session.deck, run.missedOnly)}
            >
              {t('Go again')}
            </button>
            <button className="btn btn-ghost" onClick={onExit}>
              {t('Choose another deck')}
            </button>
          </>
        }
      />
    );
  }

  if (!word && !error) return <Loading label={t('Loading cards…')} />;
  if (!word) {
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

  return (
    <section className="page flashcards">
      <header className="practice__header">
        <h1>{title}</h1>
        <p className="muted" aria-live="polite">
          {t('{0} / {1} known', known, session.deck.length)}
        </p>
      </header>
      <div className="progress" aria-hidden="true">
        <div className="progress__bar" style={{ width: `${(known / session.deck.length) * 100}%` }} />
      </div>

      {/* Remount per turn so the next card never flashes its answer side. */}
      <FlashcardTurn
        key={session.index}
        word={word}
        language={vocab.language}
        front={front}
        onAnswer={(knew) => onChange(answer(session, knew))}
      />

      <div className="button-row">
        <button className="btn btn-ghost" onClick={onExit}>
          {t('End session')}
        </button>
      </div>
    </section>
  );
}

interface TurnProps {
  word: Word;
  language: Language;
  front: FlashcardFront;
  onAnswer: (knew: boolean) => void;
}

function FlashcardTurn({ word, language, front, onAnswer }: TurnProps) {
  const voice = useVoice(language, word.hanzi);
  const { lang } = LANGUAGE_INFO[language];
  const latin = language === 'zh' ? 'zh-Latn-pinyin' : 'ko-Latn';
  const { state } = useProgress();
  const [flipped, setFlipped] = useState(false);
  const [showStrokes, setShowStrokes] = useState(false);
  // The answer side is only rendered once revealed, so it can't be read early.
  const [revealed, setRevealed] = useState(false);

  const flip = () => {
    setFlipped((f) => !f);
    setRevealed(true);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target as HTMLElement;
      if (target.closest('input, select, textarea')) return;
      // Space/Enter on a focused button or link already clicks it.
      if ((e.key === ' ' || e.key === 'Enter') && !target.closest('button, a')) {
        e.preventDefault();
        setFlipped((f) => !f);
        setRevealed(true);
      } else if (revealed && (e.key === 'ArrowLeft' || e.key === '1')) {
        onAnswer(false);
      } else if (revealed && (e.key === 'ArrowRight' || e.key === '2')) {
        onAnswer(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [revealed, onAnswer]);

  return (
    <>
      <button type="button" className={`flashcard${flipped ? ' is-flipped' : ''}`} onClick={flip}>
        <span className="flashcard__inner">
          <span className="flashcard__face" aria-hidden={flipped}>
            {front === 'hanzi' ? (
              <span className="flashcard__hanzi" lang={lang}>
                {word.hanzi}
              </span>
            ) : (
              <>
                <span className="flashcard__english">{word.english}</span>
                <span className="flashcard__pinyin" lang={latin}>
                  {word.pinyin}
                </span>
              </>
            )}
            <span className="flashcard__tap">{t('Tap or press Space to flip')}</span>
          </span>
          <span className="flashcard__face flashcard__face--back" aria-hidden={!flipped}>
            {revealed && (
              <>
                <span className="flashcard__hanzi" lang={lang}>
                  {word.hanzi}
                </span>
                <span className="flashcard__pinyin" lang={latin}>
                  {word.pinyin}
                </span>
                <span className="flashcard__english">{word.english}</span>
              </>
            )}
          </span>
        </span>
      </button>

      {revealed ? (
        <>
          <div className="button-row">
            <button className="btn flashcard__again" onClick={() => onAnswer(false)}>
              {t('✗ Again')}
            </button>
            <button className="btn btn-primary" onClick={() => onAnswer(true)}>
              {t('✓ Got it')}
            </button>
          </div>
          <div className="button-row">
            {language === 'zh' && (
              <button className="btn btn-ghost" onClick={() => setShowStrokes((s) => !s)} aria-expanded={showStrokes}>
                {showStrokes ? t('Hide strokes') : t('Stroke order')}
              </button>
            )}
            {voice && (
              <button className="btn btn-ghost" onClick={() => speak(word.hanzi, language)}>
                <Icon name="sound" />
                {t('Listen')}
              </button>
            )}
          </div>
          {showStrokes && <WordWriter hanzi={word.hanzi} mode="animate" showGrid={state.settings.showGrid} />}
        </>
      ) : (
        <div className="button-row">
          <button className="btn btn-primary" onClick={flip}>
            {t('Show answer')}
          </button>
        </div>
      )}
    </>
  );
}
