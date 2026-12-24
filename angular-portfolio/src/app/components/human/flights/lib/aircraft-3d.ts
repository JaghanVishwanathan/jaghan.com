/* Rendered aircraft: a detailed 3D model of each type, painted in the airline's livery and lit like a studio
 * photograph, then rendered once to an image (cached per airline, type and registration).
 *
 * The models come from Flightradar24's fr24-3d-models (FlightGear models, GPLv2), converted to glTF 2.0 with
 * Draco compression: see assets/flights/models/README.md. All of them share one frame: y is up, the nose points
 * to -z and the tail to +z, x is the wingspan. We look at the left side (from -x), so the nose points left.
 *
 * Painting: the models come in white, with their windows, doors and panel lines in the texture. A shader patch
 * replaces the white with the livery, keeping the model's own detail (dark windows and seams) by multiplying.
 * The fuselage takes the side-view livery in projection: texel ((z - nose) / L, (roof - y) / D). The fin takes the
 * tail picture, fitted to the fin's leading and trailing edges. Engine cowlings take the engine colour, with the
 * airline's lettering projected on their side. Any manufacturer's demo paint baked into a model (strongly
 * coloured texels) is painted over. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { airframe } from './airframe';
import { LIV, type Livery, TAILS, paintOf } from './liveries';
import { SHARED_DEFS } from './aircraft-svg';

const W_OUT = 1800, H_OUT = 620;
const MODELS = '/assets/flights/models/', DRACO = '/assets/flights/draco/';

/** The model file drawn for each type flown. */
const MODEL_OF: Record<string, string> = {
  'Airbus A320': 'a320', 'Airbus A320neo': 'a320', 'Airbus A321': 'a321', 'Airbus A321neo': 'a321',
  'Boeing 737-800': 'b738', 'Boeing 737 MAX 8': 'b738', 'Boeing 777-300ER': 'b773',
  'Boeing 787-8': 'b788', 'Boeing 787-9': 'b789', 'Airbus A350-900': 'a359',
  'Airbus A330-300': 'a333', 'Airbus A340-300': 'a343', 'Bombardier Dash 8-400': 'q400',
};

/** Real liveries painted for these very models by the FlightGear community (GPLv2, from the FGMEMBERS repos):
 * the texture replaces the model's own house texture. Keyed by airline and model file. */
const REAL: Record<string, string> = {
  'IndiGo|a320': 'indigo-a320', 'IndiGo|a321': 'indigo-a320', 'Ryanair|b738': 'ryanair-b738',
  'Emirates|b773': 'emirates-b773', 'Etihad|b789': 'etihad-b789',
};
const LIVERIES = '/assets/flights/liveries/';

/** Models with a manufacturer's demo scheme baked in: their texture's mid-grey lettering is painted over too. */
const DEMO = new Set(['a359', 'a343', 'q400', 'b789', 'b788']);

/** Where the cabin windows start, as a fraction of the fuselage depth below the roof: titles sit above it. */
const WIN_TOP: Record<string, number> = { a320: .3, a321: .3, b738: .3, a333: .3, a343: .3, a359: .3, b773: .3, b788: .3, b789: .3, q400: .3 };

const cache = new Map<string, Promise<string>>();
let renderer: THREE.WebGLRenderer | null = null;
let envTex: THREE.Texture | null = null;
let loader: GLTFLoader | null = null;
const models = new Map<string, Promise<Model>>();

/** The rendered image for a flight, as a data URL; null when WebGL is not available or the model fails to load. */
export function renderAircraft(f: { ac: string; reg: string; al: string }): Promise<string | null> {
  const al = paintOf(f), key = `${al}|${f.ac}|${f.reg}`;
  if (!cache.has(key)) {
    const p = build(al, f.ac, f.reg);
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return cache.get(key)!.catch(() => null);
}

/** Whether this browser can draw the 3D aircraft. */
export function webglAvailable(): boolean {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

// ---------------------------------------------------------------- the model and its measurements

interface EngineBox { x: number; z0: number; z1: number; y0: number; y1: number }
interface Model {
  scene: THREE.Group;
  nose: number; L: number; roof: number; D: number; R: number;   // fuselage: nose z, length, roof y, depth, half-width
  finTop: number; minY: number;                                   // highest point (fin tip) and lowest
  fin: { a: number; b: number; finW: number; z0: number };        // tail picture u (image units) -> z = a + b u
  engines: EngineBox[];
}

/** Meshes left as modelled: glass, lights, chrome, rubber and anything dark. */
const SKIP = /glass|window|windshield|cockpitframe|chrome|light|lenz|beacon|strobe|flash|rubber|wire|emit|transparent|black|dark|wiper|pitot|tube|antenna|gear|wheel|tyre|tire|brake/i;
/** Engine cowling parts, by mesh or material name; the second pattern takes out the parts inside or behind them. */
const ENGINE = /nacelle|reverser|^intake(_\d+)?$|engnose|fancase|^engines?(_\d+)?$|^engine_0|^engine[lr]$|^no\dengl|^inlets/i;
const NOT_COWL = /int(erior)?(_|\d|$)|chrome|core|fan(?!case)|blade|cone|nozzle|exhaust|shroud|casing|spinner|plug|tail/i;

type Role = 'skip' | 'body' | 'engine';
function roleOf(mesh: THREE.Mesh): Role {
  const m = mesh.material as THREE.MeshStandardMaterial, n = mesh.name, mn = m.name || '';
  if (SKIP.test(n) || SKIP.test(mn)) return 'skip';
  if ((ENGINE.test(n) || /^engine_000$/i.test(mn)) && !NOT_COWL.test(n)) return 'engine';
  const c = m.color, lum = .2126 * c.r + .7152 * c.g + .0722 * c.b;
  return m.map || lum > .3 ? 'body' : 'skip';
}

function loadModel(file: string): Promise<Model> {
  if (!models.has(file)) {
    if (!loader) {
      loader = new GLTFLoader();
      const draco = new DRACOLoader(); draco.setDecoderPath(DRACO);
      loader.setDRACOLoader(draco);
    }
    const p = loader.loadAsync(MODELS + file + '.glb').then(g => measure(g.scene));
    p.catch(() => models.delete(file));
    models.set(file, p);
  }
  return models.get(file)!;
}

/** Finds the fuselage, fin and engines: rays cast at the surfaces (the models' long cylinders have few vertices). */
function measure(scene: THREE.Group): Model {
  // Rays are cast from outside, so every surface counts from both sides while measuring.
  const sides = new Map<THREE.Material, THREE.Side>();
  scene.traverse(o => {
    const m = (o as THREE.Mesh).isMesh && (o as THREE.Mesh).material as THREE.Material;
    if (m && !sides.has(m)) { sides.set(m, m.side); m.side = THREE.DoubleSide; }
  });
  const rc = new THREE.Raycaster();
  const cast = (o: THREE.Vector3, d: THREE.Vector3) => { rc.set(o, d); return rc.intersectObject(scene, true)[0]?.point; };
  const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  scene.updateMatrixWorld(true);
  let all = new THREE.Box3().setFromObject(scene);
  const zMin = all.min.z, zMax = all.max.z, finTop = all.max.y, minY = all.min.y;
  // The forward fuselage, ahead of the wing and engines, gives the roof, belly and width. Some models sit off
  // the centreline: they are moved onto it first.
  const z0 = zMin + .22 * (zMax - zMin), mx = (all.min.x + all.max.x) / 2;
  const roof = cast(V3(mx, finTop + 5, z0), V3(0, -1, 0))?.y ?? finTop * .4;
  const bot = cast(V3(mx, minY - 5, z0), V3(0, 1, 0))?.y ?? minY;
  const D = roof - bot, ym = (roof + bot) / 2;
  const xl = cast(V3(all.min.x - 5, ym, z0), V3(1, 0, 0))?.x ?? mx - D / 2;
  const xr = cast(V3(all.max.x + 5, ym, z0), V3(-1, 0, 0))?.x ?? mx + D / 2;
  const R = (xr - xl) / 2;
  scene.position.x -= (xl + xr) / 2;
  scene.updateMatrixWorld(true);
  all = new THREE.Box3().setFromObject(scene);
  const pts: number[] = [], v = new THREE.Vector3(), engMeshes: THREE.Box3[] = [];
  scene.traverse(o => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const p = mesh.geometry.getAttribute('position');
    const box = new THREE.Box3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld); pts.push(v.x, v.y, v.z); box.expandByPoint(v); }
    if (roleOf(mesh) === 'engine') engMeshes.push(box);
  });
  const n = pts.length / 3, X = (i: number) => pts[i * 3], Y = (i: number) => pts[i * 3 + 1], Z = (i: number) => pts[i * 3 + 2];
  // The tail cone ends at the furthest point near the centreline, between belly and roof.
  let tail = -Infinity;
  for (let i = 0; i < n; i++) if (Math.abs(X(i)) < .5 * R && Y(i) < roof - .05 * D && Y(i) > bot) tail = Math.max(tail, Z(i));
  const L = tail - zMin;
  // The fin: its leading and trailing edges near the root and the tip.
  const h = finTop - roof, finW = .14 * D;
  const edges = (y: number) => [
    cast(V3(.05, y, zMin + .3 * L), V3(0, 0, 1))?.z ?? Infinity,
    cast(V3(.05, y, zMax + 5), V3(0, 0, -1))?.z ?? Infinity,
  ];
  // The tail pictures: tip at v 24.6, root on the roof at v 186; leading edge from (42,165) to (157,33), trailing
  // edge from (178,188) to (213,29).
  const vOf = (y: number) => 186 - (y - roof) / h * (186 - 24.6);
  const uLE = (vv: number) => 42 + (165 - vv) * 115 / 132, uTE = (vv: number) => 178 + (188 - vv) * 35 / 159;
  const fit: [number, number][] = [];
  for (const y of [roof + .25 * h, roof + .88 * h]) {
    const [a, b] = edges(y);
    if (isFinite(a) && isFinite(b)) fit.push([uLE(vOf(y)), a], [uTE(vOf(y)), b]);
  }
  const mu = fit.reduce((s, p) => s + p[0], 0) / fit.length, mz = fit.reduce((s, p) => s + p[1], 0) / fit.length;
  const b = fit.reduce((s, p) => s + (p[0] - mu) * (p[1] - mz), 0) / (fit.reduce((s, p) => s + (p[0] - mu) ** 2, 0) || 1);
  const ok = fit.length >= 2 && b > 0;
  const finFit = { a: ok ? mz - b * mu : zMin + L * .945 - 178 * h / 162, b: ok ? b : h / 162, finW, z0: zMin + .55 * L };
  // Engines: cowling parts grouped by their spanwise position.
  const engines: EngineBox[] = [];
  // A part spanning both sides holds both engines: split it into two, one radius in from its ends.
  for (const bx of engMeshes.splice(0)) {
    if (bx.min.x < -R && bx.max.x > R) {
      const r = (bx.max.y - bx.min.y) / 2;
      for (const s of [-1, 1]) { const b = bx.clone(), cx = s * (Math.max(-bx.min.x, bx.max.x) - r); b.min.x = cx - r; b.max.x = cx + r; engMeshes.push(b); }
    } else engMeshes.push(bx);
  }
  for (const bx of engMeshes) {
    const cx = (bx.min.x + bx.max.x) / 2;
    const e = engines.find(q => Math.abs(q.x - cx) < 1.4);
    if (e) { e.z0 = Math.min(e.z0, bx.min.z); e.z1 = Math.max(e.z1, bx.max.z); e.y0 = Math.min(e.y0, bx.min.y); e.y1 = Math.max(e.y1, bx.max.y); }
    else engines.push({ x: cx, z0: bx.min.z, z1: bx.max.z, y0: bx.min.y, y1: bx.max.y });
  }
  for (const [m, sd] of sides) m.side = sd;
  return { scene, nose: zMin, L, roof, D, R, finTop, minY, fin: finFit, engines: engines.slice(0, 4) };
}

// ---------------------------------------------------------------- textures

const loadImage = (src: string) => new Promise<HTMLImageElement>((ok, no) => {
  const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = no; i.src = src;
});

function canvasTex(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** The side-view livery (paint, titles, registration) on a canvas, L x D metres, roof at the top. */
async function skinTexture(V: Livery, type: string, reg: string, L: number, D: number, winTop: number): Promise<THREE.CanvasTexture> {
  const W = 4096, H = 1024;
  const areas = V.areas.map(([c, d], i) => c.startsWith('url')
    ? `<clipPath id="a${i}"><path d="${d}" transform="scale(${L} ${D})"/></clipPath><rect x="0" y="-1" width="${L + 1}" height="${D + 2}" fill="${c}" clip-path="url(#a${i})"/>`
    : `<path d="${d}" transform="scale(${L} ${D})" fill="${c}"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${L} ${D}" preserveAspectRatio="none">${SHARED_DEFS}`
    + `<rect x="-1" y="-1" width="${L + 2}" height="${D + 2}" fill="${V.body}"/>${areas}</svg>`;
  const img = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d')!;
  x.drawImage(img, 0, 0, W, H);
  // Titles and registration with the page's fonts (an SVG drawn as an image cannot use web fonts).
  await document.fonts?.ready;
  const K = 100, sx = W / L / K, sy = H / D / K;
  const text = (t: string, xm: number, ym: number, sizeM: number, font: string, weight: number | string, fill: string, italic = false, ls = 0, align: CanvasTextAlign = 'left') => {
    x.save(); x.setTransform(sx, 0, 0, sy, 0, 0);
    x.font = `${italic ? 'italic ' : ''}${weight} ${sizeM * K}px ${font}`;
    x.fillStyle = fill; x.textAlign = align; x.textBaseline = 'alphabetic';
    if (ls) (x as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${ls * sizeM * K}px`;
    x.fillText(t, xm * K, ym * K); x.restore();
  };
  // Titles start behind the first door, which sits just behind the cockpit.
  const clear = airframe(type, L, D).clear, door = Math.max(L > 50 ? .115 * L : .125 * L, clear + .75);
  const shift = V.titles?.length ? Math.max(0, door + 1.1 - L * V.titles[0].x) : 0;
  // The liveries were laid out for windows starting .36 of the depth below the roof: scale the lettering to this
  // model's window line, keeping it above the windows.
  const k = Math.min(1, (winTop - .02) / .34);
  for (const t of V.titles || []) text(t.t, L * t.x + shift, D * (t.y ?? .3) * k, D * (t.size || .2) * k, t.font, t.weight || 600, t.fill, t.italic, t.ls || 0);
  if (reg) text(reg, L * (V.rx || .782), D * .25 * k, D * .15 * k, 'Inter, Arial, sans-serif', 600, V.reg || '#1a2430', false, 0, 'right');
  return canvasTex(c);
}

/** The tail picture on the fin's base colour. */
async function finTexture(V: Livery): Promise<THREE.CanvasTexture> {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const x = c.getContext('2d')!;
  x.fillStyle = V.fin; x.fillRect(0, 0, 1024, 1024);
  try { x.drawImage(await loadImage(`${TAILS}tail-${V.art}.webp`), 0, 0, 1024, 1024); } catch { /* base colour only */ }
  return canvasTex(c);
}

/** The airline's lettering for the side of an engine, on a transparent canvas covering the cowling's side view. */
function engineTexture(V: Livery, e: EngineBox | undefined): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  if (V.engText && e) {
    const x = c.getContext('2d')!, lz = e.z1 - e.z0, hy = e.y1 - e.y0;
    // Letters about a quarter of the cowling's height, at most half its length, a little ahead of the middle.
    const px = c.width / lz, py = c.height / hy;
    x.save(); x.scale(px, py);
    x.font = `700 ${hy * .24 * 100}px ${V.engText.font}`;
    const w = x.measureText(V.engText.t).width / 100, k = Math.min(1, lz * .5 / w);
    x.translate(lz * .42, hy * .5); x.scale(k / 100, 1 / 100);
    x.fillStyle = V.engText.fill; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(V.engText.t, 0, 0); x.restore();
  }
  return canvasTex(c);
}

const linear = (hex: string) => new THREE.Color(hex.startsWith('#') ? hex : '#9aa3af');

// ---------------------------------------------------------------- the paint shader

const PAINT_GLSL = /* glsl */ `
{
  vec3 b = diffuseColor.rgb;
  float mx = max(b.r, max(b.g, b.b)), mn = min(b.r, min(b.g, b.b));
  float sat = mx > 1e-4 ? (mx - mn) / mx : 0.;
  // The model's own detail: windows, seams and shading darker than its white; coloured demo paint counts as white.
  // On models with a demo scheme only the darkest detail (windows, gaps) is kept.
  float lv = dot(b, vec3(.2126, .7152, .0722));
  float det = mix(uStrict > .5 ? smoothstep(.02, .12, lv) : clamp(lv / uWhite, 0., 1.), 1., smoothstep(.12, .3, sat));
  vec3 c = b;
#ifdef LIV_ENGINE
  c = uEng * det;
  int k = 0; float best = 1e9;
  for (int i = 0; i < 4; i++) { float d = abs(vW.x - uEngX[i]); if (i < uEngN && d < best) { best = d; k = i; } }
  vec4 e = uEngBox[k];
  vec2 t = vec2((vW.z - e.x) / (e.y - e.x), (e.w - vW.y) / (e.w - e.z));
  if (vNw.x < -.25 && t.x > 0. && t.x < 1. && t.y > 0. && t.y < 1.) { vec4 s = texture2D(uEngTex, t); c = mix(c, s.rgb * det, s.a); }
#else
  float ax = abs(vW.x);
  if (ax < uFin.z && abs(vNw.x) > .72 && vW.z > uFin.w && vW.y > uRoof - .3 * uD) {
    vec2 t = vec2((vW.z - uFin.x) / uFin.y, 186. - (vW.y - uRoof) / (uFinTop - uRoof) * 161.4) / 226.;
    c = texture2D(uFinTex, clamp(t, 0., 1.)).rgb * det;
  } else if (ax < uR * 1.06 && vW.z < uNose + uL + .5) {
    c = texture2D(uSkin, clamp(vec2((vW.z - uNose) / uL, (uRoof - vW.y) / uD), 0., 1.)).rgb * det;
  } else if (sat > .18) {
    c = vec3(.82) * det;
  }
#endif
  diffuseColor.rgb = c;
}
`;

interface Paint {
  skin: THREE.Texture; fin: THREE.Texture; eng: THREE.Texture; engColor: THREE.Color; strict: boolean;
}

const GLASS = /glass|window|windshield|emit/i;
let glassMat: THREE.MeshPhysicalMaterial | null = null;
/** Cabin and cockpit windows: dark, glossy glass, as they look from outside in daylight. */
const glass = () => glassMat ||= new THREE.MeshPhysicalMaterial({ color: '#0b1118', metalness: .1, roughness: .08, clearcoat: 1, clearcoatRoughness: .05 });

function paintMaterial(src: THREE.MeshStandardMaterial, role: 'body' | 'engine', M: Model, P: Paint): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial();
  m.name = src.name; m.color.copy(src.color); m.map = src.map; m.normalMap = src.normalMap; m.side = src.side;
  m.transparent = src.transparent; m.opacity = src.opacity; m.alphaTest = src.alphaTest; m.depthWrite = src.depthWrite;
  // Gloss paint: smooth, not metallic, with a clear coat.
  m.metalness = 0; m.roughness = .38; m.clearcoat = .55; m.clearcoatRoughness = .16;
  const eb = M.engines.map(e => new THREE.Vector4(e.z0, e.z1, e.y0, e.y1));
  while (eb.length < 4) eb.push(new THREE.Vector4(0, 1, 0, 1));
  const ex = M.engines.map(e => e.x); while (ex.length < 4) ex.push(1e6);
  const uniforms = {
    uStrict: { value: P.strict ? 1 : 0 }, uWhite: { value: src.map ? .78 : .5 }, uSkin: { value: P.skin }, uFinTex: { value: P.fin }, uEngTex: { value: P.eng },
    uNose: { value: M.nose }, uL: { value: M.L }, uRoof: { value: M.roof }, uD: { value: M.D }, uR: { value: M.R },
    uFinTop: { value: M.finTop }, uFin: { value: new THREE.Vector4(M.fin.a, M.fin.b, M.fin.finW, M.fin.z0) },
    uEng: { value: P.engColor }, uEngBox: { value: eb }, uEngX: { value: ex }, uEngN: { value: M.engines.length },
  };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    if (role === 'engine') sh.defines = { ...(sh.defines || {}), LIV_ENGINE: '' };
    sh.vertexShader = 'varying vec3 vW;\nvarying vec3 vNw;\n' + sh.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;\nvNw = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = `varying vec3 vW;\nvarying vec3 vNw;\nuniform float uStrict, uWhite, uNose, uL, uRoof, uD, uR, uFinTop;\nuniform vec4 uFin;\n`
      + `uniform sampler2D uSkin, uFinTex, uEngTex;\nuniform vec3 uEng;\nuniform vec4 uEngBox[4];\nuniform float uEngX[4];\nuniform int uEngN;\n`
      + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + PAINT_GLSL);
  };
  m.customProgramCacheKey = () => 'liv-' + role;
  return m;
}

// ---------------------------------------------------------------- render

async function build(al: string, type: string, reg: string): Promise<string> {
  const M = await loadModel(MODEL_OF[type] || 'a320');
  const V: Livery = LIV[al] || { art: 'indigo', body: '#eef1f4', areas: [], eng: '#9aa3af', tip: '#9aa3af', fin: '#66717f' };

  if (!renderer) {
    const canvas = document.createElement('canvas');
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1); renderer.setSize(W_OUT, H_OUT, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = .95;
    const pm = new THREE.PMREMGenerator(renderer);
    envTex = pm.fromScene(new RoomEnvironment(), .04).texture;
    pm.dispose();
  }

  const file = MODEL_OF[type] || 'a320', real = REAL[`${al}|${file}`];
  const disposables: { dispose(): void }[] = [];
  let P: Paint | null = null, realTex: THREE.Texture | null = null;
  if (real) {
    realTex = await new THREE.TextureLoader().loadAsync(LIVERIES + real + '.webp');
    realTex.colorSpace = THREE.SRGBColorSpace; realTex.flipY = false; realTex.anisotropy = 8;
    realTex.wrapS = realTex.wrapT = THREE.RepeatWrapping;
    disposables.push(realTex);
  } else {
    const [skin, fin] = await Promise.all([skinTexture(V, type, reg, M.L, M.D, WIN_TOP[file] ?? .3), finTexture(V)]);
    const eng = engineTexture(V, M.engines.find(e => e.x < 0) || M.engines[0]);
    P = { skin, fin, eng, engColor: linear(V.eng), strict: DEMO.has(file) };
    disposables.push(skin, fin, eng);
  }

  const scene = new THREE.Scene();
  scene.environment = envTex; scene.environmentIntensity = .85;
  const L = M.L, cz = M.nose + L * .5, cy = (M.finTop + M.minY) / 2;
  const sun = new THREE.DirectionalLight('#fff4e6', 2.3);
  sun.position.set(-L * .8, L, cz - L * .3); sun.target.position.set(0, cy, cz);
  scene.add(sun, sun.target, new THREE.HemisphereLight('#dfe9f5', '#3a3f46', .6));

  // The model, with its materials swapped for painted ones (the loaded model itself is left untouched).
  const plane = M.scene.clone(true);
  const made = new Map<string, THREE.Material>();
  // The house texture, which a real livery replaces: the one covering the most vertices (the fuselage's).
  let house: unknown = null;
  if (realTex) {
    const count = new Map<unknown, number>();
    plane.traverse(o => {
      const mesh = o as THREE.Mesh, img = mesh.isMesh && (mesh.material as THREE.MeshStandardMaterial).map?.image;
      if (img) count.set(img, (count.get(img) || 0) + mesh.geometry.getAttribute('position').count);
    });
    house = [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
  }
  plane.traverse(o => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const src = mesh.material as THREE.MeshStandardMaterial;
    if (GLASS.test(mesh.name) || GLASS.test(src.name || '')) { mesh.material = glass(); return; }
    if (realTex) {
      if (src.map?.image !== house) return;
      if (!made.has(src.uuid)) {
        const m = src.clone(); m.map = realTex; m.color.set('#fff'); m.roughness = .4; m.metalness = 0;
        made.set(src.uuid, m); disposables.push(m);
      }
      mesh.material = made.get(src.uuid)!;
      return;
    }
    const role = roleOf(mesh);
    if (role === 'skip') return;
    const key = src.uuid + role;
    if (!made.has(key)) { const m = paintMaterial(src, role, M, P!); made.set(key, m); disposables.push(m); }
    mesh.material = made.get(key)!;
  });
  scene.add(plane);

  // Camera: a long lens from a little ahead, level with the aircraft.
  const fov = 12, half = Math.atan(Math.tan(fov / 2 * Math.PI / 180) * W_OUT / H_OUT);
  const dist = Math.max(L * .56 / Math.tan(half), (M.finTop - M.minY) * .62 / Math.tan(fov / 2 * Math.PI / 180));
  const yaw = 8 * Math.PI / 180, pitch = -1 * Math.PI / 180;
  const cam = new THREE.PerspectiveCamera(fov, W_OUT / H_OUT, 1, dist * 4);
  cam.position.set(-dist * Math.cos(pitch) * Math.cos(yaw), cy + dist * Math.sin(pitch), cz - dist * Math.cos(pitch) * Math.sin(yaw));
  cam.lookAt(0, cy, cz);

  renderer.render(scene, cam);
  const url = renderer.domElement.toDataURL('image/png');
  for (const d of disposables) d.dispose();
  return url;
}
