/**
 * Heart rate, cadence, power and temperature are personal data of the person who recorded a track. The sample
 * tracks on the site are public, so the copy that the site publishes has them removed; the file in test-data/ stays
 * as it was. Position, elevation and time stay: the analysis needs them, and nothing else.
 */
const SENSOR_ELEMENTS = "hr|cad|atemp|wtemp|power|PowerInWatts|depth";
const SENSOR = new RegExp(`\\s*<((?:[\\w-]+:)?)(?:${SENSOR_ELEMENTS})>[^<]*</\\1(?:${SENSOR_ELEMENTS})>`, "g");
const EMPTY_WRAPPER = /\s*<((?:[\w-]+:)?(?:TrackPointExtension|extensions))>\s*<\/\1>/g;

export function stripSensorData(gpx: string): string {
  let text = gpx.replace(SENSOR, "");
  // A wrapper that held only sensor data is empty now; removing it may empty the one around it.
  for (let previous = ""; previous !== text;) {
    previous = text;
    text = text.replace(EMPTY_WRAPPER, "");
  }
  return text;
}
