import { NgTemplateOutlet } from '@angular/common';
import { Component, EventEmitter, Input, Output, ViewEncapsulation, computed, signal } from '@angular/core';
import { groups, rollups, ascending, sum } from 'd3-array';
import type { Flight, FlightData } from './flight-data.service';
import { day, fmt, NAMES } from './lib/format';
import { paintOf, tailSrc } from './lib/liveries';

interface Pair { reg: string; fins: string[]; label: string; rows: Flight[]; }

/** Search, an aircraft type filter with counts, and "Same plane twice". Choosing a row plays it on the globe. */
@Component({
  selector: 'app-flight-log',
  standalone: true,
  imports: [NgTemplateOutlet],
  templateUrl: './flight-log.component.html',
  encapsulation: ViewEncapsulation.None
})
export class FlightLogComponent {
  @Input({ required: true }) set data(d: FlightData) {
    this.d.set(d);
    this.hay = d.F.map(f => [f.d, day(f.d), f.a, f.b, d.A[f.a].city, d.A[f.b].city, NAMES[d.A[f.a].cc], NAMES[d.A[f.b].cc], f.al, f.no, f.ac, f.reg].join(' ').toLowerCase());
  }
  /** Flight now shown on the globe, highlighted in the rows. */
  @Input() current = -1;
  @Output() fly = new EventEmitter<number>();

  readonly day = day;
  readonly tailSrc = tailSrc;

  private d = signal<FlightData | null>(null);
  private hay: string[] = [];
  q = signal('');
  ty = signal('');
  twice = signal(false);
  all = signal(false);

  types = computed(() => {
    const d = this.d();
    return d ? rollups(d.F, v => v.length, f => f.ac).sort((a, b) => ascending(a[0], b[0])) : [];
  });

  private hits = computed(() => {
    const d = this.d();
    if (!d) return [];
    const q = this.q().trim().toLowerCase(), ty = this.ty(), twice = this.twice(), w = q.split(/\s+/);
    return d.F.filter((f, i) => w.every(t => this.hay[i].includes(t)) && (!ty || f.ac === ty) && (!twice || f.again)).reverse();
  });

  /** Ten rows at first; any search or filter shows every match. */
  rows = computed(() => {
    const hit = this.hits();
    return this.all() || this.q().trim() || this.ty() || this.twice() ? hit : hit.slice(0, 10);
  });
  moreHidden = computed(() => this.rows().length === this.hits().length);
  total = computed(() => this.hits().length);

  /** "Same plane twice": flights grouped by registration. */
  pairs = computed<Pair[]>(() => {
    if (!this.twice()) return [];
    return groups(this.hits(), f => f.reg).map(([reg, v]) => {
      const o = v.slice().reverse(), al = [...new Set(o.map(f => f.al))];
      return {
        reg,
        fins: [...new Set(o.map(paintOf))],
        label: `${v[0].ac}, ${al.length > 1 ? `first with ${al[0]}, then ${al[1]}` : al[0]}`,
        rows: o
      };
    });
  });

  count = computed(() => {
    const hit = this.hits();
    if (this.twice() && hit.length) return `${this.pairs().length} aircraft I’ve boarded more than once`;
    return hit.length
      ? `${hit.length} flight${hit.length > 1 ? 's' : ''}, ${fmt(sum(hit, f => f.km))} km`
      : 'No flights match. Try a city, an airline or a year, or clear the type.';
  });

  city(code: string): string { return this.d()!.A[code].city; }

  onSearch(e: Event): void { this.q.set((e.target as HTMLInputElement).value); }
  onType(e: Event): void { this.ty.set((e.target as HTMLSelectElement).value); }
}
