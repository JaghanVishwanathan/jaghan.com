import { geoDistance } from 'd3-geo';
import { interpolateRgb } from 'd3-interpolate';

export const rad = Math.PI / 180;

/** Where the sun is overhead at a given time, good to about a degree. Returns [lon, lat]. */
export function sunAt(ms: number): [number, number] {
  const n = ms / 864e5 - 10957.5,
    g = (357.528 + 0.9856003 * n) * rad,
    L = 280.46 + 0.9856474 * n,
    l = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad,
    e = 23.439 * rad;
  const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) / rad,
    dec = Math.asin(Math.sin(e) * Math.sin(l)) / rad;
  let lon = ra - (280.46062 + 360.98564737 * n);
  lon = (((lon + 180) % 360) + 360) % 360 - 180;
  return [lon, dec];
}

/** Sun height in degrees above the horizon at a point and time. */
export function alt(pt: [number, number], ms: number): number {
  return 90 - geoDistance(pt, sunAt(ms)) / rad;
}

export const sky = (a: number): string =>
  a > 8 ? 'Daylight' : a > 0 ? 'Low sun' : a > -12 ? 'Twilight' : 'Night';

/** Cabin-window sky: [sun height, top, middle, horizon]. */
const SK: [number, string, string, string][] = [
  [-90, '#02040a', '#060b18', '#0c1730'],
  [-14, '#030612', '#0a1430', '#1b2a52'],
  [-5, '#0f1c45', '#5b4a86', '#e07a4c'],
  [1, '#27549a', '#c99aa0', '#ffb066'],
  [10, '#2673c4', '#7fbdea', '#d9eefb'],
  [90, '#1763bd', '#6db5ee', '#d3ecfc']
];

export function skyAt(a: number): string[] {
  let i = 1;
  while (i < SK.length - 1 && a > SK[i][0]) i++;
  const x = SK[i - 1], y = SK[i], t = Math.max(0, Math.min(1, (a - x[0]) / (y[0] - x[0])));
  return [1, 2, 3].map(j => interpolateRgb(x[j] as string, y[j] as string)(t));
}
