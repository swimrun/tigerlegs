import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { analyzeGpx } from "../../src/client/analyze.ts";
import { parseGPX } from "../../src/client/gpx-parser.ts";
import { stripSensorData } from "../../src/shared/sensor-data.ts";

const point = `<trkpt lat="50.1" lon="6.0">
    <ele>189.6</ele>
    <time>2026-10-18T08:06:18Z</time>
    <extensions>
     <power>0</power>
     <gpxtpx:TrackPointExtension>
      <gpxtpx:hr>58</gpxtpx:hr>
      <gpxtpx:cad>0</gpxtpx:cad>
     </gpxtpx:TrackPointExtension>
    </extensions>
   </trkpt>`;

it("removes heart rate, cadence and power and the wrappers that are empty then", () => {
  const stripped = stripSensorData(point);
  expect(stripped).toContain('<trkpt lat="50.1" lon="6.0">');
  expect(stripped).toContain("<ele>189.6</ele>");
  expect(stripped).toContain("<time>2026-10-18T08:06:18Z</time>");
  for (const gone of ["hr", "cad", "power", "TrackPointExtension", "extensions"]) expect(stripped, gone).not.toContain(gone);
});

it("also removes the other prefixes and the temperature, and keeps extensions that hold something else", () => {
  const stripped = stripSensorData(`<extensions><ns3:TrackPointExtension><ns3:atemp>12</ns3:atemp><ns3:hr>90</ns3:hr><ns3:speed>2.5</ns3:speed></ns3:TrackPointExtension></extensions>`);
  expect(stripped).toContain("<ns3:speed>2.5</ns3:speed>");
  expect(stripped).not.toMatch(/atemp|:hr>/);
});

it("leaves a file without sensor data as it was", () => {
  const plain = `<trkpt lat="1" lon="2"><ele>3</ele></trkpt>`;
  expect(stripSensorData(plain)).toBe(plain);
});

it("the analysis of a track is the same with and without the sensor data", () => {
  const original = readFileSync("test-data/Trailtje_Drielandenpunt.gpx", "utf8");
  const stripped = stripSensorData(original);
  expect(stripped.length < original.length).toBe(true);
  expect(stripped).not.toMatch(/<gpxtpx:hr>|<power>|<gpxtpx:cad>/);
  const before = parseGPX(original);
  const after = parseGPX(stripped);
  expect(before.ok && after.ok).toBe(true);
  if (before.ok && after.ok) {
    expect(analyzeGpx(after.value).segments).toEqual(analyzeGpx(before.value).segments);
    expect(after.value.tracks[0].trackpoints.length).toBe(before.value.tracks[0].trackpoints.length);
  }
});
