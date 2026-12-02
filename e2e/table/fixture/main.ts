import { ErrorHandler } from '@angular/core';
import { bootstrapApplication, provideClientHydration } from '@angular/platform-browser';
import { TableConsumer } from './consumer';

const hydrate = !new URL(location.href).searchParams.has('client');
bootstrapApplication(TableConsumer, { providers: hydrate ? [provideClientHydration()] : [] }).catch(
  (error: unknown) => {
    new ErrorHandler().handleError(error);
  },
);
