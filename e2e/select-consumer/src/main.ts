import { ErrorHandler } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';

const bootstrapErrorHandler = new ErrorHandler();

bootstrapApplication(AppComponent, {
  providers: [provideRouter(routes)],
}).catch((error: unknown) => {
  bootstrapErrorHandler.handleError(error);
});
