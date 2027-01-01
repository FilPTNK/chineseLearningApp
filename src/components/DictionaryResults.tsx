import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { plural, t } from '../lib/i18n';
import { lessonOfWord, loadDictionary, searchDictionary, type DictionaryWord } from '../lib/dictionary';
import { useTeachIn } from '../lib/teachIn';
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
  level?: string;
  /** The lesson that teaches writing it. */
  to?: string;
}

export function WordRow({ word, language, level, to }: RowProps) {
  const voice = useVoice(language, word.hanzi);
  const teachIn = useTeachIn();
  return (
    <li className="word-row">
      <span className="word-row__hanzi" lang={LANGUAGE_INFO[language].lang}>{word.hanzi}</span>
      <div className="word-row__body">
        <p>
          <b lang={language === 'ko' ? 'ko-Latn' : 'zh-Latn-pinyin'}>{word.pinyin}</b>
          {level && <span className="word-row__level">{level}</span>}
        </p>
        {teachIn === 'vi' && word.vi ? <p lang="vi">{word.vi}</p> : <p>{word.english}</p>}
      </div>
      <div className="word-row__actions">
        {voice && (
          <button type="button" className="btn btn-ghost" aria-label={t('Listen to {0}', word.hanzi)} onClick={() => speak(word.hanzi, language)}>
            <Icon name="sound" />
          </button>
        )}
        {to && (
          <Link className="btn btn-ghost" aria-label={t('Learn to write {0}', word.hanzi)} title={t('Learn to write')} to={to}>
            <Icon name="pen" />
          </Link>
        )}
      </div>
    </li>
  );
}

/** Words and radicals that match a search. */
export function DictionaryResults({ query }: { query: string }) {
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

  return (
    <div className="dictionary__results">
      <p className="muted" role="status">
        {words ? t('{0} and {1}', plural(found.length, 'word'), plural(radicals.length, 'radical')) : error ? plural(radicals.length, 'radical') : t('Searching…')}
      </p>
      {radicals.length > 0 && (
        <section aria-label={t('Radicals')}>
          <h2>{t('Radicals')}</h2>
          <RadicalCards entries={radicals.slice(0, shown.radicals)} />
          {radicals.length > shown.radicals && (
            <button type="button" className="btn" onClick={() => setShown({ ...shown, radicals: radicals.length })}>
              {t('Show all {0} radicals', radicals.length)}
            </button>
          )}
        </section>
      )}
      {error && (
        <div role="alert">
          <p>{t('Couldn’t load the words. Check your connection.')}</p>
          <button type="button" className="btn" onClick={() => setAttempt(attempt + 1)}>{t('Try again')}</button>
        </div>
      )}
      {found.length > 0 && (
        <section aria-label={t('Words')}>
          <h2>{t('Words')}</h2>
          <ul className="word-rows">
            {found.slice(0, shown.words).map((w) => {
              const lesson = lessonOfWord(w.id);
              return (
                <WordRow
                  key={w.id}
                  word={w}
                  language="zh"
                  level={lesson && levelName(lesson.hsk)}
                  to={lesson && `/zh/dictionary/${lesson.id}?word=${encodeURIComponent(w.id)}`}
                />
              );
            })}
          </ul>
          {found.length > shown.words && (
            <button type="button" className="btn" onClick={() => setShown({ ...shown, words: shown.words + WORDS_SHOWN })}>
              {t('Show more words')}
            </button>
          )}
        </section>
      )}
      {words && !found.length && !radicals.length && <p>{t('Nothing matches “{0}”. Try a character, pinyin, or a meaning in English or Vietnamese.', query)}</p>}
    </div>
  );
}
