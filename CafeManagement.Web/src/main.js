import '@angular/compiler';
import { provideHttpClient } from '@angular/common/http';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { CafeApp } from './app/cafe-shell.js';
import { routes } from './app/app.routes.js';
bootstrapApplication(CafeApp, {
    providers: [provideHttpClient(), provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'top', anchorScrolling: 'enabled' }))]
}).catch(error => console.error(error));
