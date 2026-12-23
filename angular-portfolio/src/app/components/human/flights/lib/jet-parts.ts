/* Wing, engines, tailplane and landing gear for the jets, drawn as a true side elevation in metres (nose left,
 * roof at y = 0). Seen exactly from the side, a swept wing with dihedral is a thin sliver that rises towards the tip
 * and sweeps back; the tailplane likewise. Dimensions are the real ones per family (root and tip chord, semi-span,
 * sweep, dihedral, engine stations, gear height, tyre size), so the parts sit where they do on the aircraft. */
import { range } from 'd3-array';
import { familyOf } from './airframe';
import { SHAPE, type Winglet } from './aircraft-shapes';
import type { Livery } from './liveries';

type Pt = [number, number];
const N = (v: number) => +v.toFixed(2);
const poly = (pts: Pt[]) => 'M' + pts.map(p => N(p[0]) + ' ' + N(p[1])).join('L') + 'Z';
const rad = Math.PI / 180;

export interface Wing {
  /** Root leading edge, as a share of fuselage length. */
  x: number;
  /** Root and tip chord, semi-span (m), leading-edge sweep and dihedral (degrees). */
  cr: number; ct: number; b: number; sweep: number; dih: number;
  /** Fuselage bottom to ground (m), main tyre radius (m), engine stations from the centreline (m). */
  gear: number; rw: number; eng: number[];
  /** How far the nacelle sticks out ahead of the leading edge (share of its length), and how far it hangs below (share of its diameter). */
  fwd: number; drop: number;
}

export const WINGS: Record<string, Wing> = {
  a320: { x: .34, cr: 6.1, ct: 1.5, b: 16.9, sweep: 27, dih: 5.1, gear: 1.95, rw: .57, eng: [5.75], fwd: .65, drop: .6 },
  b737: { x: .35, cr: 6.4, ct: 1.25, b: 16.4, sweep: 28, dih: 6, gear: 1.8, rw: .56, eng: [4.9], fwd: .8, drop: .5 },
  a330: { x: .36, cr: 10.6, ct: 2.6, b: 28.5, sweep: 31, dih: 5.5, gear: 2.5, rw: .63, eng: [9.4, 17.6], fwd: .7, drop: .6 },
  b777: { x: .37, cr: 13, ct: 2.6, b: 30.4, sweep: 32, dih: 6, gear: 3.1, rw: .66, eng: [9.6], fwd: .75, drop: .6 },
  b787: { x: .37, cr: 11, ct: 2, b: 29, sweep: 32, dih: 6.5, gear: 2.7, rw: .63, eng: [9.4], fwd: .75, drop: .6 },
  a350: { x: .37, cr: 12, ct: 2.3, b: 31, sweep: 32, dih: 6, gear: 2.9, rw: .64, eng: [9.5], fwd: .75, drop: .6 }
};

export interface JetParts {
  /** Wing-to-body fairing on the belly: start, end, depth (m), for the fuselage outline. */
  fair: [number, number, number];
  /** Tailplane, drawn over the fuselage. */
  stab: string;
  /** Landing gear and its ground shadow, drawn behind the fuselage. */
  gear: string;
  /** Wing, winglet, engines: drawn over everything. */
  front: string;
  /** Ground line (m), for the frame. */
  ground: number;
  /** Overwing exits (m), narrow bodies only. */
  exits: number[];
}

export function jetParts(type: string, L: number, D: number, e: number, n: number, legs: number, tipk: Winglet, V: Livery): JetParts {
  const fam = familyOf(type);
  const W: Wing = { ...WINGS[fam] || WINGS['a320'], ...(type.includes('A321') ? { x: .38 } : type.includes('787-8') ? { x: .36 } : {}) };
  const wide = L > 50;
  const xr = L * W.x, yr = D * .86, tS = Math.tan(W.sweep * rad), tD = Math.tan(W.dih * rad);
  const le = (s: number) => xr + s * tS, ys = (s: number) => yr - s * tD;
  const chord = (s: number) => W.cr + (W.ct - W.cr) * s / W.b;
  const xtl = le(W.b), ytl = ys(W.b), ct = W.ct, cr = W.cr;
  const te = (s: number) => le(s) + chord(s);
  const tr = .065 * cr, tt = .1 * ct;

  // ---- wing: root section, tip section, joined by the leading and trailing edges ----
  const wing = poly([[xr, yr], [xr + .3 * cr, yr - tr], [xtl, ytl], [xtl + .3 * ct, ytl - tt], [xtl + ct, ytl], [xr + cr, yr + .02], [xr + .42 * cr, yr + .55 * tr]]);
  const hinge = `M${N(xr + .76 * cr)} ${N(yr - .25 * tr)}L${N(xtl + .74 * ct)} ${N(ytl - .4 * tt)}`;
  const lead = `M${N(xr + .02 * cr)} ${N(yr - .35 * tr)}L${N(xtl + .02)} ${N(ytl - .45 * tt)}`;
  const tracks = (wide ? [.22, .42, .62] : [.3, .56]).map(k => {
    const s = k * W.b, tx = te(s), ty = ys(s), c = chord(s), hf = .045 * cr + .08;
    return `M${N(tx - .5 * c)} ${N(ty + .02)}C${N(tx - .3 * c)} ${N(ty + hf * 1.25)} ${N(tx + .1 * c)} ${N(ty + hf)} ${N(tx + .28 * c)} ${N(ty + hf * .25)}L${N(tx + .05 * c)} ${N(ty - .04)}Z`;
  }).join('');

  // ---- winglet at the tip ----
  const H = tipk === 'curl' ? 3.2 : tipk === 'split' ? 2.1 : wide ? 2.7 : 2.4;
  const tipPath: Record<Winglet, string> = {
    none: '',
    fence: poly([[xtl + .05 * ct, ytl], [xtl + .82 * ct, ytl - .78], [xtl + .98 * ct, ytl - .74], [xtl + ct, ytl], [xtl + .96 * ct, ytl + .42], [xtl + .8 * ct, ytl + .44]]),
    shark: `M${N(xtl - .7)} ${N(ytl + .04)}C${N(xtl + .3 * ct)} ${N(ytl - .04)} ${N(xtl + .55 * ct)} ${N(ytl - .5)} ${N(xtl + .5 * ct + H * .55)} ${N(ytl - H)}L${N(xtl + .5 * ct + H * .55 + .55)} ${N(ytl - H + .05)}C${N(xtl + ct + .35)} ${N(ytl - .95)} ${N(xtl + ct + .05)} ${N(ytl - .25)} ${N(xtl + ct)} ${N(ytl + .02)}Z`,
    split: `M${N(xtl - .6)} ${N(ytl + .04)}C${N(xtl + .3 * ct)} ${N(ytl - .04)} ${N(xtl + .55 * ct)} ${N(ytl - .45)} ${N(xtl + .5 * ct + H * .55)} ${N(ytl - H)}L${N(xtl + .5 * ct + H * .55 + .45)} ${N(ytl - H + .05)}C${N(xtl + ct + .3)} ${N(ytl - .9)} ${N(xtl + ct + .05)} ${N(ytl - .2)} ${N(xtl + ct)} ${N(ytl + .02)}Z`
      + poly([[xtl + .45 * ct, ytl + .05], [xtl + .38 * ct + .35, ytl + 1], [xtl + .38 * ct + .7, ytl + .98], [xtl + ct, ytl + .05]]),
    rake: poly([[xtl, ytl], [xtl + ct + 2.8, ytl - .32], [xtl + ct + 3.05, ytl - .3], [xtl + ct, ytl + .06]]),
    curl: `M${N(xtl - .9)} ${N(ytl + .05)}C${N(xtl + .4 * ct)} ${N(ytl)} ${N(xtl + .7 * ct)} ${N(ytl - .6)} ${N(xtl + .75 * ct + 1.1)} ${N(ytl - H)}L${N(xtl + .75 * ct + 1.6)} ${N(ytl - H + .1)}C${N(xtl + ct + .6)} ${N(ytl - 1.2)} ${N(xtl + ct + .2)} ${N(ytl - .3)} ${N(xtl + ct)} ${N(ytl + .05)}Z`
  };
  const tipFill = tipk === 'rake' ? 'url(#trv-wingtop)' : V.tip;

  // ---- engines: nacelle, intake lip, core nozzle and plug, pylon ----
  const l = e * 1.85;
  const engine = (s: number) => {
    const ex = le(s) - W.fwd * l, wy = ys(s), cy = wy + W.drop * e + .1, c = chord(s);
    const q = (k: number) => N(ex + l * k), Yc = (k: number) => N(cy + e * k);
    const cowl = `M${q(0)} ${Yc(-.46)}Q${q(.32)} ${Yc(-.54)} ${q(.72)} ${Yc(-.41)}L${q(.78)} ${Yc(-.36)}V${Yc(.36)}L${q(.72)} ${Yc(.41)}Q${q(.32)} ${Yc(.53)} ${q(0)} ${Yc(.45)}Q${q(-.035)} ${Yc(0)} ${q(0)} ${Yc(-.46)}Z`;
    const pylon = poly([[ex + .2 * l, cy - .44 * e], [le(s) + .2, wy - .06], [le(s) + .6 * c, wy + .04], [ex + 1.02 * l, cy - .18 * e], [ex + .8 * l, cy - .34 * e]]);
    const text = V.engText ? `<text x="${q(.4)}" y="${Yc(.07)}" text-anchor="middle" font-size="${N(e * .19)}" font-family="${V.engText.font}" font-weight="700" fill="${V.engText.fill}">${V.engText.t}</text>` : '';
    return `<path d="${pylon}" fill="url(#trv-pylon)"/>`
      + `<path d="M${q(.76)} ${Yc(-.31)}L${q(1)} ${Yc(-.19)}V${Yc(.21)}L${q(.76)} ${Yc(.33)}Z" fill="url(#trv-hot)"/>`
      + `<path d="M${q(.99)} ${Yc(-.13)}Q${q(1.13)} ${Yc(.01)} ${q(.99)} ${Yc(.15)}Z" fill="#4b4743"/>`
      + `<path d="${cowl}" fill="${V.eng}"/><path d="${cowl}" fill="url(#trv-tube)"/>`
      + `<path d="M${q(.44)} ${Yc(-.51)}Q${q(.47)} ${Yc(0)} ${q(.44)} ${Yc(.5)}" fill="none" stroke="#0a1220" stroke-opacity=".22" stroke-width=".05"/>`
      + `<path d="M${q(0)} ${Yc(-.46)}Q${q(-.05)} ${Yc(0)} ${q(0)} ${Yc(.45)}Q${q(.04)} ${Yc(0)} ${q(0)} ${Yc(-.46)}Z" fill="url(#trv-lip)"/>`
      + text;
  };
  const engines = W.eng.slice(0, Math.max(1, n)).map(engine).join('');

  const front = `<path d="${wing}" fill="url(#trv-wingtop)"/>`
    + `<path d="${lead}" stroke="#fff" stroke-opacity=".55" stroke-width=".07" stroke-linecap="round"/>`
    + `<path d="${hinge}" stroke="#2c3540" stroke-opacity=".4" stroke-width=".05"/>`
    + `<path d="${tracks}" fill="#8b96a3"/>`
    + (tipPath[tipk] ? `<path d="${tipPath[tipk]}" fill="${tipFill}"/><path d="${tipPath[tipk]}" fill="url(#trv-tipshade)"/>` : '')
    + engines;

  // ---- tailplane: the same sliver, smaller ----
  const xs = L * (wide ? .852 : .846), yst = D * .32, crs = .1 * L, bs = .15 * L, cts = .034 * L;
  const xst = xs + bs * Math.tan(32 * rad), yt = yst - bs * Math.tan(7 * rad);
  const stabP = poly([[xs, yst], [xs + .3 * crs, yst - .07 * crs], [xst, yt], [xst + .3 * cts, yt - .08 * cts], [xst + cts, yt], [xs + crs, yst + .03], [xs + .4 * crs, yst + .05 * crs]]);
  const stab = `<path d="${stabP}" fill="url(#trv-wingtop)"/>`
    + `<path d="M${N(xs + .72 * crs)} ${N(yst - .03 * crs)}L${N(xst + .7 * cts)} ${N(yt - .05 * cts)}" stroke="#2c3540" stroke-opacity=".4" stroke-width=".05"/>`
    + `<path d="M${N(xs + .02 * crs)} ${N(yst - .03 * crs)}L${N(xst + .02)} ${N(yt - .04 * cts)}" stroke="#fff" stroke-opacity=".5" stroke-width=".06"/>`;

  // ---- landing gear ----
  const g = D + W.gear, rw = W.rw, sw = wide ? .36 : .27, top = D - .35;
  const tyre = (cx: number, r: number) => `<circle cx="${N(cx)}" cy="${N(g - r)}" r="${N(r)}" fill="#1b1f25"/><circle cx="${N(cx)}" cy="${N(g - r)}" r="${N(r * .92)}" fill="none" stroke="#323941" stroke-width="${N(r * .06)}"/><circle cx="${N(cx)}" cy="${N(g - r)}" r="${N(r * .55)}" fill="url(#trv-hub)"/><circle cx="${N(cx)}" cy="${N(g - r)}" r="${N(r * .16)}" fill="#59626c"/>`;
  const strut = (x: number, y0: number, y1: number, w: number) =>
    `<rect x="${N(x - w / 2)}" y="${N(y0)}" width="${N(w)}" height="${N(y1 - y0)}" fill="url(#trv-strut)"/><rect x="${N(x - w * .32)}" y="${N(y1 - (y1 - y0) * .42)}" width="${N(w * .64)}" height="${N((y1 - y0) * .42)}" fill="#e6ebf0"/>`;
  const mg = xr + .62 * cr, axle = g - rw;
  const sets = legs === 1 ? [mg] : range(legs).map(i => mg + (i - (legs - 1) / 2) * 1.5);
  const bogie = legs > 1 ? `<rect x="${N(sets[0] - .2)}" y="${N(axle - .14)}" width="${N(sets[sets.length - 1] - sets[0] + .4)}" height=".28" rx=".14" fill="#6d7782"/>` : '';
  const nx = L * (wide ? .095 : .13), nr = wide ? .55 : .37, nAx = g - nr;
  const gear = `<ellipse cx="${N(L * .5)}" cy="${N(g + .1)}" rx="${N(L * .5)}" ry=".75" fill="url(#trv-shade)"/>`
    + `<path d="M${N(mg)} ${N(top + (axle - top) * .35)}L${N(mg - 1.3)} ${N(top + .05)}" stroke="#7b8590" stroke-width=".14"/>`
    + strut(mg, top, axle, sw)
    + `<rect x="${N(mg + sw * .7)}" y="${N(top + .15)}" width="${N(wide ? .7 : .5)}" height="${N((axle - top) * .62)}" rx=".08" fill="#d5dbe1" stroke="#8a949f" stroke-width=".04"/>`
    + bogie + sets.map(c => tyre(c, rw)).join('')
    + `<path d="M${N(nx)} ${N(D - .1 + (nAx - D) * .4)}L${N(nx - 1)} ${N(D - .05)}" stroke="#7b8590" stroke-width=".12"/>`
    + strut(nx, D - .2, nAx, sw * .8) + tyre(nx, nr);

  const exits = wide ? [] : [xr + .22 * cr, xr + .36 * cr];
  return { fair: [xr - .15 * cr, xr + 1.25 * cr, .05 * D], stab, gear, front, ground: g, exits };
}

/** Ground line below the roof (m), for framing the drawing. */
export const groundOf = (type: string): number => {
  const S = (SHAPE as Record<string, [number, number, ...unknown[]]>)[type] || SHAPE['Airbus A320'];
  if (!S[3]) return S[1] + 1.3;
  return S[1] + (WINGS[familyOf(type)] || WINGS['a320']).gear;
};

/** Wing data for a type, with the per-variant root positions. */
export const wingOf = (type: string): Wing => ({
  ...(WINGS[familyOf(type)] || WINGS['a320']),
  ...(type.includes('A321') ? { x: .38 } : type.includes('787-8') ? { x: .36 } : {})
});
