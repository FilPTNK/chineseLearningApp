import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { lessonOfWord, loadDictionary, searchDictionary, type DictionaryWord } from '../lib/dictionary';
import { LANGUAGE_INFO, type Language } from '../lib/language';
import { searchRadicals } from '../lib/radical-directory';
import { speak, useVoice } from '../lib/speech';
import { levelName } from '../lib/vocab';
import { Icon } from './Icon';
import { RadicalCards } from './RadicalDirectory';

const WORDS_SHOWN = 30;
const RADICALS_SHOWN = 6;

interface RowProps {
  word: DictionaryWord;
  language: Language;
  voice: boolean;
  level?: string;
  /** The lesson that teaches writing it. */
  to?: string;
}

export function WordRow({ word, language, voice, level, to }: RowProps) {
  return (
    <li className="word-row">
      <span className="word-row__hanzi" lang={LANGUAGE_INFO[language].lang}>{word.hanzi}</span>
      <div className="word-row__body">
        <p>
          <b lang={language === 'ko' ? 'ko-Latn' : 'zh-Latn-pinyin'}>{word.pinyin}</b>
          {level && <span className="word-row__level">{level}</span>}
        </p>
        {word.vi && <p lang="vi">{word.vi}</p>}
        <p className={word.vi ? 'muted' : undefined}>{word.english}</p>
      </div>
      <div className="word-row__actions">
        {voice && (
          <button type="button" className="btn btn-ghost" aria-label={`Listen to ${word.hanzi}`} onClick={() => speak(word.hanzi, language)}>
            <Icon name="sound" />
          </button>
        )}
        {to && (
          <Link className="btn btn-ghost" aria-label={`Learn to write ${word.hanzi}`} title="Learn to write" to={to}>
            <Icon name="pen" />
          </Link>
        )}
      </div>
    </li>
  );
}

/** Words and radicals that match a search. */
export function DictionaryResults({ query }: { query: string }) {
  const voice = useVoice('zh');
  const [words, setWords] = useState<DictionaryWord[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [shown, setShown] = useState({ query, words: WORDS_SHOWN, radicals: RADICALS_SHOWN });
  if (shown.query !== query) setShown({ query, words: WORDS_SHOWN, radicals: RADICALS_SHOWN });

  useEffect(() => {
    let active = true;
    setError(false);
    loadDictionary().then((all) => active && setWords(all), () => active && setError(true));
    return () => {
      active = false;
    };
  }, [attempt]);

  const radicals = useMemo(() => searchRadicals(query), [query]);
  const found = useMemo(() => (words ? searchDictionary(words, query) : []), [words, query]);
  const count = (n: number, one: string) => `${n.toLocaleString('en')} ${one}${n === 1 ? '' : 's'}`;

  return (
    <div className="dictionary__results">
      <p className="muted" role="status">
        {words ? `${count(found.length, 'word')} and ${count(radicals.length, 'radical')}` : error ? count(radicals.length, 'radical') : 'Searching…'}
      </p>
      {radicals.length > 0 && (
        <section aria-label="Radicals">
          <h2>Radicals</h2>
          <RadicalCards entries={radicals.slice(0, shown.radicals)} />
          {radicals.length > shown.radicals && (
            <button type="button" className="btn" onClick={() => setShown({ ...shown, radicals: radicals.length })}>
              Show all {radicals.length} radicals
            </button>
          )}
        </section>
      )}
      {error && (
        <div role="alert">
          <p>Couldn’t load the words. Check your connection.</p>
          <button type="button" className="btn" onClick={() => setAttempt(attempt + 1)}>Try again</button>
        </div>
      )}
      {found.length > 0 && (
        <section aria-label="Words">
          <h2>Words</h2>
          <ul className="word-rows">
            {found.slice(0, shown.words).map((w) => {
              const lesson = lessonOfWord(w.id);
              return (
                <WordRow
                  key={w.id}
                  word={w}
                  language="zh"
                  voice={voice}
                  level={lesson && levelName(lesson.hsk)}
                  to={lesson && `/zh/dictionary/${lesson.id}?word=${encodeURIComponent(w.id)}`}
                />
              );
            })}
          </ul>
          {found.length > shown.words && (
            <button type="button" className="btn" onClick={() => setShown({ ...shown, words: shown.words + WORDS_SHOWN })}>
              Show more words
            </button>
          )}
        </section>
      )}
      {words && !found.length && !radicals.length && <p>Nothing matches “{query}”. Try a character, pinyin, or a meaning in English or Vietnamese.</p>}
    </div>
  );
}
