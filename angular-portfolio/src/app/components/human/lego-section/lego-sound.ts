// The launch, heard from a distance: a deep rumble and torn air that build for about three seconds, crackle in the
// loudest part, and an echo off the ground. Used by lego-scene.ts.

/** From public/jg/js/audio.js. */
declare const JG_AUDIO: { play(fn: (c: AudioContext) => void, late?: number): void };

const RATE = 22050;
/** Seconds of build-up before the engines light. The times in roar() count from the start of this. */
const LEAD = 1.3;
const LENGTH = 7.6;

/**
 * Makes the sound, left and right. It must not use anything outside itself: it also runs in a worker.
 * With LEAD at 1.3 s: engines light 1.3, lift-off 1.7, boosters let go 2.38, rocket gone 2.9 (see L in lego-scene.ts).
 */
export function roar(sr: number, length: number): Float32Array[] {
  const n = Math.floor(sr * length), P = 2 * Math.PI / sr;
  const line = (t: number, K: number[][]) => {
    let i = 1;
    while (i < K.length - 1 && t > K[i][0]) i++;
    const [a, x] = K[i - 1], [b, y] = K[i];
    return x + (y - x) * Math.min(1, Math.max(0, (t - a) / (b - a)));
  };
  // Loudness in dB, so an even slope is heard as an even rise.
  const LOUD = [[0, -60], [0.25, -36], [1.3, -23], [2.4, -8], [3, 0], [3.4, 0], [4.6, -9], [6, -22], [7.3, -48], [7.6, -70]];
  const LOW = [[0, 55], [2.9, 130], [3.6, 130], [7.6, 45]], BODY = [[0, 420], [1.3, 700], [3, 1750], [3.6, 1700], [5, 800], [7.6, 300]];
  const CRACKLE = [[0, 0], [1.3, 0.05], [2, 0.3], [2.9, 1], [3.6, 0.9], [4.6, 0.15], [5.4, 0], [7.6, 0]];

  const pops = new Float32Array(n); // short, dull tears rather than clicks
  for (let i = 0, e = 0, d = 0, q = 0; i < n; i++) {
    const c = line(i / sr, CRACKLE);
    if (Math.random() < 75 * c / sr) { e = 0.25 + 0.75 * Math.random() ** 3; d = Math.exp(-1 / (sr * (0.004 + Math.random() * 0.012))); }
    e *= d; q += (e * (Math.random() * 2 - 1) - q) * 0.17; pops[i] = q;
  }

  const out = [0, 1].map(ch => {
    const o = new Float32Array(n), dl = new Float32Array(Math.floor(sr * 0.6)), step = Math.floor(sr / 9);
    let b = 0, l1 = 0, l2 = 0, p0 = 0, p1 = 0, p2 = 0, m1 = 0, m2 = 0, m3 = 0, h = 0, w = 0, tw = 0, g = 0, tg = 0, power = 0.02;
    for (let i = 0; i < n; i++) {
      const t = i / sr, x = Math.random() * 2 - 1;
      if (i % step === 0) { tw = Math.random(); tg = Math.random(); }
      w += (tw - w) * 21 / sr; g += (tg - g) * 9 / sr; // slow unevenness, as the wind carries it
      b = (b + 0.02 * x) / 1.0025;
      let a = P * line(t, LOW); l1 += (b - l1) * a; l2 += (l1 - l2) * a;
      p0 = 0.99765 * p0 + x * 0.099046; p1 = 0.963 * p1 + x * 0.2965164; p2 = 0.57 * p2 + x * 1.0526913;
      const pink = (p0 + p1 + p2 + x * 0.1848) * 0.16;
      a = Math.min(0.9, P * line(t, BODY)); m1 += (pink - m1) * a; m2 += (m1 - m2) * a; m3 += (m2 - m3) * Math.min(0.9, a * 1.7);
      h += (m3 - h) * P * 260; // what is above h is the part a phone speaker can play
      let v = l2 * 0.5 * (0.65 + 0.6 * w) + (m3 * 2.4 + (m3 - h) * 6) * (0.6 + 0.7 * g) + pops[Math.max(0, i - ch * 19)] * 1.7 * (0.7 + 0.5 * w);
      const k = i % dl.length;
      const echo = dl[(i + dl.length - Math.floor(sr * (0.19 + ch * 0.043))) % dl.length] * 0.27 + dl[(i + 1) % dl.length] * 0.2;
      dl[k] = v * 0.8 + echo * 0.75; v += echo * 0.7;
      // Even out the level first, limit, and only then apply LOUD: a limiter after it would flatten the build-up.
      power += (v * v - power) / (sr * 0.35);
      o[i] = Math.tanh(v / Math.sqrt(power + 1e-6) * 0.6) * 10 ** (line(t, LOUD) / 20);
    }
    return o;
  });
  for (const at of [2.38, 2.43]) { // the boosters let go
    for (let i = 0; i < sr * 0.35; i++) {
      const t = i / sr, j = Math.floor(at * sr) + i;
      const v = Math.sin(2 * Math.PI * (48 * t + 22 * (1 - Math.exp(-t * 18)) / 18)) * Math.exp(-t * 13) * Math.min(1, t * 300) * 0.3;
      out[0][j] += v; out[1][j] += v;
    }
  }
  let peak = 0;
  for (const o of out) for (const v of o) peak = Math.max(peak, Math.abs(v));
  for (const o of out) for (let i = 0; i < n; i++) o[i] *= 0.34 / peak;
  return out;
}

let data: Float32Array[] | null = null;
let making = false;
/** When the launch now on screen began, or 0. */
let began = 0;
let playing: { s: AudioBufferSourceNode; g: GainNode; c: AudioContext } | null = null;

const ready = (d: Float32Array[]) => { data = d; if (began && !playing) start(); };

/** Plays from the point the launch has reached, so sound that arrives late still matches the picture. */
function start(): void {
  const launch = began;
  JG_AUDIO.play(c => {
    const at = (performance.now() - began) / 1000;
    if (!data || playing || !began || began !== launch || at > LENGTH - 0.5) return;
    const buf = c.createBuffer(2, data[0].length, RATE), s = c.createBufferSource(), g = c.createGain();
    data.forEach((x, i) => buf.getChannelData(i).set(x));
    s.buffer = buf; s.connect(g); g.connect(c.destination);
    g.gain.setValueAtTime(at > 0.1 ? 0 : 1, c.currentTime);
    if (at > 0.1) g.gain.linearRampToValueAtTime(1, c.currentTime + 0.4);
    const mine = playing = { s, g, c };
    s.onended = () => { if (playing === mine) playing = null; };
    s.start(0, at > 0.1 ? at : 0);
  }, LENGTH);
}

export const ROAR = {
  /** How long before the engines light to call go(), in ms. */
  lead: LEAD * 1000,
  /** Makes the sound ahead of time, off the main thread so nothing stutters. */
  prepare(): void {
    if (data || making) return;
    making = true;
    const here = () => { if (!data) ready(roar(RATE, LENGTH)); };
    try {
      // roar goes in as an expression, not by name: the production build renames functions.
      const url = URL.createObjectURL(new Blob([`postMessage((${roar})(${RATE},${LENGTH}))`]));
      const w = new Worker(url);
      w.onmessage = m => { ready(m.data); w.terminate(); URL.revokeObjectURL(url); };
      w.onerror = here;
    } catch { here(); }
  },
  go(): void {
    ROAR.stop();
    began = performance.now();
    start();
  },
  stop(): void {
    began = 0;
    if (!playing) return;
    const { s, g, c } = playing, t = c.currentTime;
    playing = null;
    g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + 0.5);
    s.stop(t + 0.55);
  }
};
