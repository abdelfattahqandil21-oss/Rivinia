import { ErrorHandler } from '@angular/core';
import { bootstrapApplication, provideClientHydration } from '@angular/platform-browser';
import { DatepickerConsumer } from './consumer';

bootstrapApplication(DatepickerConsumer, { providers: [provideClientHydration()] }).catch(
  (error: unknown) => {
    new ErrorHandler().handleError(error);
  },
);
