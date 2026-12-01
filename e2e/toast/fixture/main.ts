import { ErrorHandler } from '@angular/core';
import { bootstrapApplication, provideClientHydration } from '@angular/platform-browser';
import { ToastConsumer } from './consumer';

bootstrapApplication(ToastConsumer, { providers: [provideClientHydration()] }).catch(
  (error: unknown) => {
    new ErrorHandler().handleError(error);
  },
);
