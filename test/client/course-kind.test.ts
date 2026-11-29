import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { analyzeGpx } from "../../src/client/analyze.ts";
import { courseNotice, swimIsInWater } from "../../src/client/course-kind.ts";
import { parseGPX } from "../../src/client/gpx-parser.ts";
import type { Segment, Trackpoint } from "../../src/shared/types.ts";
import type { WaterBody } from "../../src/client/water.ts";

const load = (file: string) => {
  const parsed = parseGPX(readFileSync(`test-data/${file}`, "utf8"));
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.value;
};
// A pond somewhere else: terrain data was found, but the track is not in it.
const FAR_POND: WaterBody[] = [{ outer: [[{ lat: 51, lon: 6.2 }, { lat: 51, lon: 6.21 }, { lat: 51.01, lon: 6.21 }, { lat: 51.01, lon: 6.2 }, { lat: 51, lon: 6.2 }]], inner: [] }];
const around = (point: Trackpoint): WaterBody[] => [{
  outer: [[
    { lat: point.coordinate.lat - 0.01, lon: point.coordinate.lon - 0.01 }, { lat: point.coordinate.lat - 0.01, lon: point.coordinate.lon + 0.01 },
    { lat: point.coordinate.lat + 0.01, lon: point.coordinate.lon + 0.01 }, { lat: point.coordinate.lat + 0.01, lon: point.coordinate.lon - 0.01 },
    { lat: point.coordinate.lat - 0.01, lon: point.coordinate.lon - 0.01 },
  ]],
  inner: [],
}];

it("a run with water nearby but no swim in it is only a run, with terrain data on", () => {
  const gpx = load("Trailtje_Drielandenpunt.gpx");
  const analysis = analyzeGpx(gpx);
  const points = gpx.tracks[0].trackpoints;
  expect(analysis.segments.some((segment) => segment.type === "swim"), "the speed alone still sees short swims").toBe(true);
  expect(courseNotice(analysis.segments, points, FAR_POND, true)).toBe("run-only");
  expect(courseNotice(analysis.segments, points, FAR_POND, false), "without terrain data there is nothing to say").toBe(null);
  expect(courseNotice(analysis.segments, points, [], true), "no mapped water at all: not enough to say").toBe(null);
  expect(courseNotice(analysis.segments, points, undefined, true)).toBe(null);
});

it("a run whose swim lies in water is not called a run", () => {
  const gpx = load("Trailtje_Drielandenpunt.gpx");
  const analysis = analyzeGpx(gpx);
  const points = gpx.tracks[0].trackpoints;
  const swim = analysis.segments.find((segment) => segment.type === "swim") as Segment;
  expect(swimIsInWater(swim, points, around(points[swim.startTrackpointIndex]))).toBe(true);
  expect(courseNotice(analysis.segments, points, around(points[swim.startTrackpointIndex]), true)).toBe(null);
});

it("a pure swim is one leg and the page says it is a swim, with or without terrain data", () => {
  const gpx = load("8xca_400_m_rond_het_eilandje.gpx");
  const analysis = analyzeGpx(gpx);
  expect(analysis.segments.map((segment) => segment.type)).toEqual(["swim"]);
  expect(analysis.totals.totalRunKm).toBe("0.0");
  const points = gpx.tracks[0].trackpoints;
  expect(courseNotice(analysis.segments, points, undefined, false)).toBe("swim-only");
  expect(courseNotice(analysis.segments, points, FAR_POND, true)).toBe("swim-only");
});

it("a swimrun gets no notice", () => {
  const gpx = load("rhederlaag-swimrun.gpx");
  const analysis = analyzeGpx(gpx);
  expect(courseNotice(analysis.segments, gpx.tracks[0].trackpoints, FAR_POND, false)).toBe(null);
});
