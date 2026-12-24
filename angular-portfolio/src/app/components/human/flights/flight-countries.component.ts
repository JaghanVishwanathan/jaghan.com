import {
  Component, ElementRef, EventEmitter, Injector, Input, NgZone, OnDestroy, Output, ViewChild, ViewEncapsulation,
  afterNextRender, computed, inject, signal
} from '@angular/core';
import { groups } from 'd3-array';
import { geoAzimuthalEqualArea, geoCentroid, geoMercator, geoPath } from 'd3-geo';
import type { MultiPolygon } from 'geojson';
import type { Flight, FlightData } from './flight-data.service';
import { ship } from './lib/aircraft-svg';
import { day, NAMES } from './lib/format';
import { paintOf, tailSrc } from './lib/liveries';

interface Land { cc: string; all: Flight[]; f: Flight; g: MultiPolygon; }
interface Outline { land: Land; w: number; h: number; vb: string; d: string; dots: [number, number][]; }

/**
 * Six outlines at one scale, in the order first landed in. Choosing a country or a tail updates the panel in place
 * and never scrolls the page; only "Fly it on the globe" does.
 */
@Component({
  selector: 'app-flight-countries',
  standalone: true,
  templateUrl: './flight-countries.component.html',
  encapsulation: ViewEncapsulation.None
})
export class FlightCountriesComponent implements OnDestroy {
  @Input({ required: true }) set data(d: FlightData) { this.init(d); }
  /** Asks the globe to play this one flight. */
  @Output() fly = new EventEmitter<number>();

  @ViewChild('landsEl') private landsRef!: ElementRef<HTMLElement>;
  @ViewChild('cmap') private cmapRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('shipEl') private shipRef!: ElementRef<HTMLElement>;

  readonly NAMES = NAMES;
  readonly day = day;
  readonly tailSrc = tailSrc;

  private d!: FlightData;
  lands0: Land[] = [];
  /** Outline scale, picked from the width of the row. */
  private scale = signal(0);
  land1 = signal<Land | null>(null);
  pickF = signal<Flight | null>(null);

  outlines = computed<Outline[]>(() => {
    const s = this.scale();
    if (!s) return [];
    return this.lands0.map(land => {
      const m = geoCentroid(land.g);
      const pr = geoAzimuthalEqualArea().rotate([-m[0], -m[1]]).scale(s).translate([0, 0]).precision(0.1);
      const p = geoPath(pr), b = p.bounds(land.g);
      const vb = [b[0][0] - 2, b[0][1] - 2, b[1][0] - b[0][0] + 4, b[1][1] - b[0][1] + 4];
      const dots = this.d.AP.filter(a => a.cc === land.cc).map(a => pr([a.lon, a.lat])!);
      return { land, w: vb[2], h: vb[3], vb: vb.join(' '), d: p(land.g) || '', dots };
    });
  });

  /** One tail per airline, most flown first, with the number of flights underneath. */
  tails = computed(() => {
    const l = this.land1();
    if (!l) return [];
    return groups(l.all, f => f.al)
      .sort((a, b) => b[1].length - a[1].length || a[1][0].i - b[1][0].i)
      .map(([al, v]) => ({ al, n: v.length }));
  });
  types = computed(() => new Set((this.land1()?.all || []).map(f => f.ac)).size);

  /** Flights in this country with the chosen flight's airline, and where the chosen one sits among them. */
  mine = computed(() => {
    const l = this.land1(), f = this.pickF();
    if (!l || !f) return { m: [] as Flight[], k: -1 };
    const m = l.all.filter(x => x.al === f.al);
    return { m, k: m.indexOf(f) };
  });

  /** Phones: the row of countries is scrolled to its end, and whether it ever has been. */
  atEnd = signal(false);
  seenAll = signal(false);

  private zone = inject(NgZone);
  private stop: (() => void)[] = [];

  constructor() {
    const injector = inject(Injector);
    afterNextRender(() => this.zone.runOutsideAngular(() => {
      let lw = 0;
      const ro = new ResizeObserver(() => {
        const w = this.landsRef.nativeElement.clientWidth;
        if (w !== lw) {
          lw = w;
          // Phones (same breakpoint as the CSS) get a swipeable row, so the outlines shrink, still at one shared scale.
          const s = matchMedia('(max-width: 620px)').matches ? 300 : w > 1000 ? 700 : 640;
          if (s !== this.scale()) this.zone.run(() => this.scale.set(s));
        }
        this.cmap();
      });
      ro.observe(this.landsRef.nativeElement);
      ro.observe(this.cmapRef.nativeElement);
      this.stop.push(() => ro.disconnect());
      this.watchRow();
      this.drawShip();
      document.fonts?.ready.then(() => this.cmap());
    }), { injector });
  }

  ngOnDestroy(): void { this.stop.forEach(s => s()); }

  private init(d: FlightData): void {
    this.d = d;
    const { F, A, ctry } = d;
    this.lands0 = Object.keys(NAMES).map(cc => ({
      cc,
      all: F.filter(f => A[f.a].cc === cc || A[f.b].cc === cc),
      f: F.find(f => A[f.b].cc === cc)!,
      g: { type: 'MultiPolygon', coordinates: ctry.find(c => c.cc === cc)!.polys } as MultiPolygon
    })).sort((a, b) => a.f.i - b.f.i);
    // India on load, showing the first A350 flight.
    this.land1.set(this.lands0[0]);
    this.pickF.set(F.find(f => f.d + f.a + f.b === '2024-01-22BLRBOM') || this.lands0[0].f);
  }

  city(code: string): string { return this.d.A[code].city; }

  pickLand(l: Land): void {
    if (l === this.land1()) return;
    this.land1.set(l);
    this.choose(l.f);
  }

  pickTail(al: string): void {
    const l = this.land1();
    if (l && al !== this.pickF()?.al) this.choose(l.all.find(f => f.al === al)!);
  }

  stepBy(s: number): void {
    const { m, k } = this.mine();
    this.choose(m[(k + s + m.length) % m.length]);
  }

  flyIt(): void {
    const f = this.pickF();
    if (f) this.fly.emit(f.i);
  }

  private choose(f: Flight): void {
    this.pickF.set(f);
    this.drawShip();
    this.cmap();
  }

  /** Phones: notice when the last country has been reached, and once, slide the row a little to show that it moves. */
  private watchRow(): void {
    const el = this.landsRef.nativeElement;
    const onScroll = () => {
      const end = el.scrollWidth > el.clientWidth && el.scrollLeft + el.clientWidth >= el.scrollWidth - 8;
      if (end !== this.atEnd()) this.zone.run(() => { this.atEnd.set(end); if (end) this.seenAll.set(true); });
    };
    let raf = 0;
    const stop = () => { cancelAnimationFrame(raf); raf = 0; el.style.scrollSnapType = ''; };
    const nudge = () => {
      const t0 = performance.now(), D = 1300;
      el.style.scrollSnapType = 'none'; // snapping would fight the movement
      const step = (now: number) => {
        const t = Math.min(1, Math.max(0, now - t0) / D);
        el.scrollLeft = 64 * Math.sin(Math.PI * t) ** 2;
        if (t < 1) raf = requestAnimationFrame(step); else stop();
      };
      raf = requestAnimationFrame(step);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.intersectionRatio < 0.8 || el.scrollWidth <= el.clientWidth) return;
      io.disconnect();
      const phone = matchMedia('(max-width: 620px)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (phone && !calm && el.scrollLeft === 0) nudge();
    }, { threshold: [0.8, 1] });
    const touched = () => { io.disconnect(); if (raf) stop(); };
    io.observe(el);
    el.addEventListener('scroll', onScroll, { passive: true });
    el.addEventListener('pointerdown', touched, { passive: true });
    this.stop.push(() => { io.disconnect(); stop(); el.removeEventListener('scroll', onScroll); el.removeEventListener('pointerdown', touched); });
  }

  /** The drawn aircraft is SVG built from bundled data; set on a native element because [innerHTML] strips SVG. */
  private shipToken = 0;
  /** The aircraft picture: a 3D render (loaded on demand, cached per livery and type); the drawn SVG without WebGL. */
  private drawShip(): void {
    const f = this.pickF(), el = this.shipRef?.nativeElement;
    if (!f || !el) return;
    const token = ++this.shipToken;
    el.classList.add('loading');
    import('./lib/aircraft-3d').then(async m => {
      const url = m.webglAvailable() ? await m.renderAircraft(f) : null;
      if (token !== this.shipToken) return;
      el.classList.remove('loading');
      if (!url) { el.innerHTML = ship(f); return; }
      const img = new Image();
      img.alt = `${f.ac} in ${paintOf(f)} livery`; img.src = url; img.draggable = false;
      el.replaceChildren(img);
    }).catch(() => { if (token === this.shipToken) { el.classList.remove('loading'); el.innerHTML = ship(f); } });
  }

  private cmap(): void {
    const l = this.land1(), pickF = this.pickF(), c = this.cmapRef?.nativeElement;
    if (!l || !pickF || !c) return;
    const { A, P } = this.d;
    const d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight;
    if (!w) return;
    c.width = w * d; c.height = h * d;
    const x = c.getContext('2d')!; x.scale(d, d);
    const pr = geoMercator().fitExtent([[26, 20], [w - 26, h - 20]], l.g), p = geoPath(pr, x);
    pr.clipExtent([[-9, -9], [w + 9, h + 9]]);
    x.beginPath(); p(l.g); x.fillStyle = '#232d3b'; x.fill(); x.strokeStyle = '#46536a'; x.stroke();
    const line = (f: Flight, col: string, lw: number) => {
      x.beginPath(); p({ type: 'LineString', coordinates: [f.p, f.q] }); x.strokeStyle = col; x.lineWidth = lw; x.stroke();
    };
    l.all.forEach(f => line(f, '#38bdf840', 1.2)); line(pickF, '#f97316', 2.6);
    x.font = '600 13px Inter,sans-serif'; x.lineJoin = 'round';
    for (const k of new Set(l.all.flatMap(f => [f.a, f.b]))) {
      if (A[k].cc !== l.cc) continue;
      const on = k === pickF.a || k === pickF.b, q = pr(P(k))!;
      x.beginPath(); x.arc(q[0], q[1], on ? 4 : 2.5, 0, 7); x.fillStyle = on ? '#fff' : '#7dd3fc'; x.fill();
      if (on) {
        const r = q[0] > w * 0.55;
        x.textAlign = r ? 'right' : 'left'; x.strokeStyle = '#10151d'; x.lineWidth = 4;
        const tx = q[0] + (r ? -9 : 9), ty = q[1] + (A[k].lat < A[k === pickF.a ? pickF.b : pickF.a].lat ? 16 : -7);
        x.strokeText(A[k].city, tx, ty); x.fillStyle = '#fff'; x.fillText(A[k].city, tx, ty);
      }
    }
  }
}
