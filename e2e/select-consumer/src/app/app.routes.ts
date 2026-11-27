import type { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'listbox',
  },
  {
    path: 'listbox',
    loadComponent: () =>
      import('./fixtures/listbox.fixture').then((module) => module.ListboxFixtureComponent),
  },
  {
    path: 'forms',
    loadComponent: () =>
      import('./fixtures/forms.fixture').then((module) => module.FormsFixtureComponent),
  },
  {
    path: 'remote',
    loadComponent: () =>
      import('./fixtures/remote.fixture').then((module) => module.RemoteFixtureComponent),
  },
  {
    path: 'floating-diagnostic',
    loadComponent: () =>
      import('./fixtures/select-diagnostic.fixture').then(
        (module) => module.SelectDiagnosticFixtureComponent,
      ),
  },
  {
    path: 'combobox-diagnostic',
    loadComponent: () =>
      import('./fixtures/combobox-diagnostic.fixture').then(
        (module) => module.ComboboxDiagnosticFixtureComponent,
      ),
  },
  {
    path: '**',
    redirectTo: 'listbox',
  },
];
