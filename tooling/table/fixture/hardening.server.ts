import {
  bootstrapApplication,
  provideClientHydration,
  type BootstrapContext,
} from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { provideServerRendering, RenderMode, withRoutes } from '@angular/ssr';
import { HardeningApp, routes } from './hardening';

export default function bootstrap(context: BootstrapContext) {
  return bootstrapApplication(
    HardeningApp,
    {
      providers: [
        provideClientHydration(),
        provideRouter(routes),
        provideServerRendering(withRoutes([{ path: '**', renderMode: RenderMode.Prerender }])),
      ],
    },
    context,
  );
}
