import { bootstrapApplication, provideClientHydration } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { HardeningApp, routes } from './hardening';

delete document.documentElement.dataset['stable'];
const hydrate = !new URL(location.href).searchParams.has('client');
await bootstrapApplication(HardeningApp, {
  providers: [provideRouter(routes), ...(hydrate ? [provideClientHydration()] : [])],
});
