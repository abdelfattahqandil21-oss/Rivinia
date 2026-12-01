import { Component, ErrorHandler } from '@angular/core';
import { bootstrapApplication, provideClientHydration } from '@angular/platform-browser';

@Component({ selector: 'table-consumer', template: '{{ content }}' })
class BaselineConsumer {
  protected readonly content = '';
}

bootstrapApplication(BaselineConsumer, { providers: [provideClientHydration()] }).catch(
  (error: unknown) => {
    new ErrorHandler().handleError(error);
  },
);
