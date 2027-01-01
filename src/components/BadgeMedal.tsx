import type { Badge } from '../lib/rewards';
import { Icon } from './Icon';

/** A badge, grey until its first level is reached. */
export function BadgeMedal({ badge }: { badge: Badge }) {
  return (
    <span className={`medal${badge.level ? ' is-earned' : ''}`} aria-hidden="true">
      <Icon name={badge.icon} />
    </span>
  );
}
