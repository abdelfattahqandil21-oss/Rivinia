import { ErrorHandler } from '@angular/core';
import { bootstrapApplication, provideClientHydration } from '@angular/platform-browser';
import { TableConsumer } from './consumer';

bootstrapApplication(TableConsumer, { providers: [provideClientHydration()] }).catch(
  (error: unknown) => {
    new ErrorHandler().handleError(error);
  },
);
