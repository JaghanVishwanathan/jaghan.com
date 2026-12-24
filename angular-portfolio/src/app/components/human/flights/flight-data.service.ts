import { Injectable } from '@angular/core';
import { geoDistance, geoInterpolate } from 'd3-geo';
import type { MultiPolygon } from 'geojson';
import { day, NOTES } from './lib/format';
import { alt } from './lib/sun';

export type LonLat = [number, number];

/** One flight as stored in flights.json. Seats are never stored. */
export interface RawFlight {
  d: string;      // local departure date
  u: string;      // departure in UTC
  a: string;      // from airport code
  b: string;      // to airport code
  dep: string;    // local times, empty when unknown
  arr: string;
  min: number;
  no: string;     // flight number, empty when unknown
  al: string;     // airline (key in LIV)
  ac: string;     // aircraft type (key in SHAPE)
  reg: string;    // registration, empty when unknown
  side?: 'R';     // window on the right: flips the cabin-window wing
}

export interface Flight extends RawFlight {
  i: number;
  p: LonLat;
  q: LonLat;
  rad: number;
  km: number;
  /** Kilometres flown before this flight. */
  at: number;
  t0: number;
  go: (t: number) => LonLat;
  alt: number;
  again?: boolean;
  note?: string;
}

export interface Airport { code: string; lat: number; lon: number; city: string; cc: string; }
export interface CountryOutline { cc: string; polys: MultiPolygon['coordinates']; }

export interface FlightData {
  F: Flight[];
  A: Record<string, Airport>;
  AP: Airport[];
  land: MultiPolygon;
  ctry: CountryOutline[];
  sum: number;
  P: (code: string) => LonLat;
}

const KM = 6371;
const BASE = '/assets/flights/data/';

@Injectable({ providedIn: 'root' })
export class FlightDataService {
  private cache?: Promise<FlightData>;

  load(): Promise<FlightData> {
    return (this.cache ??= this.fetchAll().catch(e => { this.cache = undefined; throw e; }));
  }

  private async fetchAll(): Promise<FlightData> {
    const get = <T>(f: string): Promise<T> =>
      fetch(new URL(BASE + f + '.json', document.baseURI)).then(r => {
        if (!r.ok) throw new Error(`${f}.json: HTTP ${r.status}`);
        return r.json() as Promise<T>;
      });
    const [raw, AP, polys, ctry] = await Promise.all([
      get<RawFlight[]>('flights'),
      get<Airport[]>('airports'),
      get<MultiPolygon['coordinates']>('land'),
      get<CountryOutline[]>('countries')
    ]);

    const A: Record<string, Airport> = Object.fromEntries(AP.map(a => [a.code, a]));
    const P = (c: string): LonLat => [A[c].lon, A[c].lat];
    const seen: Record<string, Flight> = {};
    let sum = 0;

    const F = raw.map((r, i) => {
      const p = P(r.a), q = P(r.b), rad = geoDistance(p, q), t0 = Date.parse(r.u);
      const f: Flight = { ...r, i, p, q, rad, km: rad * KM, at: sum, t0, go: geoInterpolate(p, q) as (t: number) => LonLat, alt: alt(p, t0) };
      sum += f.km;
      const key = f.d + f.a + f.b, old = f.reg ? seen[f.reg] : undefined;
      if (old) {
        f.again = old.again = true;
        f.note = old.d === f.d
          ? 'Same aircraft as the leg before.'
          : `I’d flown on this exact aircraft before, on ${day(old.d)}${old.al !== f.al ? `, when it still belonged to ${old.al}` : ''}.`;
      }
      if (NOTES[key]) f.note = NOTES[key];
      if (f.reg) seen[f.reg] = f;
      return f;
    });

    return { F, A, AP, land: { type: 'MultiPolygon', coordinates: polys }, ctry, sum, P };
  }
}
