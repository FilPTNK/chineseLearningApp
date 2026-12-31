import { useEffect, useRef, useState } from 'react';
import type { CourseWord } from '../lib/course';
import type { Language } from '../lib/language';
import { playSfx } from '../lib/sfx';
import { speak, useVoice } from '../lib/speech';
import { practiceRows } from '../lib/writing';
import { Icon } from './Icon';
import { WritingCells, type WritingCellsHandle } from './WritingCells';

interface Props {
  /** The new words of this part, with the characters met before each one. A lone letter is heard in its `example`. */
  words: { word: CourseWord; known: ReadonlySet<string>; example?: string }[];
  lang: string;
  language: Language;
}

/** Each new word written with less and less help, one word open at a time. Nothing here is graded. */
export function WritingPage({ words, lang, language }: Props) {
  const [open, setOpen] = useState(0);
  const [written, setWritten] = useState<ReadonlySet<number>>(new Set());

  const finish = (i: number) => {
    const next = new Set(written).add(i);
    setWritten(next);
    // On to the first word still to write; past the last one, all of them are closed.
    const left = words.findIndex((_, j) => !next.has(j));
    setOpen(left < 0 ? words.length : left);
    playSfx('correct');
    if (!words[i].example) speak(words[i].word.text, language);
  };

  return (
    <div className="writing-page">
      <h2>Write the new {words.every((w) => /^[ㄱ-ㅣ]$/.test(w.word.text)) ? 'letter' : 'word'}{words.length === 1 ? '' : 's'}</h2>
      <p className="muted">Trace each {language === 'ko' ? 'one' : 'character'}, finish it from its first stroke, then write it on your own.</p>
      {words.map(({ word, known, example }, i) =>
        i === open ? (
          <WordSheet key={word.text} word={word} known={known} example={example} lang={lang} language={language} follow={written.size > 0} onDone={() => finish(i)} />
        ) : (
          <section key={word.text} className={`sheet sheet--closed${written.has(i) ? ' is-done' : ''}`} aria-label={word.text}>
            <b lang={lang}>{word.text}</b>
            <span className="sheet__meaning">
              <span className="sheet__roman">{word.roman}</span>
              <span className="muted">{word.en}</span>
            </span>
            {written.has(i) && (
              <span className="sheet__done" role="status">
                <Icon name="check" />
                Written
              </span>
            )}
            <button type="button" className="icon-button" aria-label={`Write ${word.text}${written.has(i) ? ' again' : ''}`} onClick={() => setOpen(i)}>
              <Icon name={written.has(i) ? 'replay' : 'pen'} />
            </button>
          </section>
        ),
      )}
    </div>
  );
}

interface SheetProps {
  word: CourseWord;
  known: ReadonlySet<string>;
  example?: string;
  lang: string;
  language: Language;
  /** Opened by finishing or choosing a word, so it is brought into view. */
  follow: boolean;
  onDone: () => void;
}

function WordSheet({ word, known, example, lang, language, follow, onDone }: SheetProps) {
  const voice = useVoice(language, example ?? word.text);
  const [rows] = useState(() => practiceRows(word.text, known));
  /** The character being written. */
  const [at, setAt] = useState(0);
  const [run, setRun] = useState(0);
  const cells = useRef<WritingCellsHandle>(null);
  const sheet = useRef<HTMLElement>(null);

  useEffect(() => {
    if (follow) sheet.current?.scrollIntoView?.({ block: 'nearest' });
    // Only when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section ref={sheet} className="sheet" aria-label={word.text}>
      <header className="sheet__word">
        <b lang={lang}>
          {[...word.text].map((char, i) => (
            <span key={i} className={rows.length > 1 && char === rows[at][0].char ? 'is-now' : undefined}>
              {char}
            </span>
          ))}
        </b>
        <span className="sheet__roman">{word.roman}</span>
        <span className="muted">{word.en}</span>
      </header>
      <WritingCells key={`${run}-${at}`} ref={cells} cells={rows[at]} steps hintAfterMisses={2} onDone={() => (at + 1 < rows.length ? setAt(at + 1) : onDone())} />
      <div className="sheet__tools">
        {voice && (
          <button type="button" className="btn btn-small" onClick={() => speak(example ?? word.text, language)}>
            <Icon name="sound" />
            {example ? `Hear ${example}` : 'Listen'}
          </button>
        )}
        <button type="button" className="btn btn-small" onClick={() => cells.current?.show()}>
          <Icon name="play" />
          Show strokes
        </button>
        <button
          type="button"
          className="btn btn-small"
          onClick={() => {
            setAt(0);
            setRun(run + 1);
          }}
        >
          <Icon name="replay" />
          Start again
        </button>
      </div>
    </section>
  );
}
