import { t } from './i18n';
import type { Outline } from './course';
import { lessonUpNext, partProgress } from './lessonParts';
import type { AppState } from './storage';

/** The lesson roadmap: units as milestones on one vertical path, lessons as the stops between them. */
export interface RoadmapStop {
  id: string;
  to: string;
  /** What the round node shows: a lesson number or a letter. */
  mark: string;
  title: string;
  /** The grammar pattern or letters, in the script being taught. */
  sub: string;
  state: 'done' | 'next' | 'open';
  /** Label of the button on the next stop. */
  action?: string;
  /** Set for lessons studied in several parts. */
  parts?: { done: number; total: number };
}

export interface RoadmapUnit {
  id: string;
  label: string;
  title: string;
  summary: string;
  /** What the stage screen of the Korean roadmap shows. */
  screen?: string;
  stops: RoadmapStop[];
}

/** The units of one level of a course. Up next is the lesson left halfway in that level, else the first one not done. */
export function courseRoad(course: Outline, level: string, progress: Pick<AppState, 'srs' | 'lessons'>): RoadmapUnit[] {
  const units = course.units.filter((u) => u.level === level);
  const next = lessonUpNext(units, progress);
  return units.map((unit) => ({
    id: unit.slug,
    label: t('Unit {0}', course.units.indexOf(unit) + 1),
    title: unit.title,
    summary: unit.summary,
    stops: unit.lessons.map((lesson, i) => {
      const parts = partProgress(progress, level, lesson);
      const done = parts ? parts.done === parts.total : lesson.id in progress.srs;
      return {
        id: lesson.id,
        to: `${course.path}/${lesson.slug}`,
        mark: String(i + 1),
        title: lesson.title,
        sub: lesson.pattern,
        state: done ? 'done' : lesson === next ? 'next' : 'open',
        action: parts?.done ? t('Continue') : t('Start'),
        parts,
      };
    }),
  }));
}

export const doneStops = (units: RoadmapUnit[]) => units.flatMap((u) => u.stops).filter((s) => s.state === 'done').length;
export const allStops = (units: RoadmapUnit[]) => units.reduce((n, u) => n + u.stops.length, 0);

/** The level to open first: the furthest one started but not finished, else the first with lessons left. */
export function levelToOpen<T extends { units: RoadmapUnit[] }>(levels: T[]): T {
  const left = levels.filter((l) => doneStops(l.units) < allStops(l.units));
  return left.filter((l) => doneStops(l.units) > 0).pop() ?? left[0] ?? levels[levels.length - 1];
}

/** How far across the lane each stop sits, 0 to 1. The path swings right, then left; every other unit mirrors it. */
const WAVE = [0.5, 0.85, 1, 0.85, 0.5, 0.15, 0, 0.15];
export const laneX = (index: number, mirrored = false) => {
  const x = WAVE[index % WAVE.length];
  return mirrored ? 1 - x : x;
};
