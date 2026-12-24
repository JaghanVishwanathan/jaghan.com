/* Fuselage outline and cockpit glazing for the drawn aircraft, in metres, nose to the left, roof at y = 0.
 *
 * The nose is a superellipse quadrant, sized per family from side-view drawings: where the crown and the belly
 * become straight, how high the tip sits, and how pointed it is. The cockpit windows are cut from a band whose top
 * edge is the nose skin moved inwards by a fixed distance, so the glass always follows the nose, whatever the type. */

type Pt = [number, number];

interface Nose {
  /** Crown and belly become straight this far back, in body depths. */
  top: number; bot: number;
  /** Height of the nose tip below the roof, as a share of body depth. */
  tip: number;
  /** Superellipse exponent: 2 is a plain ellipse, lower is more pointed. */
  n: number;
  /** Cockpit glazing, in body depths: front of the windscreen (bottom corner), the posts between panes, rear end. */
  xf: number; cuts: number[]; xe: number;
  /** Window sill height at the front and at the rear, and the skin margin above the glass. */
  yf: number; yr: number; gap: number;
  /** How far the windscreen's top corner sits behind its bottom corner. */
  rake: number;
}

const NOSES: Record<string, Nose> = {
  a320: { top: 1.15, bot: 0.85, tip: 0.55, n: 2.3, xf: 0.42, cuts: [0.68, 0.9], xe: 1.06, yf: 0.222, yr: 0.198, gap: 0.048, rake: 0.075 },
  a330: { top: 1.2, bot: 0.85, tip: 0.55, n: 2.25, xf: 0.44, cuts: [0.7, 0.92], xe: 1.08, yf: 0.222, yr: 0.198, gap: 0.048, rake: 0.075 },
  a350: { top: 1.35, bot: 0.95, tip: 0.58, n: 2.0, xf: 0.5, cuts: [0.79, 1.02], xe: 1.18, yf: 0.25, yr: 0.215, gap: 0.048, rake: 0.08 },
  b737: { top: 1.4, bot: 0.95, tip: 0.55, n: 1.85, xf: 0.52, cuts: [0.8, 1.02], xe: 1.17, yf: 0.245, yr: 0.225, gap: 0.048, rake: 0.06 },
  b777: { top: 1.3, bot: 0.9, tip: 0.55, n: 2.1, xf: 0.48, cuts: [0.76, 0.98], xe: 1.13, yf: 0.24, yr: 0.215, gap: 0.048, rake: 0.06 },
  b787: { top: 1.7, bot: 1.05, tip: 0.58, n: 1.7, xf: 0.62, cuts: [0.88, 1.1, 1.3], xe: 1.45, yf: 0.27, yr: 0.205, gap: 0.048, rake: 0.06 },
  dash: { top: 1.3, bot: 0.85, tip: 0.55, n: 1.9, xf: 0.46, cuts: [0.74, 0.95], xe: 1.1, yf: 0.26, yr: 0.235, gap: 0.05, rake: 0.07 },
};

export const familyOf = (type: string): string =>
  type.includes('A350') ? 'a350' : type.includes('787') ? 'b787' : type.includes('777') ? 'b777' : type.includes('737') ? 'b737'
    : type.includes('Dash') ? 'dash' : /A33|A34/.test(type) ? 'a330' : 'a320';

const N = (v: number) => +v.toFixed(3);
const line = (pts: Pt[]) => pts.map((p, i) => (i ? 'L' : 'M') + N(p[0]) + ' ' + N(p[1])).join('');

export interface Airframe {
  /** Closed outline of the fuselage. */
  hull: string;
  /** Cockpit glass, reflections and (A350) the black mask, as SVG. */
  cockpit: string;
  /** Radome seam and other faint skin lines, as a path. */
  seams: string;
  /** Where the cockpit (and the A350 mask) ends, in metres: the first door goes behind it. */
  clear: number;
}

export function airframe(type: string, L: number, D: number, fair?: [number, number, number]): Airframe {
  const fam = familyOf(type), z = NOSES[fam], S = 32;
  const sup = (c: number) => Math.pow(Math.max(c, 0), 2 / z.n);
  const top: Pt[] = [], bot: Pt[] = [];
  for (let i = 0; i <= S; i++) {
    const t = (i / S) * Math.PI / 2, c = Math.cos(t), s = Math.sin(t);
    top.push([D * z.top * (1 - sup(c)), D * z.tip * (1 - sup(s))]);
    bot.push([D * z.bot * (1 - sup(c)), D * z.tip + D * (1 - z.tip) * sup(s)]);
  }
  const at = (pts: Pt[], x: number, beyond: number) => {
    if (x >= pts[pts.length - 1][0]) return beyond;
    if (x <= 0) return pts[0][1];
    let i = 1; while (pts[i][0] < x) i++;
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    return y0 + (y1 - y0) * (x - x0) / (x1 - x0 || 1);
  };
  const skinTop = (x: number) => at(top, x, 0), skinBot = (x: number) => at(bot, x, D);

  // The tail cone is shared by every type: the roof drops to the APU, the belly sweeps up from behind the wing.
  const tail = `H${N(L * .79)}C${N(L * .88)} 0 ${N(L * .96)} ${N(D * .1)} ${N(L * .995)} ${N(D * .21)}Q${N(L * 1.004)} ${N(D * .27)} ${N(L * .993)} ${N(D * .33)}C${N(L * .93)} ${N(D * .5)} ${N(L * .85)} ${N(D * .98)} ${N(L * .7)} ${N(D)}`;
  // Wing-to-body fairing: a shallow, flat-bottomed bulge under the wing root.
  let belly = '';
  if (fair) {
    const [x0, x1, dep] = fair, w = x1 - x0;
    belly = `H${N(x1)}C${N(x1 - .12 * w)} ${N(D)} ${N(x1 - .2 * w)} ${N(D + dep)} ${N(x1 - .34 * w)} ${N(D + dep)}H${N(x0 + .28 * w)}C${N(x0 + .14 * w)} ${N(D + dep)} ${N(x0 + .05 * w)} ${N(D)} ${N(x0)} ${N(D)}`;
  }
  const hull = line(top) + tail + belly + 'H' + N(bot[S][0]) + line(bot.slice().reverse()).replace(/^M/, 'L') + 'Z';

  // Glazing band: the top edge is the skin moved in by `gap` along its normal, the sill is a straight line.
  const g = z.gap * D, d = D;
  const edge = (x: number) => { const sl = (skinTop(x + .02) - skinTop(x - .02)) / .04; return skinTop(x) + g * Math.sqrt(1 + sl * sl); };
  const xf = z.xf * d, xe = z.xe * d, sill = (x: number) => d * (z.yf + (z.yr - z.yf) * (x - xf) / (xe - xf));
  const post = .04 * d, lean = .02 * d;
  const pane = (a: number, b: number, a2: number, b2: number, m = 0) => {
    const pts: Pt[] = [];
    for (let i = 0; i <= 10; i++) { const x = a2 + (b2 - a2) * i / 10; pts.push([x, edge(x) - m]); }
    // The rear pane's aft edge bows out a little, as on the real aircraft.
    if (b2 > b) pts.push([b + (b2 - b) * .55, (edge(b2) + sill(b)) / 2]);
    pts.push([b, sill(b) + m], [a, sill(a) + m]);
    return line(pts) + 'Z';
  };
  const bounds = [xf, ...z.cuts.map(c => c * d), xe];
  const panes: string[] = [];
  for (let i = 0; i < bounds.length - 1; i++) {
    const first = i === 0, last = i === bounds.length - 2;
    const a = first ? bounds[i] : bounds[i] + post / 2, b = last ? bounds[i + 1] - .07 * d : bounds[i + 1] - post / 2;
    const a2 = first ? bounds[i] + z.rake * d : a + lean, b2 = last ? bounds[i + 1] : b + lean;
    panes.push(pane(a, b, a2, b2));
  }
  let cockpit = '';
  let clear = xe;
  if (fam === 'a350') {
    // The A350's black mask: hugs the glass and sweeps back to a point.
    const m: Pt[] = [];
    const m0 = xf - .05 * d, m1 = xe + .03 * d, mg = (x: number) => edge(x) - g * .55;
    for (let i = 0; i <= 14; i++) { const x = m0 + .06 * d + (m1 - m0 - .06 * d) * i / 14; m.push([x, mg(x)]); }
    const tip: Pt = [xe + .2 * d, sill(xe) - .06 * d];
    m.push([xe + .12 * d, mg(xe) + .025 * d], tip, [xe + .05 * d, sill(xe) + .035 * d], [m0, sill(xf) + .03 * d]);
    cockpit += `<path d="${line(m)}Z" fill="#0d1218" stroke="#0d1218" stroke-width="${N(.03 * d)}" stroke-linejoin="round"/>`;
    clear = tip[0];
  }
  const fm = .016 * d;
  cockpit += `<path d="${pane(xf - fm * 1.4, xe - .07 * d + fm, xf + z.rake * d - fm * .6, xe + fm, fm)}" fill="#0b0f14" stroke="#0b0f14" stroke-width="${N(.01 * d)}" stroke-linejoin="round"/>`;
  cockpit += `<g fill="url(#trv-glass)">${panes.map(p => `<path d="${p}"/>`).join('')}</g>`;

  // Radome seam: a faint arc where the nose cone meets the fuselage.
  const r = z.top * .3 * d;
  const seams = `M${N(r)} ${N(skinTop(r))}Q${N(r + .1 * d)} ${N(z.tip * d)} ${N(r * .8)} ${N(skinBot(r * .8))}`;
  return { hull, cockpit, seams, clear };
}

/** The fuselage side profile as numbers, for the 3D model: roof and belly height (m below the roof line) at x. */
export function profile(type: string, L: number, D: number): { top: (x: number) => number; bot: (x: number) => number; end: number } {
  const z = NOSES[familyOf(type)], S = 48;
  const sup = (c: number) => Math.pow(Math.max(c, 0), 2 / z.n);
  const top: Pt[] = [], bot: Pt[] = [];
  for (let i = 0; i <= S; i++) {
    const t = (i / S) * Math.PI / 2, c = Math.cos(t), s = Math.sin(t);
    top.push([D * z.top * (1 - sup(c)), D * z.tip * (1 - sup(s))]);
    bot.push([D * z.bot * (1 - sup(c)), D * z.tip + D * (1 - z.tip) * sup(s)]);
  }
  const cubic = (p: Pt[]): Pt[] => {
    const o: Pt[] = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40, a = (1 - t) ** 3, b = 3 * (1 - t) ** 2 * t, c = 3 * (1 - t) * t * t, d = t ** 3;
      o.push([a * p[0][0] + b * p[1][0] + c * p[2][0] + d * p[3][0], a * p[0][1] + b * p[1][1] + c * p[2][1] + d * p[3][1]]);
    }
    return o;
  };
  // The same tail cone as the 2D outline: the roof drops to the APU, the belly sweeps up from behind the wing.
  const tTop = cubic([[L * .79, 0], [L * .88, 0], [L * .96, D * .1], [L * .994, D * .21]]);
  const tBot = cubic([[L * .7, D], [L * .85, D * .98], [L * .93, D * .5], [L * .994, D * .33]]);
  const at = (pts: Pt[], x: number) => {
    if (x <= pts[0][0]) return pts[0][1];
    if (x >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
    let i = 1; while (pts[i][0] < x) i++;
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    return y0 + (y1 - y0) * (x - x0) / (x1 - x0 || 1);
  };
  return {
    top: x => x < top[S][0] ? at(top, x) : x < L * .79 ? 0 : at(tTop, x),
    bot: x => x < bot[S][0] ? at(bot, x) : x < L * .7 ? D : at(tBot, x),
    end: L * .994
  };
}
