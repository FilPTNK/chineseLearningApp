
import type { CourseLesson, CourseWord, Line } from '../lib/course';
import type { Language } from '../lib/language';
import { speak, useVoice } from '../lib/speech';
import { markNewWords, wordNote } from '../lib/wordScenes';
import { Icon } from './Icon';

/** Study screens shared by the whole-lesson flow and the one in parts. */

/** A round play button for one line. Hidden when the device has no voice for the language. */
export function Say({ text, language }: { text: string; language: Language }) {
  const voice = useVoice(language);
  if (!voice) return null;
  return (
    <button type="button" className="icon-button say" onClick={() => speak(text, language)} aria-label={`Play: ${text}`}>
      <Icon name="sound" />
    </button>
  );
}

/** The new words used in one dialogue line, with their meanings. */
function LineGlossary({ line, words, lang }: { line: Line; words: CourseWord[]; lang: string }) {
  const used = [...new Set(markNewWords(line, words).flatMap((s) => (s.word ? [s.word] : [])))];
  if (!used.length) return null;
  return (
    <ul className="dialogue__glossary" aria-label="New words in this line">
      {used.map((w) => {
        const vi = wordNote(w.text)?.vi;
        return (
          <li key={w.text}>
            <b lang={lang}>{w.text}</b> {w.roman} · <span lang={vi ? 'vi' : undefined}>{vi ?? w.en}</span>
          </li>
        );
      })}
    </ul>
  );
}

interface DialogueProps {
  lesson: CourseLesson;
  lang: string;
  language: Language;
  /** Mark the lesson's new words and explain them under each line. */
  markNew?: boolean;
  /** What is shown under each line. Kept by the lesson, so it survives going back a step. */
  view: DialogueView;
  onView: (view: DialogueView) => void;
}
export interface DialogueView {
  pinyin: boolean;
  english: boolean;
}

export function DialogueScreen({ lesson, lang, language, markNew, view, onView }: DialogueProps) {
  const { pinyin: showPinyin, english: showEnglish } = view;
  return (
    <>
      <div className="study__head">
        <h2>Dialogue</h2>
        <div className="study__toggles">
          {lesson.dialogue.some((l) => l.roman) && (
            <button type="button" className="btn btn-ghost btn-small" onClick={() => onView({ ...view, pinyin: !showPinyin })} aria-pressed={!showPinyin}>
              {showPinyin ? 'Hide pinyin' : 'Show pinyin'}
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-small" onClick={() => onView({ ...view, english: !showEnglish })} aria-pressed={!showEnglish}>
            {showEnglish ? 'Hide' : 'Show'} {markNew ? 'meaning' : 'English'}
          </button>
        </div>
      </div>
      <ol className="dialogue">
        {lesson.dialogue.map((l, i) => (
          <li key={i} className={`dialogue__line${l.who === lesson.dialogue[0].who ? '' : ' is-other'}`}>
            <span className="dialogue__who" lang={lang}>
              {l.who}
            </span>
            <div className="dialogue__bubble">
              <p lang={lang}>
                {markNew
                  ? markNewWords(l, lesson.words).map((s, n) =>
                      s.word ? (
                        <mark key={n} className="new-word">
                          {s.text}
                        </mark>
                      ) : (
                        s.text
                      ),
                    )
                  : l.text}
              </p>
              {l.roman && showPinyin && <p className="dialogue__roman">{l.roman}</p>}
              {showEnglish && <p className="muted">{l.en}</p>}
              {markNew && showEnglish && <LineGlossary line={l} words={lesson.words} lang={lang} />}
            </div>
            <Say text={l.text} language={language} />
          </li>
        ))}
      </ol>
    </>
  );
}

export function GrammarScreen({ lesson, lang, language }: Pick<DialogueProps, 'lesson' | 'lang' | 'language'>) {
  return (
    <>
      <h2 className="pattern" lang={lang}>
        {lesson.pattern}
      </h2>
      {lesson.explain.map((p) => (
        <p key={p}>{p}</p>
      ))}
      <table className="rule-table">
        <tbody>
          {lesson.table.map(([when, example]) => (
            <tr key={when}>
              <th scope="row">{when}</th>
              <td lang={lang}>{example}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>Examples</h3>
      <ul className="examples">
        {lesson.examples.map((ex) => (
          <li key={ex.text}>
            <span>
              <span lang={lang}>{ex.text}</span>
              {ex.roman && <span className="dialogue__roman">{ex.roman}</span>}
              <span className="muted">{ex.en}</span>
            </span>
            <Say text={ex.text} language={language} />
          </li>
        ))}
      </ul>
    </>
  );
}
