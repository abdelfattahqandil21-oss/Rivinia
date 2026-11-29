import { ErrorHandler } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { ShowcaseComponent } from './showcase.component';
bootstrapApplication(ShowcaseComponent).catch((error: unknown) => {
  new ErrorHandler().handleError(error);
});
