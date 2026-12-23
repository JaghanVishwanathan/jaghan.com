import {
  Component, ElementRef, OnDestroy, OnInit, ViewChild, ViewEncapsulation, computed, effect, inject, signal, untracked, viewChild
} from '@angular/core';
import { sum } from 'd3-array';
import { Subscription } from 'rxjs';
import { ScrambleService } from '../../../services/scramble.service';
import { FlightDataService, type FlightData } from './flight-data.service';
import { FlightRecorderComponent } from './flight-recorder.component';
import { FlightCountriesComponent } from './flight-countries.component';
import { FlightLogComponent } from './flight-log.component';
import { SHARED_DEFS } from './lib/aircraft-svg';
import { buildFacts, type Fact } from './lib/facts';

/**
 * Flights: every logged flight on a globe, the totals, six countries with their airlines, and the log.
 * Ported from the approved mockup. Styles are unencapsulated so they reach generated SVG, and all of them are
 * scoped under .flights so nothing else on the site changes.
 */
@Component({
  selector: 'app-flights',
  standalone: true,
  imports: [FlightRecorderComponent, FlightCountriesComponent, FlightLogComponent],
  templateUrl: './flights.component.html',
  styleUrls: ['./flights.component.css', './flights.phone.css'],
  encapsulation: ViewEncapsulation.None
})
export class FlightsComponent implements OnInit, OnDestroy {
  @ViewChild('defs', { static: true }) private defsRef!: ElementRef<SVGSVGElement>;

  private factsRef = viewChild<ElementRef<HTMLElement>>('factsEl');

  private svc = inject(FlightDataService);
  private scramble = inject(ScrambleService);
  data = signal<FlightData | null>(null);
  failed = signal(false);
  /** Flight now shown on the globe. Separate from the one picked in the countries panel. */
  cur = signal(-1);

  totals = computed(() => {
    const d = this.data();
    if (!d) return [];
    const { F } = d;
    return [
      [F.length, 'flights since 2007'],
      [Math.round(sum(F, f => f.min) / 60), 'hours in the air'],
      [new Set(F.flatMap(f => [f.a, f.b])).size, 'airports'],
      [new Set(F.map(f => f.al)).size, 'airlines']
    ] as [number, string][];
  });

  /** Facts under the totals, worked out from the data (see lib/facts.ts). */
  facts = computed<Fact[]>(() => {
    const d = this.data();
    return d ? buildFacts(d) : [];
  });
  /** What the facts show right now: empty until scrolled into view, then scrambling into place. */
  shown = signal<Fact[]>([]);

  private started = false;
  private io?: IntersectionObserver;
  private subs = new Subscription();
  private timers: ReturnType<typeof setTimeout>[] = [];

  constructor() {
    effect(() => {
      const el = this.factsRef()?.nativeElement, facts = this.facts();
      if (el && facts.length && !this.started) untracked(() => this.revealFacts(el, facts));
    });
  }

  ngOnInit(): void {
    // Gradients and patterns shared by every drawn aircraft, once per page.
    this.defsRef.nativeElement.innerHTML = SHARED_DEFS;
    this.svc.load().then(d => this.data.set(d)).catch(e => { this.failed.set(true); console.error(e); });
  }

  ngOnDestroy(): void {
    this.io?.disconnect();
    this.timers.forEach(clearTimeout);
    this.subs.unsubscribe();
  }

  /** The same scramble-in text effect as the rest of the site, once, when the facts first come into view. */
  private revealFacts(el: HTMLElement, facts: Fact[]): void {
    this.started = true;
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) {
      queueMicrotask(() => this.shown.set(facts));
      return;
    }
    this.io = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      this.io?.disconnect();
      this.shown.set(facts.map(() => ({ lead: '', text: '' })));
      facts.forEach((f, i) => this.timers.push(setTimeout(() => {
        this.subs.add(this.scramble.scrambleAllAtOnce(f.lead, 20, 800).subscribe(t => this.patch(i, { lead: t })));
        this.subs.add(this.scramble.scrambleAllAtOnce(f.text, 20, 1000).subscribe(t => this.patch(i, { text: t })));
      }, i * 150)));
    }, { threshold: 0.3 });
    this.io.observe(el);
  }

  /** The fact as currently shown, or nothing before it starts revealing. */
  live(i: number): Fact | undefined { return this.shown()[i]; }

  private patch(i: number, p: Partial<Fact>): void {
    this.shown.update(s => s.map((x, j) => j === i ? { ...x, ...p } : x));
  }
}
