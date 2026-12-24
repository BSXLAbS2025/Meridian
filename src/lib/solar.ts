import { DaylightPhase } from '../types';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

/**
 * Returns the approximate subsolar point (latitude, longitude in degrees)
 * for a given UTC Date using standard solar declination and equation of time.
 */
export function getSubsolarPoint(date: Date): { lat: number; lon: number } {
  const startOfYear = Date.UTC(date.getUTCFullYear(), 0, 1);
  const dayOfYear = Math.floor((date.getTime() - startOfYear) / 86_400_000) + 1;
  const utcHours =
    date.getUTCHours() +
    date.getUTCMinutes() / 60 +
    date.getUTCSeconds() / 3600;

  // Fractional year in radians
  const gamma = ((2 * Math.PI) / 365) * (dayOfYear - 1 + (utcHours - 12) / 24);

  // Solar declination (radians)
  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  // Equation of time (minutes)
  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  // Subsolar longitude in degrees [-180, 180]
  let lon = -(utcHours - 12) * 15 - eqTime / 4;
  while (lon > 180) lon -= 360;
  while (lon < -180) lon += 360;

  return { lat: decl * RAD_TO_DEG, lon };
}

/**
 * Returns solar elevation angle in degrees at a given coordinate and Date.
 */
export function getSolarElevation(lat: number, lon: number, date: Date): number {
  const sub = getSubsolarPoint(date);
  const phi = lat * DEG_TO_RAD;
  const delta = sub.lat * DEG_TO_RAD;
  const hourAngle = (lon - sub.lon) * DEG_TO_RAD;

  const sinAlt =
    Math.sin(phi) * Math.sin(delta) +
    Math.cos(phi) * Math.cos(delta) * Math.cos(hourAngle);

  return Math.asin(Math.max(-1, Math.min(1, sinAlt))) * RAD_TO_DEG;
}

export function getDaylightPhase(lat: number, lon: number, date: Date): DaylightPhase {
  const elevation = getSolarElevation(lat, lon, date);
  if (elevation > 6) return 'Day';
  if (elevation < -6) return 'Night';

  // Distinguish dawn (rising) from dusk (setting) by comparing elevation 5 minutes later
  const later = new Date(date.getTime() + 5 * 60_000);
  const laterElevation = getSolarElevation(lat, lon, later);
  return laterElevation >= elevation ? 'Dawn' : 'Dusk';
}

/**
 * Generates an SVG path string covering the night side of an equirectangular map
 * (width x height) for the solar terminator at the given Date.
 */
export function buildNightOverlayPath(date: Date, width: number, height: number): string {
  const sub = getSubsolarPoint(date);
  const declRad = sub.lat * DEG_TO_RAD;
  const isNorthSummer = sub.lat >= 0;

  // Handle exact equinox numerically without division by zero
  const tanDecl = Math.abs(Math.tan(declRad)) < 1e-4
    ? (isNorthSummer ? 1e-4 : -1e-4)
    : Math.tan(declRad);

  const steps = 120;
  const points: Array<[number, number]> = [];

  for (let i = 0; i <= steps; i += 1) {
    const lon = -180 + (360 * i) / steps;
    const hourAngle = (lon - sub.lon) * DEG_TO_RAD;
    const latRad = Math.atan(-Math.cos(hourAngle) / tanDecl);
    const latDeg = latRad * RAD_TO_DEG;
    const x = ((lon + 180) / 360) * width;
    const y = ((90 - latDeg) / 180) * height;
    points.push([x, y]);
  }

  // Close along the winter pole (which is in night)
  const poleY = isNorthSummer ? height : 0;
  const start = points[0];
  let d = `M ${start[0].toFixed(1)} ${start[1].toFixed(1)}`;
  for (let i = 1; i < points.length; i += 1) {
    d += ` L ${points[i][0].toFixed(1)} ${points[i][1].toFixed(1)}`;
  }
  d += ` L ${width.toFixed(1)} ${poleY.toFixed(1)} L 0 ${poleY.toFixed(1)} Z`;
  return d;
}

export function projectEquirectangular(
  lat: number,
  lon: number,
  width: number,
  height: number
): { x: number; y: number } {
  return {
    x: ((lon + 180) / 360) * width,
    y: ((90 - lat) / 180) * height,
  };
}
