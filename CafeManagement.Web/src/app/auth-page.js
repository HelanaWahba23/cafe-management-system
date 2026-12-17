import authPageTemplate from './auth-page.html';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api, errorText } from './cafe-api.js';
export class AuthPage {
    api = inject(Api);
    route = inject(ActivatedRoute);
    register = this.route.snapshot.data['register'] === true;
    logout = this.route.snapshot.data['logout'] === true;
    staff = this.route.snapshot.data['staff'] === true;
    title = this.logout ? 'Sign out' : this.register ? 'Create an account' : this.staff ? 'Staff sign in' : 'Sign in';
    problem = signal('');
    busy = signal(false);
    displayName = '';
    phone = '';
    email = '';
    password = '';
    confirmPassword = '';
    async submit() {
        if (this.busy())
            return;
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
            }
            else if (this.register) {
                await this.api.write('POST', '/auth/register', {
                    email: this.email, displayName: this.displayName, phone: this.phone,
                    password: this.password, confirmPassword: this.confirmPassword
                });
                location.assign('/customer/profile');
            }
            else {
                const user = await this.api.write('POST', '/auth/login', {
                    email: this.email, password: this.password, staff: this.staff
                });
                location.assign(user.roles.includes('Admin') ? '/admin/dashboard'
                    : user.roles.includes('Cashier') ? '/pos/orders' : '/customer/orders');
            }
        }
        catch (error) {
            this.problem.set(errorText(error));
        }
        finally {
            this.busy.set(false);
        }
    }
}
Component({
    imports: [FormsModule, RouterLink],
    template: authPageTemplate
})(AuthPage);
