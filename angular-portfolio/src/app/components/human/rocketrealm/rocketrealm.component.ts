import { Component } from '@angular/core';

/** Full-screen introduction to RocketRealm, the aviation photography site. */
@Component({
  selector: 'app-rocketrealm',
  standalone: true,
  templateUrl: './rocketrealm.component.html',
  styleUrl: './rocketrealm.component.css'
})
export class RocketRealmComponent {
  aviationBackgroundImage = '/assets/aviation/aircraft-hangar.jpg';

  navigateToRocketRealm(): void {
    window.open('https://rocketrealm.jaghan.com', '_blank');
  }
}
