import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

// Old links had a # in them: /#/human becomes /human.
if (location.hash.startsWith('#/')) {
  history.replaceState(null, '', location.hash.slice(1).replace(/^\/professional#contact$/, '/contact'));
}

bootstrapApplication(AppComponent, appConfig)
  .catch((err) => console.error(err));
