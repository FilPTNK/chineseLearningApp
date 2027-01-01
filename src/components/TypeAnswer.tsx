import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type SyntheticEvent } from 'react';
import { t } from '../lib/i18n';
import { leftOver, loadIme, type Candidate, type Ime } from '../lib/pinyinIme';
import { Icon } from './Icon';

interface Props {
  answered: boolean;
  onAnswer: (text: string) => void;
}

/** Candidates shown at once: few enough to fit above a phone's keyboard. */
const PAGE = 6;
const FULL_WIDTH: Record<string, string> = { ',': '，', '.': '。', '?': '？', '!': '！' };
/** Android's own keyboards compose Latin words too, so composing says nothing there. */
const ANDROID = /Android/i.test(navigator.userAgent);

/** The letters right before the caret that are still to be turned into characters. */
const lettersAt = (value: string, caret: number) => /[a-zü]['’a-zü]*$/i.exec(value.slice(0, caret))?.[0] ?? '';

/**
 * Answers typed in pinyin, with the keys of a Chinese keyboard: letters become characters, Space takes the first
 * candidate (or the one picked with the arrows), 1–6 take the others, - and = turn the page, Escape clears the letters
 * and Enter leaves them as they are. Enter again checks the answer. Learners with a Chinese keyboard of their own can
 * just use that.
 */
export default function TypeAnswer({ answered, onAnswer }: Props) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [ime, setIme] = useState<Ime | null>(null);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState({ value: '', caret: 0 });
  /** Where the caret goes after the box was rewritten. Selecting text is left alone. */
  const caretTo = useRef<number | null>(null);
  /** Nothing to offer: a keyboard of the device is composing, or Enter left the letters as they are. */
  const [quiet, setQuiet] = useState(false);
  const [at, setAt] = useState(0);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    let active = true;
    loadIme().then(
      (loaded) => active && setIme(loaded),
      () => active && setFailed(true),
    );
    input.current?.focus({ preventScroll: true });
    return () => {
      active = false;
    };
  }, []);

  useLayoutEffect(() => {
    if (caretTo.current !== null && document.activeElement === input.current) input.current?.setSelectionRange(caretTo.current, caretTo.current);
    caretTo.current = null;
  }, [text]);

  const letters = lettersAt(text.value, text.caret);
  const list = ime && letters && !quiet && !answered ? ime.candidates(letters) : [];
  const page = Math.floor(at / PAGE);
  const shown = list.slice(page * PAGE, (page + 1) * PAGE);

  const show = (value: string, caret: number) => {
    caretTo.current = caret;
    setText({ value, caret });
    setAt(0);
    setQuiet(false);
    setProblem('');
  };
  /** Puts a candidate in place of the letters it used. `after` goes behind it, as punctuation does. */
  const take = (candidate: Candidate | undefined, after = '') => {
    if (!candidate) return show(text.value, text.caret);
    const start = text.caret - letters.length;
    const put = candidate.text + leftOver(letters, candidate.length) + after;
    show(text.value.slice(0, start) + put + text.value.slice(text.caret), start + put.length);
  };
  const turn = (by: number) => {
    const next = (page + by) * PAGE;
    caretTo.current = text.caret;
    setText({ ...text });
    if (next >= 0 && next < list.length) setAt(next);
  };

  const change = (event: SyntheticEvent<HTMLInputElement>) => {
    const { value } = event.currentTarget;
    const caret = event.currentTarget.selectionStart ?? value.length;
    if ((event.nativeEvent as InputEvent).isComposing && !ANDROID) {
      setText({ value, caret });
      setQuiet(true);
      return;
    }
    // One key was typed behind the letters, or behind nothing: see whether it is one of the keyboard's own.
    const typed = value.length === text.value.length + 1 && value.slice(0, caret - 1) === text.value.slice(0, text.caret) ? value[caret - 1] : '';
    if (typed && list.length) {
      if (typed === ' ') return take(list[at]);
      if (/[1-9]/.test(typed)) return take(shown[Number(typed) - 1]);
      if (typed === '-' || typed === '=') return turn(typed === '-' ? -1 : 1);
      if (FULL_WIDTH[typed]) return take(list[at], FULL_WIDTH[typed]);
    }
    if (FULL_WIDTH[typed]) return show(value.slice(0, caret - 1) + FULL_WIDTH[typed] + value.slice(caret), caret);
    show(value, caret);
  };

  const check = () => {
    if (!/[^\s\p{P}]/u.test(text.value)) return setProblem(t('Type your answer first.'));
    // Without the dictionary nobody can turn letters into characters, so they may stay.
    if (!failed && /[a-zü]/i.test(text.value)) {
      setQuiet(false);
      return setProblem(t('Some of it is still in letters. Press Space or tap the characters you want.'));
    }
    onAnswer(text.value.trim());
  };

  const key = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing && !ANDROID) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      if (list.length) setQuiet(true);
      else check();
    } else if (list.length) {
      const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (move) setAt(Math.min(list.length - 1, Math.max(0, at + move)));
      else if (event.key === 'ArrowDown' || event.key === 'PageDown') turn(1);
      else if (event.key === 'ArrowUp' || event.key === 'PageUp') turn(-1);
      else if (event.key === 'Escape') show(text.value.slice(0, text.caret - letters.length) + text.value.slice(text.caret), text.caret - letters.length);
      else return;
      event.preventDefault();
    }
  };

  const note = problem || (failed ? t('The pinyin keyboard couldn’t be loaded. You can still use a Chinese keyboard of your own.') : '');
  // Tapping a candidate must not close the phone's keyboard.
  const hold = (event: SyntheticEvent) => event.preventDefault();

  return (
    <div className="typing">
      <label className="visually-hidden" htmlFor={id}>
        {t('Your answer')}
      </label>
      <input
        ref={input}
        id={id}
        className="typing__input"
        lang="zh-Hans"
        value={text.value}
        readOnly={answered}
        onChange={change}
        onSelect={(event) => {
          const { selectionStart: caret, selectionEnd: end } = event.currentTarget;
          if (caret !== null && caret === end && caret !== text.caret && event.currentTarget.value === text.value) setText({ ...text, caret });
        }}
        onKeyDown={key}
        placeholder={t('Type pinyin, for example nihao')}
        aria-describedby={note ? `${id}-help` : undefined}
        aria-invalid={Boolean(problem)}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint="done"
        maxLength={60}
      />
      {!answered && (
        <>
          <div className="typing__bar" role="group" aria-label={t('Characters for your pinyin')}>
            {shown.map((candidate, i) => (
              <button
                key={candidate.text}
                type="button"
                className={`typing__pick${page * PAGE + i === at ? ' is-first' : ''}`}
                lang="zh-Hans"
                onPointerDown={hold}
                onMouseDown={hold}
                onClick={() => take(candidate)}
              >
                <kbd aria-hidden="true">{i + 1}</kbd>
                {candidate.text}
              </button>
            ))}
            {list.length > PAGE && (
              <span className="typing__pages">
                <button type="button" className="icon-button" aria-label={t('Previous characters')} disabled={page === 0} onPointerDown={hold} onMouseDown={hold} onClick={() => turn(-1)}>
                  <Icon name="back" />
                </button>
                <button type="button" className="icon-button" aria-label={t('More characters')} disabled={(page + 1) * PAGE >= list.length} onPointerDown={hold} onMouseDown={hold} onClick={() => turn(1)}>
                  <Icon name="arrow" />
                </button>
              </span>
            )}
          </div>
          {note && (
            <p id={`${id}-help`} className={problem ? 'typing__help is-problem' : 'typing__help'} role={problem ? 'alert' : undefined}>
              {note}
            </p>
          )}
          <button type="button" className="btn btn-primary btn-large typing__check" onClick={check}>
            {t('Check')}
          </button>
        </>
      )}
    </div>
  );
}
