import { Component, ElementRef, OnInit, ViewChild, ViewEncapsulation, computed, inject, signal } from '@angular/core';
import { sum } from 'd3-array';
import { FlightDataService, type FlightData } from './flight-data.service';
import { FlightRecorderComponent } from './flight-recorder.component';
import { FlightCountriesComponent } from './flight-countries.component';
import { FlightLogComponent } from './flight-log.component';
import { SHARED_DEFS } from './lib/aircraft-svg';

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
  styleUrl: './flights.component.css',
  encapsulation: ViewEncapsulation.None
})
export class FlightsComponent implements OnInit {
  @ViewChild('defs', { static: true }) private defsRef!: ElementRef<SVGSVGElement>;

  private svc = inject(FlightDataService);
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

  ngOnInit(): void {
    // Gradients and patterns shared by every drawn aircraft, once per page.
    this.defsRef.nativeElement.innerHTML = SHARED_DEFS;
    this.svc.load().then(d => this.data.set(d)).catch(e => { this.failed.set(true); console.error(e); });
  }
}
