import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Api, Identity } from './cafe-api';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  template: `
    <header class="site-header">
      <div class="shell navbar">
        <a class="brand" routerLink="/"><span>c.</span> Café</a>
        <nav aria-label="Main navigation">
          <a routerLink="/">Home</a><a routerLink="/menu">Menu</a>
          @if (account(); as user) {
            @if (user.roles.includes('Admin')) { <a routerLink="/admin/dashboard">Admin</a> }
            @if (user.roles.includes('Cashier')) { <a routerLink="/pos/orders">POS</a> }
            @if (!user.roles.includes('Admin') && !user.roles.includes('Cashier')) {
              <a routerLink="/customer/profile">Profile</a><a routerLink="/customer/orders">My orders</a>
              <a routerLink="/customer/signout">Sign out</a>
            } @else { <a routerLink="/account/logout">Sign out</a> }
          } @else { <a routerLink="/customer/login">Sign in</a> }
        </nav>
        <a class="button order-link" routerLink="/menu">Order now <span aria-hidden="true">↗</span></a>
      </div>
    </header>
    <main id="content"><router-outlet /></main>
    <footer class="shell site-footer">
      <a class="brand" routerLink="/">Café</a>
      <span>Dine in · Pickup · Delivery</span>
      <a routerLink="/account/login">Staff access ↗</a>
    </footer>
  `
})
export class CafeApp {
  readonly account = signal<Identity | null>(null);
  constructor() { inject(Api).get<Identity>('/auth/me').then(user => this.account.set(user)).catch(() => {}); }
}

@Component({
  imports: [RouterLink],
  template: `
    <section class="hero">
      <div class="shell hero-copy">
        <p class="kicker">The neighborhood café</p>
        <h1>Good food.<br>Great company.</h1>
        <p>Come by for a meal, grab something to go, or order delivery.</p>
        <a class="button light" routerLink="/menu">Explore the menu ↗</a>
      </div>
    </section>
    <section class="shell intro" id="about">
      <div><p class="kicker">A little about us</p><h2>Make yourself at home.</h2></div>
      <p>Meet a friend, take a break, or order your favorites for later. Scan the QR at your table to order from your seat, or browse the menu for pickup and delivery.</p>
    </section>
  `
})
export class HomePage {}

@Component({
  imports: [RouterLink],
  template: '<section class="shell page"><h1>Page unavailable</h1><a routerLink="/">Back to Café</a></section>'
})
export class MissingPage {}
