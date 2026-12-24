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
import { LegoWall, initWall } from './lego-wall';

@Component({
  selector: 'app-lego-section',
  standalone: true,
  templateUrl: './lego-section.component.html',
  styleUrl: './lego-section.component.css',
  // The bricks and photos are created by script, so scoped styles would not reach them.
  encapsulation: ViewEncapsulation.None
})
export class LegoSectionComponent implements OnDestroy {
  @ViewChild('root', { static: true }) private root!: ElementRef<HTMLElement>;
  private scene?: LegoScene;
  private wall?: LegoWall;

  constructor(zone: NgZone) {
    afterNextRender(() => {
      // Both parts run on requestAnimationFrame; keep them from triggering change detection.
      zone.runOutsideAngular(() => {
        const root = this.root.nativeElement;
        const wall = initWall(root, '/assets/lego/models/');
        this.wall = wall;
        this.scene = initLego(root, {
          onStart: () => wall.reset(),
          onAway: () => wall.begin(),
          onStill: still => wall.setStill(still)
        });
        wall.load(this.scene.drawings);
      });
    });
  }

  ngOnDestroy(): void {
    this.scene?.destroy();
    this.wall?.destroy();
  }
}
