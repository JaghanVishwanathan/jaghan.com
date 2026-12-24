// Very quiet plastic clicks for moving LEGO bricks. Used by lego-scene.ts (building the rocket) and lego-wall.ts
// (the photos). LEVEL is the overall volume; GAP the shortest time between clicks, in ms.

const LEVEL = 0.05;
const GAP = 48;

/** From public/jg/js/audio.js. */
declare const JG_AUDIO: { play(fn: (c: AudioContext) => void, late?: number): void };

let clicks: AudioBuffer[] = [];
let madeFor: AudioContext | null = null;
let last = 0;

/** A few different clicks: a dull knock of plastic with a touch of noise on top, over in 40 ms. */
function make(c: AudioContext): void {
  madeFor = c;
  clicks = [1150, 1320, 1480, 1690, 1900].map(f => {
    const n = Math.floor(c.sampleRate * 0.04), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    let soft = 0;
    for (let i = 0; i < n; i++) {
      const t = i / c.sampleRate, start = Math.min(1, t / 0.0006), end = Math.min(1, (n - i) / (n * 0.2));
      soft += (Math.random() * 2 - 1 - soft) * 0.45;
      d[i] = start * end * (0.6 * Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 210) + 0.25 * Math.sin(2 * Math.PI * f * 0.43 * t) * Math.exp(-t * 130) + 0.5 * soft * Math.exp(-t * 420));
    }
    return b;
  });
}

function sound(c: AudioContext, level: number, pan: number, rate: number, delay = 0): void {
  if (madeFor !== c) make(c);
  const s = c.createBufferSource(), g = c.createGain();
  s.buffer = clicks[Math.floor(Math.random() * clicks.length)];
  s.playbackRate.value = rate;
  g.gain.value = LEVEL * level;
  s.connect(g);
  if (c.createStereoPanner) {
    const p = c.createStereoPanner();
    p.pan.value = Math.max(-0.7, Math.min(0.7, pan));
    g.connect(p).connect(c.destination);
  } else {
    g.connect(c.destination);
  }
  s.start(c.currentTime + delay);
}

export const CLICKS = {
  /** One brick. level 0 to 1, pan -1 (left) to 1 (right). Dropped if it comes too soon after the last one. */
  tick(level: number, pan = 0): void {
    const now = performance.now();
    if (now - last < GAP) return;
    last = now;
    JG_AUDIO.play(c => sound(c, level * (0.7 + Math.random() * 0.3), pan, 0.9 + Math.random() * 0.25));
  },
  /** The last bricks of a photo closing: two lower clicks. */
  settle(): void {
    last = performance.now();
    JG_AUDIO.play(c => { sound(c, 0.9, -0.15, 0.72); sound(c, 0.7, 0.15, 0.64, 0.07); });
  }
};
