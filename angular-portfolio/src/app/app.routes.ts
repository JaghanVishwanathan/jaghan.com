import { Routes } from '@angular/router';

// Addresses only: JaghanSiteComponent shows the page for each one, so there is no router outlet.
// A new address also needs an entry in tools/pages.mjs, or GitHub Pages answers it with "404".
export const routes: Routes = [
  { path: '', pathMatch: 'full', title: 'Jaghan Vishwanathan | Full-stack developer', children: [] },
  { path: 'professional', title: 'My Work | Jaghan Vishwanathan', children: [] },
  { path: 'contact', title: 'Contact | Jaghan Vishwanathan', children: [] },
  { path: 'human', title: 'The Human Side | Jaghan Vishwanathan', children: [] },
  { path: '**', redirectTo: '' }
];
