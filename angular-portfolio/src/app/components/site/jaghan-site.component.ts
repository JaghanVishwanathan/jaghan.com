import { Location } from '@angular/common';
import { Component, DestroyRef, ElementRef, NgZone, ViewEncapsulation, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { FlightsComponent } from '../human/flights/flights.component';
import { LegoSectionComponent } from '../human/lego-section/lego-section.component';
import { RocketRealmComponent } from '../human/rocketrealm/rocketrealm.component';

type View = 'home' | 'work' | 'human';
interface SiteHandle { go(view: View, anchorId?: string): void; readonly view: View; replay(): void; destroy(): void }
interface SiteMessage { name: string; email: string; message: string }
/** From public/jg/js/site.js, loaded through "scripts" in angular.json. */
declare function initSite(root: HTMLElement, options?: {
  assets?: string; start?: View; boarding?: 'once' | 'always' | 'never';
  onNavigate?: (view: View, anchorId?: string) => void; onSend?: (m: SiteMessage) => Promise<string | void>;
}): SiteHandle;

const PATHS: Record<View, string> = { home: '/', work: '/professional', human: '/human' };
const CONTACT_PATH = '/contact'; // the end of My Work
const CONTACT_URL = 'https://script.google.com/macros/s/AKfycbydSJ_5ljuyJmmLocag74SiWH4AAGz57TUxiul5ggltciKOIkD8sDRp4xtHkqaqLfG-/exec';
/** site.js ignores go() while its page change plays (about 1 s). */
const PAGE_CHANGE = 1100;

/**
 * The whole site. Home, My Work and The Human Side are drawn by site.js; RocketRealm, LEGO and Flights are
 * Angular components placed inside The Human Side. This class keeps site.js and the address bar in step.
 */
@Component({
  selector: 'app-jaghan-site',
  standalone: true,
  imports: [RocketRealmComponent, LegoSectionComponent, FlightsComponent],
  templateUrl: './jaghan-site.component.html',
  encapsulation: ViewEncapsulation.None // much of the page is created by script, so scoped styles would miss it
})
export class JaghanSiteComponent {
  /** The page on screen; set once site.js has shown it. */
  readonly view = signal<View | null>(null);

  private readonly root = viewChild.required<ElementRef<HTMLElement>>('site');
  private readonly zone = inject(NgZone);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private site?: SiteHandle;
  /** A page change that started from the address bar, so it must not add to the history. */
  private fromUrl = false;
  /** An address change made here, to match a page already on screen. */
  private ownChange = false;
  private recheck?: ReturnType<typeof setTimeout>;

  constructor() {
    // Browser only: it uses window, canvas and matchMedia.
    afterNextRender(() => this.zone.runOutsideAngular(() => {
      this.site = initSite(this.root().nativeElement, {
        assets: '/jg/',
        start: this.target().view,
        onNavigate: (view, anchorId) => this.shown(view, anchorId),
        onSend: message => this.send(message)
      });
    }));
    this.router.events.pipe(takeUntilDestroyed()).subscribe(e => {
      if (!(e instanceof NavigationEnd)) return;
      if (this.ownChange) this.ownChange = false;
      else this.zone.runOutsideAngular(() => this.followUrl());
    });
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.recheck);
      this.site?.destroy();
    });
  }

  private path(): string {
    return this.location.path().split('?')[0] || '/';
  }

  /** What the address asks for. Unknown addresses mean Home. */
  private target(): { view: View; contact: boolean } {
    const path = this.path(), contact = path === CONTACT_PATH;
    const view = contact ? 'work' : (Object.keys(PATHS) as View[]).find(v => PATHS[v] === path) ?? 'home';
    return { view, contact };
  }

  /** site.js has just shown a page: draw its Angular sections and update the address. */
  private shown(view: View, anchorId?: string): void {
    const first = this.view() === null, fromUrl = this.fromUrl, target = this.target();
    this.fromUrl = false;
    this.zone.run(() => {
      this.view.set(view);
      const path = anchorId === 'contact' ? CONTACT_PATH : PATHS[view];
      if (first || fromUrl || path === this.path()) return;
      this.ownChange = true;
      this.router.navigateByUrl(path);
    });
    if (first && target.contact) setTimeout(() => this.site?.go('work', 'contact'));
    // Back or forward may have been pressed again while the page was changing.
    if (fromUrl) this.followLater();
  }

  /** Back, forward or an edited address: go to the page it names. */
  private followUrl(): void {
    if (!this.site || this.view() === null) return;
    const { view, contact } = this.target();
    if (this.site.view !== view) {
      this.fromUrl = true;
      this.site.go(view, contact ? 'contact' : undefined);
      this.followLater();
    } else if (contact) {
      this.site.go(view, 'contact');
    }
  }

  private followLater(): void {
    clearTimeout(this.recheck);
    this.recheck = setTimeout(() => {
      if (this.site && this.site.view !== this.target().view) this.followUrl();
    }, PAGE_CHANGE);
  }

  /**
   * Sends the contact form to the Google Sheet. Rejects when the request cannot be made. Google does not let
   * the page read its answer (no-cors), so an error inside the sheet's own script cannot be noticed here.
   */
  private async send({ name, email, message }: SiteMessage): Promise<void> {
    await fetch(CONTACT_URL, {
      method: 'POST',
      mode: 'no-cors',
      body: new URLSearchParams({ Name: name, Email: email, Message: message })
    });
  }
}
