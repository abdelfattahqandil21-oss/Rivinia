import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'e2e-root',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <header class="app-header">
      <div>
        <p class="eyebrow">RIVINIA V2 · REAL CONSUMER</p>
        <h1>{{ heading }}</h1>
        <p class="muted">A separate Angular application consuming the built package.</p>
      </div>
      <nav aria-label="E2E fixtures">
        <a routerLink="/listbox" routerLinkActive="active">Inline Listbox</a>
        <a routerLink="/forms" routerLinkActive="active">Angular Forms</a>
        <a routerLink="/remote" routerLinkActive="active">Remote Data</a>
        <a routerLink="/floating-diagnostic" routerLinkActive="active"
          >Floating Select · diagnostic</a
        >
        <a routerLink="/combobox-diagnostic" routerLinkActive="active">Combobox · diagnostic</a>
      </nav>
    </header>
    <main class="app-main">
      <router-outlet />
    </main>
  `,
})
export class AppComponent {
  readonly heading = 'Select browser laboratory';
}
