import { Injectable } from '@angular/core';
import { BehaviorSubject, fromEvent, Observable } from 'rxjs';
import { debounceTime } from 'rxjs/operators';

/**
 * Scroll position and direction, plus helpers for scrolling to things.
 *
 * Scrolling itself is left entirely to the browser. (This service used to intercept the mouse wheel and snap
 * to whole sections, which cancelled normal scrolling, jumped over content and hid section tops under the navbar.)
 * The navbar offset for every scroll-into-view lives in CSS: `html { scroll-padding-top }` in styles.css.
 */
@Injectable({
  providedIn: 'root'
})
export class ScrollService {
  private scrollPositionSubject = new BehaviorSubject<number>(0);
  public scrollPosition$: Observable<number> = this.scrollPositionSubject.asObservable();

  private scrollDirectionSubject = new BehaviorSubject<'up' | 'down'>('down');
  public scrollDirection$: Observable<'up' | 'down'> = this.scrollDirectionSubject.asObservable();

  private lastScrollTop = 0;

  constructor() {
    fromEvent(window, 'scroll', { passive: true })
      .pipe(debounceTime(50))
      .subscribe(() => {
        const scrollTop = window.scrollY;
        this.scrollPositionSubject.next(scrollTop);
        this.scrollDirectionSubject.next(scrollTop > this.lastScrollTop ? 'down' : 'up');
        this.lastScrollTop = Math.max(0, scrollTop);
      });
  }

  /** Scroll an element into view, below the fixed navbar. */
  scrollToElement(elementId: string): void {
    document.getElementById(elementId)?.scrollIntoView({ behavior: this.behavior(), block: 'start' });
  }

  scrollToTop(): void {
    window.scrollTo({ top: 0, behavior: this.behavior() });
  }

  getScrollPosition(): number {
    return window.scrollY;
  }

  isInViewport(element: HTMLElement, threshold: number = 0): boolean {
    const rect = element.getBoundingClientRect();
    return (
      rect.top >= -threshold &&
      rect.left >= 0 &&
      rect.bottom <= window.innerHeight + threshold &&
      rect.right <= window.innerWidth
    );
  }

  private behavior(): ScrollBehavior {
    return matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  }
}
