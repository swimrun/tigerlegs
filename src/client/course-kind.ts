import type { Segment, Trackpoint } from "../shared/types.ts";
import { pointInWater, type WaterBody } from "./water.ts";

/** What an analysed file turns out to be, when it is not a swimrun: only a run, or only a swim. */
export type CourseNotice = "run-only" | "swim-only";

/** A swim counts as in water when at least this share of its sampled points lies in a mapped water body. */
const IN_WATER_SHARE = 0.5;
/** Every how many trackpoints a segment is checked against the water, so that a long track stays quick. */
const SAMPLE_STEP = 5;

/** Whether the swim leg lies in water: most of its sampled trackpoints are inside a water body. */
export function swimIsInWater(segment: Segment, points: readonly Trackpoint[], water: readonly WaterBody[]): boolean {
  let sampled = 0;
  let inside = 0;
  for (let i = segment.startTrackpointIndex; i <= segment.endTrackpointIndex; i += SAMPLE_STEP) {
    const point = points[i];
    if (!point) continue;
    sampled++;
    if (pointInWater(point.coordinate, water as WaterBody[])) inside++;
  }
  return sampled > 0 && inside / sampled >= IN_WATER_SHARE;
}

/**
 * Says when a file does not look like a swimrun:
 * - "swim-only": there are swims and no run at all (a breaks-only gap does not count as a run). Needs no terrain.
 * - "run-only": the terrain data is on and found water, there are runs, and no swim lies in water. The speed of a
 *   walk or a stop can look like a short swim, so the water decides, not the number of swims.
 */
export function courseNotice(
  segments: readonly Segment[],
  points: readonly Trackpoint[],
  water: readonly WaterBody[] | undefined,
  terrainOn: boolean,
): CourseNotice | null {
  const swims = segments.filter((segment) => segment.type === "swim");
  const runs = segments.filter((segment) => segment.type === "run");
  if (swims.length > 0 && runs.length === 0) return "swim-only";
  if (terrainOn && water && water.length > 0 && runs.length > 0 && !swims.some((swim) => swimIsInWater(swim, points, water))) return "run-only";
  return null;
}
