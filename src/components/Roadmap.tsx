import { useEffect, useRef, type CSSProperties } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { t } from '../lib/i18n';
import { allStops, doneStops, laneX, levelToOpen, type RoadmapStop, type RoadmapUnit } from '../lib/roadmap';
import { GreatWall } from './GreatWall';
import { Icon } from './Icon';

interface RoadmapProps {
  units: RoadmapUnit[];
  /** The `lang` attribute for patterns and letters. */
  lang: string;
}

/** One vertical path through the units. Every stop is a link: nothing is locked. */
export function Roadmap({ units, lang }: RoadmapProps) {
  return (
    <div className="road">
      {units.map((unit, u) => {
        const done = unit.stops.filter((s) => s.state === 'done').length;
        return (
          <section key={unit.id} className="road__unit" aria-labelledby={`road-${unit.id}`}>
            <header className={`card road__milestone${done === unit.stops.length ? ' is-done' : ''}`}>
              <div>
                <p className="eyebrow">{unit.label}</p>
                <h3 id={`road-${unit.id}`}>{unit.title}</h3>
                <p className="muted small">{unit.summary}</p>
              </div>
              <p className="road__count">
                <b>
                  {done}/{unit.stops.length}
                </b>{' '}
                {t('done')}
              </p>
            </header>
            <ol className="road__stops">
              {unit.stops.map((stop, i) => (
                <Stop key={stop.id} stop={stop} index={i} mirrored={u % 2 === 1} last={i === unit.stops.length - 1} lang={lang} />
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

interface StopProps {
  stop: RoadmapStop;
  index: number;
  mirrored: boolean;
  last: boolean;
  lang: string;
}

function Stop({ stop, index, mirrored, last, lang }: StopProps) {
  const x = laneX(index, mirrored);
  const here = x * 100;
  const there = laneX(index + 1, mirrored) * 100;
  return (
    <li className={`road__stop is-${stop.state}${x < 0.5 ? ' is-left' : ''}`} style={{ '--x': x } as CSSProperties}>
      {index === 0 && (
        <svg className="road__path road__path--in" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d={`M${here} 0V100`} />
        </svg>
      )}
      {/* From the middle of this row to the middle of the next one, or down to the next milestone. */}
      <svg className={`road__path${last ? ' road__path--out' : ''}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d={last ? `M${here} 0V100` : `M${here} 0C${here} 50 ${there} 50 ${there} 100`} />
      </svg>
      <Link to={stop.to} className="road__link">
        <span className="road__node" lang={lang} aria-hidden="true">
          {stop.state === 'done' ? <Icon name="check" /> : stop.mark}
        </span>
        <span className="road__text">
          <span className="road__title">{stop.title}</span>
          <span className="road__sub" lang={lang}>
            {stop.sub}
          </span>
          {stop.state === 'done' && <span className="visually-hidden">{t('Done')}</span>}
          {stop.state === 'next' && <span className="road__start">{stop.action}</span>}
        </span>
      </Link>
    </li>
  );
}

export interface RoadmapLevel {
  /** Value of the `level` query parameter. */
  key: string;
  tab: string;
  heading: string;
  units: RoadmapUnit[];
}

interface LevelsProps {
  levels: RoadmapLevel[];
  /** Name of the tab list, e.g. "Course level". */
  label: string;
  lang: string;
  /** Levels still to be written. */
  later?: string;
  /** Draws the road as the Great Wall, or as a concert. */
  scenery?: 'wall' | 'concert';
}

/** Level tabs and the road for the chosen level. */
export function RoadmapLevels({ levels, label, lang, later, scenery }: LevelsProps) {
  const [params, setParams] = useSearchParams();
  const { hash } = useLocation();
  const tabsRef = useRef<HTMLDivElement>(null);
  const level = levels.find((l) => l.key === params.get('level')) ?? levelToOpen(levels);

  // On a phone the row of levels scrolls sideways: bring the open one into view without moving the page.
  useEffect(() => {
    const row = tabsRef.current;
    const tab = row?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (row && tab) row.scrollLeft += tab.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - tab.offsetWidth) / 2;
  }, [level.key]);

  // Coming back from a lesson, stand at its stop again, ready to go on.
  useEffect(() => {
    const stop = hash && document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!stop) return;
    stop.scrollIntoView({ block: 'center', behavior: 'instant' });
    stop.querySelector('a')?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <div ref={tabsRef} className="level-tabs" role="tablist" aria-label={label}>
        {levels.map((l) => (
          <button
            key={l.key}
            role="tab"
            aria-selected={l === level}
            className={`level-tab${l === level ? ' is-active' : ''}`}
            onClick={() => setParams({ level: l.key }, { replace: true })}
          >
            {l.tab}
            <span className="level-tab__meta">
              {doneStops(l.units)}{t('/{0} done', allStops(l.units))}
            </span>
          </button>
        ))}
        {later && (
          <button role="tab" aria-selected={false} className="level-tab" disabled>
            {later}
            <span className="level-tab__meta">{t('Coming later')}</span>
          </button>
        )}
      </div>
      <div role="tabpanel" aria-label={level.tab}>
        <h2 className="visually-hidden">{level.heading}</h2>
        {scenery ? (
          <GreatWall units={level.units} lang={lang} concert={scenery === 'concert'} />
        ) : (
          <Roadmap units={level.units} lang={lang} />
        )}
      </div>
    </>
  );
}
