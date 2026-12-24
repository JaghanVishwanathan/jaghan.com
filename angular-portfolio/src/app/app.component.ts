import { Component } from '@angular/core';
import { JaghanSiteComponent } from './components/site/jaghan-site.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [JaghanSiteComponent],
  template: '<app-jaghan-site />'
})
export class AppComponent {}
