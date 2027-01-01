import { t } from './i18n';
export const percent = ({ correct, total }: { correct: number; total: number }): number => (total > 0 ? Math.round((correct / total) * 100) : 0);

/** A few words above the title of a finished round. Null means nothing was graded. */
export function cheer(pct: number | null): string {
  if (pct === null) return t('Well done!');
  if (pct === 100) return t('Perfect round!');
  if (pct >= 80) return t('Great work!');
  if (pct >= 50) return t('Nice progress!');
  return t('Good effort. Every try helps.');
}
