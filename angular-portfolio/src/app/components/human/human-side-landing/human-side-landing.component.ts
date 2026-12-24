import { Component, OnInit, AfterViewInit, OnDestroy } from '@angular/core';
import { ScrambleService } from '../../../services/scramble.service';
import { FlightsComponent } from '../flights/flights.component';
import { Subscription } from 'rxjs';
import { LegoSectionComponent } from '../lego-section/lego-section.component';

@Component({
  selector: 'app-human-side-landing',
  standalone: true,
  imports: [FlightsComponent, LegoSectionComponent],
  templateUrl: './human-side-landing.component.html',
  styleUrl: './human-side-landing.component.css'
})
export class HumanSideLandingComponent implements OnInit, AfterViewInit, OnDestroy {
  aviationBackgroundImage = '/assets/aviation/aircraft-hangar.jpg';
  introScrambledTitle = '';
  introScrambledLead = '';
  private subscriptions = new Subscription();

  constructor(private scrambleService: ScrambleService) {}

  ngOnInit(): void {
    // Scroll to top on component initialization
    window.scrollTo({ top: 0, behavior: 'instant' });

    // Start intro title scrambling
    this.subscriptions.add(
      this.scrambleService
        .scrambleAllAtOnce('Systems, Outside of Software', 20, 1000)
        .subscribe((text: string) => {
          this.introScrambledTitle = text;
        })
    );

    // Start intro lead text scrambling
    const leadText =
      'I build software by profession, but curiosity is what actually drives me.';
    this.subscriptions.add(
      this.scrambleService
        .scrambleAllAtOnce(leadText, 20, 1000)
        .subscribe((text: string) => {
          this.introScrambledLead = text;
        })
    );
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  ngAfterViewInit(): void {
    // Ensure page starts at top
    setTimeout(() => {
      window.scrollTo({ top: 0, behavior: 'instant' });
      const introSection = document.getElementById('intro');
      if (introSection) {
        introSection.scrollIntoView({ behavior: 'instant', block: 'start' });
      }
    }, 0);

    // Setup scroll animations
    this.setupScrollAnimations();
  }

  private setupScrollAnimations(): void {
    const sections = document.querySelectorAll('.section');
    const sectionObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
        }
      });
    }, { threshold: 0.1 });

    sections.forEach(section => sectionObserver.observe(section));
  }

  navigateToRocketRealm(): void {
    window.open('https://rocketrealm.jaghan.com', '_blank');
  }
}
