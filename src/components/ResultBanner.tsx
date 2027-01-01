import type { ReactNode } from 'react';
import { plural, t } from '../lib/i18n';

interface Props {
  passed: boolean;
  mistakes: number;
  /** True when the user gave up and the answer was shown. */
  gaveUp?: boolean;
  children?: ReactNode;
}

export function ResultBanner({ passed, mistakes, gaveUp = false, children }: Props) {
  const title = gaveUp ? t('Here’s how it’s written') : passed ? (mistakes === 0 ? t('Perfect!') : t('Correct!')) : t('Keep practicing');
  const detail = gaveUp
    ? t('Watch the strokes. This word will come back soon.')
    : plural(mistakes, 'mistake') + (passed ? '' : t(' · this word will come back soon'));

  return (
    <div className={`result-banner ${passed ? 'is-pass' : 'is-fail'}`} role="status">
      <div>
        <p className="result-banner__title">{title}</p>
        <p className="result-banner__detail">{detail}</p>
      </div>
      <div className="button-row">{children}</div>
    </div>
  );
}
