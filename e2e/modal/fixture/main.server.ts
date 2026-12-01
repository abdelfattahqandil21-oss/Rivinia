import { bootstrapApplication, provideClientHydration } from '@angular/platform-browser';
import type { BootstrapContext } from '@angular/platform-browser';
import { provideServerRendering, RenderMode, withRoutes } from '@angular/ssr';
import { ModalConsumer } from './consumer';

export default function bootstrap(context: BootstrapContext) {
  return bootstrapApplication(
    ModalConsumer,
    {
      providers: [
        provideClientHydration(),
        provideServerRendering(withRoutes([{ path: '**', renderMode: RenderMode.Prerender }])),
      ],
    },
    context,
  );
}
