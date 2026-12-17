import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api, errorText, Identity } from './cafe-api';

@Component({
  imports: [FormsModule, RouterLink],
  template: `
    <section class="shell page narrow">
      <h1>{{ title }}</h1>
      @if (problem()) { <p class="notice error" role="alert">{{ problem() }}</p> }
      <form class="panel" (ngSubmit)="submit()" #accountForm="ngForm">
        <fieldset [disabled]="busy()">
          @if (register) {
            <label>Full name <input name="name" [(ngModel)]="displayName" required maxlength="120" autocomplete="name"></label>
            <label>Phone <input name="phone" [(ngModel)]="phone" required maxlength="40" type="tel" autocomplete="tel"></label>
          }
          @if (!logout) {
            <label>Email <input name="email" [(ngModel)]="email" required email maxlength="256" type="email" autocomplete="username"></label>
            <label>Password <input name="password" [(ngModel)]="password" required maxlength="128" type="password"
              [attr.autocomplete]="register ? 'new-password' : 'current-password'"></label>
          }
          @if (register) {
            <label>Confirm password <input name="confirmPassword" [(ngModel)]="confirmPassword" required
              maxlength="128" type="password" autocomplete="new-password"></label>
            <p>Use at least 8 characters with uppercase, lowercase, a number and a symbol.</p>
          }
          @if (logout) { <p>Sign out of this browser?</p> }
          <div class="toolbar">
            <button class="button" [disabled]="accountForm.invalid || busy()">{{ busy() ? 'Please wait…' : title }}</button>
            @if (logout) { <a routerLink="/">Cancel</a> }
          </div>
        </fieldset>
      </form>
      @if (register) { <p><a routerLink="/customer/login">Already have an account? Sign in</a></p> }
      @else if (!staff && !logout) { <p><a routerLink="/customer/register">Create an account</a></p> }
    </section>
  `
})
export class AuthPage {
  private api = inject(Api);
  private route = inject(ActivatedRoute);
  readonly register = this.route.snapshot.data['register'] === true;
  readonly logout = this.route.snapshot.data['logout'] === true;
  readonly staff = this.route.snapshot.data['staff'] === true;
  readonly title = this.logout ? 'Sign out' : this.register ? 'Create an account' : this.staff ? 'Staff sign in' : 'Sign in';
  readonly problem = signal('');
  readonly busy = signal(false);
  displayName = '';
  phone = '';
  email = '';
  password = '';
  confirmPassword = '';

  async submit() {
    if (this.busy()) return;
    this.problem.set('');
    if (this.register && this.password !== this.confirmPassword) {
      this.problem.set('Passwords must match.');
      return;
    }
    this.busy.set(true);
    try {
      if (this.logout) {
        await this.api.write('POST', '/auth/logout', {});
        location.assign('/');
      } else if (this.register) {
        await this.api.write('POST', '/auth/register', {
          email: this.email, displayName: this.displayName, phone: this.phone,
          password: this.password, confirmPassword: this.confirmPassword
        });
        location.assign('/customer/profile');
      } else {
        const user = await this.api.write<Identity>('POST', '/auth/login', {
          email: this.email, password: this.password, staff: this.staff
        });
        location.assign(user.roles.includes('Admin') ? '/admin/dashboard'
          : user.roles.includes('Cashier') ? '/pos/orders' : '/customer/orders');
      }
    } catch (error) { this.problem.set(errorText(error)); }
    finally { this.busy.set(false); }
  }
}
