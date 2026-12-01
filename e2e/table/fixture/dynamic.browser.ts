import { ErrorHandler } from '@angular/core';
import { bootstrapApplication, provideClientHydration } from '@angular/platform-browser';
import { DynamicTableConsumer } from './dynamic';

bootstrapApplication(DynamicTableConsumer, { providers: [provideClientHydration()] }).catch(
  (error: unknown) => {
    new ErrorHandler().handleError(error);
  },
);
