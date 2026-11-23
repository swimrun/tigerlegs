// Copies the sample tracks from test-data (the single source) into public/samples for the site, without the sensor
// data of the person who recorded them (src/shared/sensor-data.ts).
// Which files, and under which names, is decided by the sample courses in src/client/sample-courses.ts.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { sampleFiles } from "./client/sample-courses.ts";
import { stripSensorData } from "./shared/sensor-data.ts";

const SAMPLES = sampleFiles();

await mkdir("public/samples", { recursive: true });
for (const [source, target] of SAMPLES) {
  await writeFile(`public/samples/${target}`, stripSensorData(await readFile(`test-data/${source}`, "utf8")));
}
console.log(`Copied ${SAMPLES.length} sample tracks to public/samples, without heart rate, cadence, power and temperature`);
