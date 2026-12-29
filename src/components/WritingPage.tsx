import { useRef, useState } from 'react';
import type { CourseWord } from '../lib/course';
import type { Language } from '../lib/language';
import { playSfx } from '../lib/sfx';
import { speak, useVoice } from '../lib/speech';
import { practiceRows } from '../lib/writing';
import { Icon } from './Icon';
import { WritingCells, type WritingCellsHandle } from './WritingCells';

interface Props {
  /** The new words of this part, with the characters met before each one. */
  words: { word: CourseWord; known: ReadonlySet<string> }[];
  lang: string;
  language: Language;
}

/** A sheet of paper with a card for each new word, to write it with less and less help. Nothing here is graded. */
export function WritingPage({ words, lang, language }: Props) {
  return (
    <div className="writing-page">
      <h2>Write the new {words.length === 1 ? 'word' : 'words'}</h2>
      <p className="muted">Trace each character, finish it from its first stroke, then write it on your own.</p>
      {words.map(({ word, known }) => (
        <WordSheet key={word.text} word={word} known={known} lang={lang} language={language} />
      ))}
    </div>
  );
}

function WordSheet({ word, known, lang, language }: { word: CourseWord; known: ReadonlySet<string>; lang: string; language: Language }) {
  const voice = useVoice(language);
  const [rows] = useState(() => practiceRows(word.text, known));
  /** The row being written; past the last one, the word is done. */
  const [at, setAt] = useState(0);
  const [run, setRun] = useState(0);
  const active = useRef<WritingCellsHandle>(null);
  const done = at >= rows.length;

  const finishRow = () => {
    setAt(at + 1);
    if (at + 1 < rows.length) return;
    playSfx('correct');
    speak(word.text, language);
  };

  return (
    <section className={`sheet${done ? ' is-done' : ''}`} aria-label={word.text}>
      <header className="sheet__word">
        <b lang={lang}>{word.text}</b>
        <span className="sheet__roman">{word.roman}</span>
        <span className="muted">{word.en}</span>
        {done && (
          <span className="sheet__done" role="status">
            <Icon name="check" />
            Written
          </span>
        )}
      </header>
      <div className="sheet__tools">
        {voice && (
          <button type="button" className="btn btn-small" onClick={() => speak(word.text, language)}>
            <Icon name="sound" />
            Listen
          </button>
        )}
        <button type="button" className="btn btn-small" disabled={done} onClick={() => active.current?.show()}>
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
      {/* Rows further down appear when it is their turn, so there is one box to write in at a time. */}
      {rows.slice(0, at + 1).map((cells, i) => (
        <WritingCells key={`${run}-${i}`} ref={i === at ? active : undefined} cells={cells} hintAfterMisses={2} onDone={finishRow} />
      ))}
    </section>
  );
}
