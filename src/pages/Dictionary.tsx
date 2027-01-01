import { lazy, Suspense, useDeferredValue } from 'react';
import { useSearchParams } from 'react-router-dom';
import { t } from '../lib/i18n';
import { Icon } from '../components/Icon';
import { Loading } from '../components/Loading';
import { VocabBrowser } from '../components/VocabBrowser';
import { CHINESE_VOCAB } from '../lib/vocab';

// The page and its word lessons are part of the app, so they open offline. The radicals and the search load when used.
const DictionaryResults = lazy(() => import('../components/DictionaryResults').then((m) => ({ default: m.DictionaryResults })));
const RadicalDirectory = lazy(() => import('../components/RadicalDirectory').then((m) => ({ default: m.RadicalDirectory })));
const RadicalDialog = lazy(() => import('../components/RadicalDirectory').then((m) => ({ default: m.RadicalDialog })));

/** HSK words and radicals in one place, with one search over both. */
export function DictionaryPage() {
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
        <h1>{t('Dictionary')}<span className="h-zh" lang="zh-Hans" aria-hidden="true">词典</span></h1>
        <p>{t('Look up any HSK word or radical, or choose a level and learn to write its words.')}</p>
      </header>
      <label className="dictionary__search">
        <span className="visually-hidden">{t('Search words and radicals')}</span>
        <Icon name="search" />
        <input type="search" placeholder={t('木, mù, tree, cây…')} value={typed} onChange={(e) => search(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} />
      </label>
      {query ? (
        <Suspense fallback={<Loading label={t('Loading the dictionary…')} />}>
          <DictionaryResults query={query} />
        </Suspense>
      ) : (
        <VocabBrowser
          vocab={CHINESE_VOCAB}
          levels={CHINESE_VOCAB.levels}
          param="hsk"
          label={t('HSK level or radicals')}
          linkTo={(id) => `/zh/dictionary/${id}`}
          first={{ key: 'radicals', label: t('Radicals'), meta: t('214 radicals'), content: <Suspense fallback={<Loading label={t('Loading radicals…')} />}><RadicalDirectory /></Suspense> }}
          startAtLevel
        />
      )}
      {params.has('radical') && (
        <Suspense fallback={null}>
          <RadicalDialog />
        </Suspense>
      )}
    </section>
  );
}
