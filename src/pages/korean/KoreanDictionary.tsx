import { useDeferredValue } from 'react';
import { useSearchParams } from 'react-router-dom';
import { t } from '../../lib/i18n';
import { Icon } from '../../components/Icon';
import { HangulChart } from '../../components/korean/HangulChart';
import { KoreanResults } from '../../components/korean/KoreanResults';
import { VocabBrowser } from '../../components/VocabBrowser';
import { KOREAN_VOCAB, TOPIK_LEVELS } from '../../lib/koreanVocab';
import { textOfId } from '../../lib/language';

/** The Hangul letters and the TOPIK words in one place, with one search over both. */
export default function KoreanDictionaryPage() {
  const [params, setParams] = useSearchParams();
  const typed = params.get('q') ?? '';
  const query = useDeferredValue(typed.trim());

  const search = (value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set('q', value);
    else next.delete('q');
    setParams(next, { replace: true });
  };

  return (
    <section className="page library dictionary">
      <header className="page-head">
        <h1>
          {t('Dictionary')}<span className="h-zh" lang="ko" aria-hidden="true">사전</span>
        </h1>
        <p>{t('Look up any letter or TOPIK word, or choose a level and learn to write its words.')}</p>
      </header>
      <label className="dictionary__search">
        <span className="visually-hidden">{t('Search words and letters')}</span>
        <Icon name="search" />
        <input type="search" placeholder={t('나무, namu, tree…')} value={typed} onChange={(e) => search(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} />
      </label>
      {query ? (
        <KoreanResults query={query} />
      ) : (
        <>
          <VocabBrowser
            vocab={KOREAN_VOCAB}
            levels={TOPIK_LEVELS}
            param="level"
            label={t('Hangul or TOPIK level')}
            linkTo={(id) => `/ko/dictionary/${textOfId(id)}`}
            first={{ key: 'hangul', label: t('Hangul'), meta: t('40 letters'), content: <HangulChart /> }}
          />
          <p className="hint">
            {t('TOPIK publishes no official word list per level. These levels are a guide, based on the learner grades in the National Institute of Korean Language’s dictionary.')}
          </p>
        </>
      )}
    </section>
  );
}
