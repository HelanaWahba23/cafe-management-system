import cafeShellTemplate from './cafe-shell.html';
import homePageTemplate from './home-page.html';
import missingPageTemplate from './missing-page.html';
import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Api } from './cafe-api.js';
export class CafeApp {
    account = signal(null);
    constructor() { inject(Api).get('/auth/me').then(user => this.account.set(user)).catch(() => { }); }
}
Component({
    selector: 'app-root',
    imports: [RouterOutlet, RouterLink],
    template: cafeShellTemplate
})(CafeApp);
export class HomePage {
}
Component({
    imports: [RouterLink],
    template: homePageTemplate
})(HomePage);
export class MissingPage {
}
Component({
    imports: [RouterLink],
    template: missingPageTemplate
})(MissingPage);
