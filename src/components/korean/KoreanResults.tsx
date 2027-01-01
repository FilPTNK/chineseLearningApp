import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { plural, t } from '../../lib/i18n';
import { loadKoreanDictionary, searchKorean, searchLetters, topikLessonOf, unitOfLetter } from '../../lib/koreanDictionary';
import { KOREAN_VOCAB } from '../../lib/koreanVocab';
import { textOfId } from '../../lib/language';
import type { Word } from '../../lib/types';
import { WordRow } from '../DictionaryResults';

const SHOWN = 30;

/** Words and letters that match a search. */
export function KoreanResults({ query }: { query: string }) {
  const [words, setWords] = useState<Word[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [shown, setShown] = useState({ query, words: SHOWN });
  if (shown.query !== query) setShown({ query, words: SHOWN });

  useEffect(() => {
    let active = true;
    setError(false);
    loadKoreanDictionary().then((all) => active && setWords(all), () => active && setError(true));
    return () => {
      active = false;
    };
  }, [attempt]);

  const letters = useMemo(() => searchLetters(query), [query]);
  const found = useMemo(() => (words ? searchKorean(words, query) : []), [words, query]);

  return (
    <div className="dictionary__results">
      <p className="muted" role="status">
        {words ? t('{0} and {1}', plural(found.length, 'word'), plural(letters.length, 'letter')) : error ? plural(letters.length, 'letter') : t('Searching…')}
      </p>
      {letters.length > 0 && (
        <section aria-label={t('Letters')}>
          <h2>{t('Letters')}</h2>
          <ul className="word-rows">
            {letters.map((l) => (
              <li key={l.id} className="word-row">
                <span className="word-row__hanzi" lang="ko">{l.text}</span>
                <div className="word-row__body">
                  <p>
                    <b>{l.roman}</b>
                  </p>
                  <p className="muted">{l.sound}</p>
                </div>
                <div className="word-row__actions">
                  <Link className="btn btn-ghost" to={`/ko/lessons/${unitOfLetter(l.id)!.slug}`}>
                    {t('Learn it')}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {error && (
        <div role="alert">
          <p>{t('Couldn’t load the words. Check your connection.')}</p>
          <button type="button" className="btn" onClick={() => setAttempt(attempt + 1)}>
            {t('Try again')}
          </button>
        </div>
      )}
      {found.length > 0 && (
        <section aria-label={t('Words')}>
          <h2>{t('Words')}</h2>
          <ul className="word-rows">
            {found.slice(0, shown.words).map((w) => {
              const lesson = topikLessonOf(w.id);
              return (
                <WordRow
                  key={w.id}
                  word={w}
                  language="ko"
                  level={lesson && KOREAN_VOCAB.levelName(lesson.hsk)}
                  to={lesson && `/ko/dictionary/${textOfId(lesson.id)}?word=${encodeURIComponent(w.id)}`}
                />
              );
            })}
          </ul>
          {found.length > shown.words && (
            <button type="button" className="btn" onClick={() => setShown({ ...shown, words: shown.words + SHOWN })}>
              {t('Show more words')}
            </button>
          )}
        </section>
      )}
      {words && !found.length && !letters.length && <p>{t('Nothing matches “{0}”. Try Hangul, how it sounds, or a meaning in English.', query)}</p>}
    </div>
  );
}
