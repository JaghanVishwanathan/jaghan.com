import { range } from 'd3-array';

/**
 * Paint by airline.
 * body: base colour. areas: [colour, path] on the body, where x runs 0 (nose) to 1 (tail) and y runs 0 (roof) to 1 (belly).
 * fin: base colour behind the tail art, which is the picture assets/flights/tails/tail-<art>.webp.
 * eng: engine cowling. tip: winglet. reg: registration colour. rx: where the registration ends.
 * A colour of the form url(#trv-…) refers to a pattern in the shared defs (see aircraft-svg.ts).
 */
export interface Livery {
  art: string;
  body: string;
  areas: [string, string][];
  eng: string;
  tip: string;
  fin: string;
  reg?: string;
  rx?: number;
  /** Fuselage titles: x along the body (0 nose, 1 tail), baseline y (0 roof, 1 belly), size as a share of body depth. */
  titles?: { t: string; x: number; y?: number; size?: number; font: string; fill: string; weight?: number; italic?: boolean; ls?: number }[];
  /** Lettering on the near engine cowling. */
  engText?: { t: string; font: string; fill: string };
}

type Pt = [number, number];

/** Etihad's mosaic, laid out by a seeded shuffle. */
const facets = (cols: number, rows: number, x0: number, x1: number, pal: string[], keep: (k: number) => number): [string, Pt[]][] => {
  let sd = 7;
  const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const G: Pt[][] = range(cols + 1).map(i => range(rows + 1).map(j => [
    x0 + (x1 - x0) * (i + (i && i < cols ? R() * 0.7 - 0.35 : 0)) / cols,
    -0.05 + 1.15 * (j + (j && j < rows ? R() * 0.7 - 0.35 : 0)) / rows
  ] as Pt));
  const o: [string, Pt[]][] = [];
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const q = [G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]],
      t = R() < 0.5 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]];
    t.forEach(k => { if (R() < keep(i / cols)) o.push([pal[Math.floor(R() * pal.length)], k.map(n => q[n])]); });
  }
  return o;
};

const SANS = 'Inter, "Helvetica Neue", Arial, sans-serif', SERIF = 'Georgia, "Times New Roman", serif', AR = '"Noto Naskh Arabic", "Segoe UI", Arial, serif';

const GOLD = ['#b98a4a', '#e8982c', '#6e4a34', '#f3ead9', '#c9b48d', '#8a6440', '#dcc69c', '#a79a86'];

export const LIV: Record<string, Livery> = {
  'IndiGo': { art: 'indigo', body: '#f6f7f9', areas: [['#62afdc', 'M.11 1.1C.17 .75 .22 .5 .31 .45L.36 .45C.27 .56 .2 .75 .15 1.1Z'], ['#0c1d9b', 'M.15 1.1C.21 .75 .27 .5 .37 .47C.46 .44 .52 .62 .56 .78C.6 .9 .66 .95 .7 .92C.78 .84 .83 .45 .865 -.1H1.02V1.1Z'], ['#62afdc', 'M.71 .8C.77 .68 .81 .3 .83 -.1H.85C.83 .35 .78 .7 .71 .8Z']], eng: '#0c1d9b', tip: '#0c1d9b', fin: '#f6f7f9',
    titles: [{ t: 'IndiGo', x: 0.17, size: 0.27, font: SANS, fill: '#0c1d9b', weight: 700 }], engText: { t: 'IndiGo', font: SANS, fill: '#ffffff' } },
  'Air India': { art: 'airindia', body: '#f8f6f2', areas: [['#a8843f', 'M.24 1.1C.27 .88 .3 .845 .34 .845H.71C.75 .845 .77 .92 .79 1.1Z'], ['#8c1c1a', 'M.29 1.1C.31 .92 .33 .885 .36 .885H.7C.73 .885 .74 .95 .76 1.1Z'], ['#5b2079', 'M.862 -.1H.888L.872 1.1H.842Z'], ['#cc9d50', 'M.884 -.1H.904L.888 1.1H.868Z'], ['#d1481f', 'M.9 -.1H1.02V1.1H.884Z']], eng: '#d1481f', tip: '#cc9d50', fin: '#f8f6f2',
    titles: [{ t: 'AIR INDIA', x: 0.17, size: 0.3, font: SANS, fill: '#c8102e', weight: 800, ls: 0.06 }] },
  'Etihad': { art: 'etihad', body: '#e2d1b0', areas: facets(8, 2, 0.56, 1.03, GOLD, k => 0.25 + k * 1.1).map(([c, p]) => [c, 'M' + p.map(q => q.map(v => v.toFixed(3)).join(' ')).join('L') + 'Z'] as [string, string]), eng: '#eceae6', tip: '#8a6440', rx: 0.77, fin: '#d9c49a',
    titles: [{ t: 'ETIHAD', x: 0.17, size: 0.2, font: SANS, fill: '#6e4a34', weight: 600, ls: 0.2 }, { t: 'الاتحاد', x: 0.33, size: 0.22, font: AR, fill: '#6e4a34', weight: 700 }] },
  'Vistara': { art: 'vistara', body: '#f7f6f5', areas: [['#4b1548', 'M.755 1.1L.81 -.1H1.02V1.1Z'], ['#c79a55', 'M.79 1.1L.89 -.1H.9L.8 1.1ZM.825 1.1L.93 -.1H.94L.835 1.1ZM.79 .35L.93 .8L.925 .88L.785 .43Z']], eng: '#f7f6f5', tip: '#4b1548', rx: 0.768, fin: '#4b1548',
    titles: [{ t: 'vistara', x: 0.3, size: 0.32, font: SANS, fill: '#4b1548', weight: 500, ls: 0.02 }] },
  'AirAsia': { art: 'airasia', body: '#f8f8f7', areas: [['#e01b22', 'M.74 1.1C.8 .8 .835 .4 .85 -.1H1.02V1.1Z']], eng: '#e01b22', tip: '#e01b22', rx: 0.8, fin: '#e01b22',
    titles: [{ t: 'AirAsia', x: 0.2, y: 0.42, size: 0.38, font: SANS, fill: '#e01b22', weight: 800, italic: true }], engText: { t: 'airasia', font: SANS, fill: '#ffffff' } },
  'Akasa Air': { art: 'akasa', body: '#f8f5ee', areas: [['#ff5a1a', 'M.66 1.1C.76 .92 .83 .5 .865 -.1H1.02V1.1Z'], ['#4d1f8f', 'M.54 1.1C.7 .9 .79 .5 .83 -.1H.868C.835 .55 .77 .95 .68 1.1Z']], eng: '#ff5a1a', tip: '#ff5a1a', fin: '#ff5a1a',
    titles: [{ t: 'Akasa Air', x: 0.17, size: 0.25, font: SANS, fill: '#ff5a1a', weight: 700 }] },
  'Emirates': { art: 'emirates', body: '#f8f7f5', areas: [['#d71a21', 'M.69 1.1C.77 .92 .8 .5 .83 -.1H.872C.845 .5 .8 .95 .71 1.1Z']], eng: '#f8f7f5', tip: '#c9cdd2', fin: '#f8f7f5',
    titles: [{ t: 'Emirates', x: 0.17, y: 0.29, size: 0.22, font: SERIF, fill: '#8c6a33', weight: 700 }, { t: 'طيران الإمارات', x: 0.31, y: 0.29, size: 0.2, font: AR, fill: '#8c6a33', weight: 700 }],
    engText: { t: 'Emirates', font: SERIF, fill: '#d71a21' } },
  'Ryanair': { art: 'ryanair', body: '#f8f9fa', areas: [['#f2c921', 'M-.02 .68C.2 .62 .5 .62 .7 .56C.84 .48 .92 .32 1.02 .14V1.1H-.02Z'], ['#0c2c84', 'M-.02 .74C.2 .68 .5 .68 .7 .62C.85 .54 .94 .38 1.02 .2V1.1H-.02Z']], eng: '#0c2c84', tip: '#0c2c84', fin: '#0c2c84',
    titles: [{ t: 'RYANAIR', x: 0.17, size: 0.24, font: SANS, fill: '#0c2c84', weight: 800 }] },
  'Thai Lion Air': { art: 'thailion', body: '#f9f9f8', areas: [], eng: '#e3151a', tip: '#e3151a', fin: '#f9f9f8',
    titles: [{ t: 'Thai', x: 0.3, y: 0.4, size: 0.15, font: SANS, fill: '#e3151a', weight: 800, italic: true }, { t: 'Lion', x: 0.34, y: 0.74, size: 0.36, font: SERIF, fill: '#e3151a', weight: 700, italic: true }] },
  'Jet Airways': { art: 'jet', body: '#f4f5f6', areas: [['#bfc9d3', 'M-.02 .7C.2 .6 .4 .6 1.02 .62V1.1H-.02Z'], ['#f3b21a', 'M-.02 .66C.06 .5 .12 .43 .2 .44C.3 .46 .4 .4 .5 .4V.56C.4 .54 .3 .58 .2 .56C.12 .55 .06 .6 -.02 .78Z'], ['#ee8a1d', 'M.2 .44C.3 .46 .4 .4 .5 .4V.56C.4 .54 .33 .56 .2 .5Z'], ['#1c2657', 'M.3 .5C.45 .36 .56 .24 .7 .2C.76 .16 .78 .05 .795 -.1H1.02V.9C.92 .74 .75 .6 .5 .56C.42 .55 .36 .53 .3 .5Z']], eng: '#dfe3e7', tip: '#1c2657', reg: '#fff', fin: '#1c2657',
    titles: [{ t: 'JET AIRWAYS', x: 0.14, size: 0.2, font: SANS, fill: '#1c2657', weight: 700, ls: 0.08 }] },
  'SpiceJet': { art: 'spicejet', body: '#f8f8f7', areas: [['#e0202a', 'M.3 1.1C.45 .84 .6 .92 .7 .82C.81 .68 .855 .35 .875 -.1H1.02V1.1Z']], eng: '#f6f5f3', tip: '#e0202a', fin: '#e0202a',
    titles: [{ t: 'spicejet', x: 0.2, size: 0.32, font: SANS, fill: '#e0202a', weight: 800 }] },
  'Lufthansa': { art: 'lufthansa', body: '#f7f8f9', areas: [['#07163f', 'M.75 1.1L.862 -.1H1.02V1.1Z']], eng: '#eef0f2', tip: '#f7f8f9', fin: '#f7f8f9',
    titles: [{ t: 'Lufthansa', x: 0.17, size: 0.24, font: SANS, fill: '#07163f', weight: 600 }] },
  'Air India Express': { art: 'aix', body: '#f7f6f4', areas: [['#e8571f', 'M.26 1.1C.3 .87 .36 .83 .45 .83H.6C.64 .86 .67 .95 .69 1.1Z'], ['#1ba3b8', 'M.83 -.1H.87L.855 1.1H.8Z'], ['#d8253a', 'M.858 -.1H.9L.885 1.1H.845Z'], ['#c5c5c3', 'M.89 -.1H.915L.9 1.1H.878Z'], ['#ee7421', 'M.905 -.1H1.02V1.1H.892Z']], eng: '#ee6a1f', tip: '#ee6a1f', fin: '#dededb',
    titles: [{ t: 'air india express', x: 0.17, size: 0.22, font: SANS, fill: '#e8571f', weight: 700 }] },
  'Firefly': { art: 'firefly', body: '#f9f8f6', areas: [['#f4581c', 'M.49 -.1C.56 .3 .68 .78 .82 1.1H1.02V-.1Z'], ['#f4581c', 'M.27 1.1C.33 .75 .4 .62 .46 .62C.55 .64 .59 .88 .62 1.1Z']], eng: '#f4581c', tip: '#f4581c', fin: '#f4581c',
    titles: [{ t: 'firefly', x: 0.17, size: 0.27, font: SANS, fill: '#f4581c', weight: 800, italic: true }] },
  'Batik Air Malaysia': { art: 'batik', body: '#f8f6f3', areas: [['#c8321f', 'M.6 1.1C.7 .9 .785 .5 .805 -.1H1.02V1.1Z'], ['url(#trv-weave)', 'M.625 1.1C.72 .9 .8 .5 .82 -.1H1.02V1.1Z']], eng: '#f8f6f3', tip: '#d9512a', fin: '#35276b',
    titles: [{ t: 'Batik', x: 0.2, y: 0.52, size: 0.44, font: SERIF, fill: '#c8321f', weight: 700, italic: true }, { t: 'MALAYSIA', x: 0.27, y: 0.66, size: 0.1, font: SANS, fill: '#c8321f', weight: 700, ls: 0.12 }] }
};

/** Aircraft flown in another airline's paint, by registration: Air India flights on planes still wearing Vistara colours. */
export const PAINT: Record<string, string> = { 'VT-TQB': 'Vistara', 'VT-TSN': 'Vistara', 'VT-TSP': 'Vistara' };
export const paintOf = (f: { reg: string; al: string }): string => PAINT[f.reg] || f.al;

export const TAILS = '/assets/flights/tails/';
export const tailSrc = (al: string): string => `${TAILS}tail-${(LIV[al] || LIV['IndiGo']).art}.webp`;
