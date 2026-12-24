import {
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  ViewChild,
  ViewEncapsulation,
  afterNextRender
} from '@angular/core';
import { LegoScene, initLego } from './lego-scene';

@Component({
  selector: 'app-lego-section',
  standalone: true,
  templateUrl: './lego-section.component.html',
  styleUrl: './lego-section.component.css',
  // The scene creates its bricks and photos by script, so scoped styles would not reach them.
  encapsulation: ViewEncapsulation.None
})
export class LegoSectionComponent implements OnDestroy {
  @ViewChild('root', { static: true }) private root!: ElementRef<HTMLElement>;
  private scene?: LegoScene;

  constructor(zone: NgZone) {
    afterNextRender(() => {
      // The scene runs on requestAnimationFrame; keep it from triggering change detection.
      this.scene = zone.runOutsideAngular(() =>
        initLego(this.root.nativeElement, { photos: '/assets/lego/models/' })
      );
    });
  }

  ngOnDestroy(): void {
    this.scene?.destroy();
  }
}
