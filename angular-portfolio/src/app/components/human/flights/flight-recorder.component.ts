import {
  Component, ElementRef, EventEmitter, Injector, Input, NgZone, OnDestroy, Output, ViewChild, ViewEncapsulation,
  afterNextRender, inject, signal
} from '@angular/core';
import { geoCircle, geoDistance, geoGraticule, geoInterpolate, geoOrthographic, geoPath, type GeoPermissibleObjects } from 'd3-geo';
import { interpolateRgb } from 'd3-interpolate';
import type { FlightData, Flight, LonLat } from './flight-data.service';
import { day, fmt } from './lib/format';
import { alt, sky, skyAt, sunAt } from './lib/sun';

interface Card { date: string; a: string; b: string; cities: string; flight: string; ac: string; reg: string; dep: boolean; note: string; }

const PLANE = 'M13 0Q12-2 8-2L3-2-3-11-6-11-3-2-8-2-11-5-13-5-11 0-13 5-11 5-8 2-3 2-6 11-3 11 3 2 8 2Q12 2 13 0Z';

/**
 * Globe, one long timeline, a running kilometre count and a cabin window.
 * Ported from the mockup: every per-frame update writes to the DOM directly and runs outside Angular's zone;
 * the zone is entered only when the selected flight changes.
 */
@Component({
  selector: 'app-flight-recorder',
  standalone: true,
  templateUrl: './flight-recorder.component.html',
  encapsulation: ViewEncapsulation.None
})
export class FlightRecorderComponent implements OnDestroy {
  @Input({ required: true }) data!: FlightData;
  /** Index of the flight now shown on the globe. */
  @Output() current = new EventEmitter<number>();

  @ViewChild('globe') private globeRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('km') private kmRef!: ElementRef<HTMLElement>;
  @ViewChild('eq') private eqRef!: ElementRef<HTMLElement>;
  @ViewChild('skyGrad') private skyRef!: ElementRef<SVGLinearGradientElement>;
  @ViewChild('stars') private starsRef!: ElementRef<SVGGElement>;
  @ViewChild('sun') private sunRef!: ElementRef<SVGCircleElement>;
  @ViewChild('land') private landRef!: ElementRef<SVGPathElement>;
  @ViewChild('wing') private wingRef!: ElementRef<SVGGElement>;
  @ViewChild('dark') private darkRef!: ElementRef<SVGRectElement>;
  @ViewChild('prev') private prevRef!: ElementRef<HTMLButtonElement>;
  @ViewChild('play') private playRef!: ElementRef<HTMLButtonElement>;
  @ViewChild('pp') private ppRef!: ElementRef<SVGPathElement>;
  @ViewChild('next') private nextRef!: ElementRef<HTMLButtonElement>;
  @ViewChild('segs') private segsRef!: ElementRef<HTMLElement>;
  @ViewChild('scrub') private scrubRef!: ElementRef<HTMLInputElement>;
  @ViewChild('years') private yearsRef!: ElementRef<HTMLElement>;

  card = signal<Card | null>(null);
  outside = signal('');

  private zone = inject(NgZone);
  private host: ElementRef<HTMLElement> = inject(ElementRef);
  private stop: (() => void)[] = [];
  private dead = false;
  private runImpl: (a: number, b: number) => void = () => {};

  get maxKm(): number { return Math.round(this.data.sum); }

  constructor() {
    const injector = inject(Injector);
    afterNextRender(() => this.zone.runOutsideAngular(() => this.start()), { injector });
  }

  /** Play flights a..b, scrolling the globe into view. */
  run(a: number, b: number): void { this.runImpl(a, b); }

  ngOnDestroy(): void {
    this.dead = true;
    this.stop.forEach(s => s());
  }

  private start(): void {
    if (this.dead) return;
    const { F, A, P, land, sum } = this.data;
    const zone = this.zone, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const cv = this.globeRef.nativeElement, cx = cv.getContext('2d')!;
    const proj = geoOrthographic().clipAngle(90).precision(0.4), path = geoPath(proj, cx), grat = geoGraticule().step([15, 15])();
    const plane = new Path2D(PLANE);
    const km = this.kmRef.nativeElement, eq = this.eqRef.nativeElement, sc = this.scrubRef.nativeElement;
    const yearsEl = this.yearsRef.nativeElement, stops = this.skyRef.nativeElement.children;
    const starsEl = this.starsRef.nativeElement, sunEl = this.sunRef.nativeElement, landEl = this.landRef.nativeElement;
    const wingEl = this.wingRef.nativeElement, darkEl = this.darkRef.nativeElement;
    const playBtn = this.playRef.nativeElement, pp = this.ppRef.nativeElement;

    let W = 0, H = 0, cur = F.length - 1, fr = 1, wide = true, cam: LonLat = [62, 22], zoom = 1, off: LonLat = [0, 0];
    let playing = false, until = F.length - 1, last = 0, raf = 0, f0 = 0, shown = -1;
    const wantZoom = () => wide ? 1 : Math.max(1, Math.min(7.5, 0.62 / Math.max(0.02, Math.sin(F[cur].rad / 2))));

    /* ---------- globe ---------- */
    const draw = () => {
      const f = F[cur], pt = f.go(fr), R = Math.min(W, H) * 0.47 * zoom, sun = sunAt(f.t0 + f.min * 6e4 * fr);
      const c: LonLat = [cam[0] + off[0], Math.max(-80, Math.min(80, cam[1] + off[1]))];
      proj.translate([W / 2, H / 2]).scale(R).rotate([-c[0], -c[1]]).clipExtent([[-5, -5], [W + 5, H + 5]]);
      cx.clearRect(0, 0, W, H);
      const shape = (o: GeoPermissibleObjects, fill: string | null, stroke?: string, w = 1) => {
        cx.beginPath(); path(o);
        if (fill) { cx.fillStyle = fill; cx.fill(); }
        if (stroke) { cx.strokeStyle = stroke; cx.lineWidth = w; cx.stroke(); }
      };
      shape({ type: 'Sphere' }, '#10202e'); shape(grat, null, '#ffffff0b'); shape(land, '#3d5166', '#5b7590', 0.7);
      const anti: LonLat = [sun[0] + 180, -sun[1]];
      for (let r = 91; r > 73; r -= 1.5) shape(geoCircle().center(anti).radius(r)(), '#04070c22');
      shape({ type: 'Sphere' }, null, '#38bdf840');
      cx.lineCap = 'round';
      const ln = (a: LonLat, b: LonLat): GeoPermissibleObjects => ({ type: 'LineString', coordinates: [a, b] });
      for (let i = 0; i < cur; i++) shape(ln(F[i].p, F[i].q), null, '#38bdf88c', 1.4);
      cx.setLineDash([2, 6]); shape(ln(f.p, f.q), null, '#ffffff80', 1.3); cx.setLineDash([]);
      if (fr > 0.002) shape(ln(f.p, pt), null, '#f97316', 2.6);
      const been = new Set<string>(); F.slice(0, cur + 1).forEach(x => been.add(x.a).add(x.b));
      const front = (p: LonLat) => geoDistance(p, c) < 1.5;
      for (const k of been) {
        const p = P(k); if (!front(p)) continue;
        const s = proj(p)!; cx.beginPath(); cx.arc(s[0], s[1], k === f.a || k === f.b ? 4 : 2.4, 0, 7);
        cx.fillStyle = k === f.a || k === f.b ? '#fff' : '#bae6fd'; cx.fill();
      }
      cx.font = '600 14px Inter,sans-serif'; cx.lineWidth = 4; cx.strokeStyle = '#0b0d10'; cx.fillStyle = '#fff'; cx.lineJoin = 'round';
      for (const [k, o] of [[f.a, f.b], [f.b, f.a]]) {
        const p = P(k); if (!front(p)) continue;
        const s = proj(p)!, t = proj(P(o)), left = !!t && t[0] > s[0];
        cx.textAlign = left ? 'right' : 'left';
        const x = s[0] + (left ? -10 : 10), y = s[1] + (t && t[1] > s[1] ? -6 : 14);
        cx.strokeText(A[k].city, x, y); cx.fillText(A[k].city, x, y);
      }
      if (front(pt)) {
        const a = proj(pt)!, b = proj(fr < 0.98 ? f.go(fr + 0.02) : pt)!, z = fr < 0.98 ? b : a, y = fr < 0.98 ? a : proj(f.go(0.97))!;
        cx.save(); cx.translate(a[0], a[1]); cx.rotate(Math.atan2(z[1] - y[1], z[0] - y[0]));
        cx.fillStyle = '#fff'; cx.strokeStyle = '#0b0d10'; cx.lineWidth = 2; cx.stroke(plane); cx.fill(plane); cx.restore();
      }
    };

    const tick = (now: number) => {
      raf = 0; if (this.dead) return;
      const dt = Math.min(60, now - last || 16); last = now;
      if (playing) {
        if (calm) { f0 += dt; if (f0 > 1400) { f0 = 0; step(); } }
        else { fr += dt / (900 + F[cur].km * 0.42); if (fr >= 1) { fr = 1; step(); } }
        ui();
      }
      const f = F[cur], mid: LonLat = wide ? [62, 22] : f.rad > 0.35 ? f.go(fr * 0.7 + 0.15) : f.go(0.5);
      const z = wantZoom(), k = calm ? 1 : 1 - Math.exp(-dt / (playing ? 260 : 170));
      const d = geoDistance(cam, mid); cam = d > 1e-5 ? geoInterpolate(cam, mid)(k) as LonLat : mid;
      zoom *= Math.pow(z / zoom, k); draw();
      if (playing || d > 0.0006 || Math.abs(z / zoom - 1) > 0.002) wake();
    };
    const step = () => { if (cur < until) { cur++; fr = calm ? 1 : 0; } else setPlay(false); };
    const wake = () => { if (!raf && !this.dead) raf = requestAnimationFrame(tick); };
    this.stop.push(() => { if (raf) cancelAnimationFrame(raf); raf = 0; });

    const ro = new ResizeObserver(() => {
      const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
      W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0); draw(); years();
    });
    ro.observe(cv);
    this.stop.push(() => ro.disconnect());

    // Drag turns the globe; touch-action: pan-y keeps vertical swipes scrolling the page.
    let grab: number[] | null = null;
    cv.addEventListener('pointerdown', e => { grab = [e.clientX, e.clientY, ...off]; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => {
      if (!grab) return;
      const s = 57 / (Math.min(W, H) * 0.47 * zoom);
      off = [grab[2] - (e.clientX - grab[0]) * s, grab[3] + (e.clientY - grab[1]) * s]; wake();
    });
    const release = () => { grab = null; };
    cv.addEventListener('pointerup', release); cv.addEventListener('pointercancel', release);

    /* ---------- cabin window ---------- */
    starsEl.innerHTML = Array.from({ length: 34 }, (_, i) => `<circle cx="${(i * 47) % 150}" cy="${(i * 31) % 132}" r="${i % 4 ? 0.6 : 1.1}"/>`).join('');
    const windowView = (f: Flight) => {
      const a = alt(f.go(fr), f.t0 + f.min * 6e4 * fr);
      skyAt(a).forEach((c, i) => stops[i].setAttribute('stop-color', c));
      starsEl.style.opacity = String(Math.max(0, Math.min(1, (-a - 6) / 10)));
      sunEl.setAttribute('cx', '98'); sunEl.setAttribute('cy', String(138 - a * 2));
      sunEl.setAttribute('fill', a > 12 ? '#fffbe6' : '#ffd08a'); sunEl.style.display = a > -4 && a < 50 ? '' : 'none';
      landEl.setAttribute('fill', interpolateRgb('#05080f', '#dfe9f1')(Math.max(0, Math.min(1, (a + 8) / 22))));
      darkEl.setAttribute('opacity', String(Math.max(0, Math.min(0.62, -a / 18))));
      // side "R": the window was on the right, so the wing is drawn on the other side. Nothing about seats is shown.
      wingEl.setAttribute('transform', f.side !== 'R' ? '' : 'translate(150 0) scale(-1 1)');
      return sky(a);
    };

    /* ---------- controls ---------- */
    const segs = Array.from(this.segsRef.nativeElement.children) as HTMLElement[], segV = segs.map(() => -1);
    const ui = () => {
      const f = F[cur], k = f.at + f.km * fr;
      km.textContent = fmt(k);
      eq.textContent = k > 40075 ? `km flown, ${(k / 40075).toFixed(1)} times around the Earth` : `km flown, ${Math.round(k / 400.75)}% of the way around the Earth`;
      sc.value = String(k);
      segs.forEach((s, i) => { const v = i < cur ? 1 : i > cur ? 0 : fr; if (segV[i] !== v) { segV[i] = v; s.style.setProperty('--f', String(v)); } });
      const view = windowView(f);
      if (shown !== cur) {
        shown = cur;
        segs.forEach((s, i) => s.className = i === cur ? 'on' : '');
        sc.setAttribute('aria-valuetext', `${day(f.d)}, ${A[f.a].city} to ${A[f.b].city}`);
        const card: Card = {
          date: day(f.d), a: f.a, b: f.b, cities: `${A[f.a].city} to ${A[f.b].city}`,
          flight: [f.al, f.no].filter(Boolean).join(' '), ac: f.ac, reg: f.reg, dep: !!f.dep, note: f.note || ''
        };
        const i = cur;
        zone.run(() => { this.card.set(card); this.outside.set(view); this.current.emit(i); });
      } else if (f.dep && view !== this.outside()) {
        zone.run(() => this.outside.set(view));
      }
    };
    const setPlay = (v: boolean) => {
      playing = v; playBtn.setAttribute('aria-label', v ? 'Pause' : 'Play');
      pp.setAttribute('d', v ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4v16l13-8z'); last = performance.now(); wake();
    };
    const jump = (i: number, p = 0.5) => { cur = Math.max(0, Math.min(F.length - 1, i)); fr = p; wide = false; off = [0, 0]; ui(); wake(); };
    this.runImpl = (a, b) => zone.runOutsideAngular(() => {
      until = b; jump(a, calm ? 1 : 0); setPlay(true);
      this.host.nativeElement.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
    });
    playBtn.addEventListener('click', () => {
      if (playing) return setPlay(false);
      until = F.length - 1;
      if (wide || (cur === until && fr === 1)) jump(0, calm ? 1 : 0);
      setPlay(true);
    });
    this.prevRef.nativeElement.addEventListener('click', () => { setPlay(false); jump(cur - 1); });
    this.nextRef.nativeElement.addEventListener('click', () => { setPlay(false); jump(cur + 1); });
    sc.addEventListener('input', () => {
      setPlay(false);
      const v = +sc.value; let i = F.length - 1;
      while (i && F[i].at > v) i--;
      jump(i, Math.min(1, (v - F[i].at) / F[i].km));
    });
    sc.addEventListener('keydown', e => {
      const s = ({ ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 } as Record<string, number>)[e.key];
      if (s) { e.preventDefault(); setPlay(false); jump(cur + s); }
    });
    const years = () => {
      const w = yearsEl.clientWidth; let x = -99, y = '';
      yearsEl.innerHTML = F.map(f => {
        const n = f.d.slice(0, 4), p = f.at / sum * w;
        if (n === y) return ''; y = n;
        if (p - x < 40) return ''; x = p;
        return `<span style="left:${p}px">${n}</span>`;
      }).join('');
    };

    ui(); draw();
    document.fonts?.ready.then(() => { if (!this.dead) draw(); });
  }
}
