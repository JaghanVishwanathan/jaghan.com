import { Routes } from '@angular/router';

// Addresses only: JaghanSiteComponent shows the page for each one, so there is no router outlet.
export const routes: Routes = [
  { path: '', pathMatch: 'full', children: [] },
  { path: 'professional', children: [] },
  { path: 'human', children: [] },
  { path: '**', redirectTo: '' }
];
