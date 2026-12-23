import type { Flight, FlightData } from '../flight-data.service';
import { SHAPE } from './aircraft-shapes';
import { day, fmt } from './format';

export interface Fact { lead: string; text: string; }

/**
 * The parts of the facts that flights.json can't know. Everything else (cities, dates, distances, counts) is
 * worked out from the data, so the facts follow new flights automatically.
 */
export const FACT_NOTES = {
  /** A day worth a fact of its own: every flight on that aircraft that day becomes the route. */
  milestone: {
    reg: 'VT-JRA',
    date: '2024-01-22',
    lead: 'Day one.',
    claim: 'I was on India’s first A350 (VT-JRA) on its first day of scheduled flights'
  },
  /** Hand-written context for particular flights, keyed by date + route. Used when that flight is the longest. */
  flights: {
    '2024-10-25MAAFRA': { age: '24 years old', why: 'that took me to Germany for my Master’s' }
  } as Record<string, { age: string; why: string }>
};

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const num = (n: number) => WORDS[n] ?? String(n);
const times = (n: number) => n === 1 ? 'once' : n === 2 ? 'twice' : `${num(n)} times`;
/** "Airbus A340-300" -> "A340", "Boeing 787-9" -> "787". */
const shortType = (ac: string) => ac.replace(/^(Airbus|Boeing|Bombardier) /, '').replace(/-\d+\w*$/, '');
/** Keep registrations like VT-TQB on one line: their hyphen becomes a non-breaking one. */
const keepRegs = (t: string) => t.replace(/\b([A-Z0-9]{1,2})-([A-Z0-9]{2,5})\b/g, '$1‑$2');

export function buildFacts(d: FlightData): Fact[] {
  const { F, A } = d, city = (c: string) => A[c].city, out: Fact[] = [];
  if (!F.length) return out;

  // 1. A milestone day, with the route worked out from that aircraft's flights that day.
  const m = FACT_NOTES.milestone, legs = F.filter(f => f.reg === m.reg && f.d === m.date);
  if (legs.length) {
    const route = legs.map((f, i) => i === 0 ? `${city(f.a)} to ${city(f.b)}` : `then on to ${city(f.b)}`).join(', ');
    out.push({ lead: m.lead, text: `${m.claim}, ${day(m.date)}: ${route}.` });
  }

  // 2. The longest flight, with its story when there is one.
  const longest = F.reduce((a, b) => b.km > a.km ? b : a), shortest = F.reduce((a, b) => b.km < a.km ? b : a);
  const note = FACT_NOTES.flights[longest.d + longest.a + longest.b];
  const plane = `${longest.al} ${shortType(longest.ac)}`, leg = `${city(longest.a)} to ${city(longest.b)}, ${fmt(longest.km)} km`;
  if (note) {
    const engines = (SHAPE[longest.ac]?.[4] ?? 1) * 2;
    out.push({ lead: `${note.age}, ${num(engines)} engines.`, text: `The ${plane} ${note.why}: ${leg}, still my longest flight.` });
  } else {
    out.push({ lead: `${fmt(longest.km)} km.`, text: `The ${plane} from ${city(longest.a)} to ${city(longest.b)}, my longest flight.` });
  }

  // 3. The aircraft I've boarded most often, preferring one that changed airline in between.
  const byReg = new Map<string, Flight[]>();
  F.forEach(f => { if (f.reg) byReg.set(f.reg, [...(byReg.get(f.reg) || []), f]); });
  const repeats = [...byReg.entries()].filter(([, v]) => v.length > 1).sort((a, b) => b[1].length - a[1].length);
  const moved = repeats.find(([, v]) => new Set(v.map(f => f.al)).size > 1);
  if (moved) {
    const [reg, v] = moved, als = [...new Set(v.map(f => f.al))];
    const years = +v[v.length - 1].d.slice(0, 4) - +v[0].d.slice(0, 4);
    const span = years > 0 ? ` in ${num(years)} year${years > 1 ? 's' : ''}` : '';
    const first = v.filter(f => f.al === als[0]).length;
    out.push({ lead: 'Same plane, new airline.', text: `I flew ${reg} ${times(v.length)}${span}: ${times(first)} as ${als[0]}, then again after it became ${als[1]}.` });
  } else if (repeats.length) {
    const [reg, v] = repeats[0];
    out.push({ lead: `Same plane, ${num(v.length)} times.`, text: `I flew ${reg} ${times(v.length)}.` });
  }

  // 4. Shortest against longest. The ratio uses the rounded distances shown, so the numbers agree for the reader.
  if (shortest !== longest) {
    out.push({
      lead: `${fmt(shortest.km)} km.`,
      text: `${city(shortest.a)} to ${city(shortest.b)}, my shortest flight. My longest is ${Math.round(Math.round(longest.km) / Math.round(shortest.km))} times farther.`
    });
  }
  return out.map(f => ({ lead: keepRegs(f.lead), text: keepRegs(f.text) }));
}
