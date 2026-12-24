import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FlightCountriesComponent } from './flight-countries.component';
import { FlightDataService, type FlightData } from './flight-data.service';

/** Holds the section the way Flights does. */
@Component({ standalone: true, imports: [FlightCountriesComponent], template: '@if (data) { <app-flight-countries [data]="data" /> }' })
class HostComponent {
  data?: FlightData;
}

async function until(ok: () => boolean): Promise<void> {
  for (let i = 0; i < 80 && !ok(); i++) await new Promise(r => setTimeout(r, 50));
  expect(ok()).toBeTrue();
}

describe('FlightCountriesComponent', () => {
  // Without the site's styles, drawing changes the sizes being watched. Browsers report that as a (harmless) error,
  // and Jasmine fails on it, so answer a moment later here.
  const Real = window.ResizeObserver;
  beforeAll(() => window.ResizeObserver = class extends Real {
    constructor(cb: ResizeObserverCallback) { super((entries, ro) => setTimeout(() => cb(entries, ro))); }
  });
  afterAll(() => window.ResizeObserver = Real);

  it('says how many countries there are until the row has been scrolled to its end', async () => {
    // The aircraft picture is not under test, and drawing it in 3D is slow without a graphics card.
    const real = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, type: string) => unknown;
    spyOn(HTMLCanvasElement.prototype, 'getContext').and.callFake(function (this: HTMLCanvasElement, type: string) {
      return (type.startsWith('webgl') ? null : real.call(this, type)) as null;
    });
    const data = await TestBed.inject(FlightDataService).load();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.data = data;
    fixture.autoDetectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const row = el.querySelector<HTMLElement>('.lands')!, hint = el.querySelector<HTMLElement>('.lands-hint')!;
    row.style.cssText = 'display: flex; width: 300px; overflow-x: auto';
    await until(() => row.querySelectorAll('button').length > 3);

    const count = row.querySelectorAll('button').length;
    expect(hint.textContent).toContain(`all ${count} countries`);
    expect(hint.classList).not.toContain('done');

    row.scrollLeft = row.scrollWidth;
    await until(() => hint.classList.contains('done') && row.classList.contains('at-end'));
    row.scrollLeft = 0;
    await until(() => !row.classList.contains('at-end'));
    expect(hint.classList).toContain('done');
  });
});
