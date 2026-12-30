export const percent = ({ correct, total }: { correct: number; total: number }): number => (total > 0 ? Math.round((correct / total) * 100) : 0);

/** A few words above the title of a finished round. Null means nothing was graded. */
export function cheer(pct: number | null): string {
  if (pct === null) return 'Well done!';
  if (pct === 100) return 'Perfect round!';
  if (pct >= 80) return 'Great work!';
  if (pct >= 50) return 'Nice progress!';
  return 'Good effort. Every try helps.';
}
