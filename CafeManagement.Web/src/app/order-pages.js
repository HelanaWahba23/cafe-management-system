import ordersPageTemplate from './orders-page.html';
import orderDetailTemplate from './order-detail.html';
import profilePageTemplate from './profile-page.html';
import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api, errorText } from './cafe-api.js';
export class OrdersPage {
    api = inject(Api);
    staff = inject(ActivatedRoute).snapshot.data['staff'] === true;
    orders = signal([]);
    queue = signal(null);
    problem = signal('');
    busy = signal(false);
    statuses = ['Submitted', 'Accepted', 'Preparing', 'Ready', 'OutForDelivery', 'Completed', 'Rejected'];
    status = '';
    orderId(order) { return 'id' in order ? order.id : order.reference; }
    ngOnInit() { void this.load(1); }
    async load(page) {
        if (this.busy())
            return;
        this.busy.set(true);
        this.problem.set('');
        try {
            if (this.staff) {
                const result = await this.api.get('/pos/orders?' + new URLSearchParams({
                    page: String(page), ...(this.status ? { status: this.status } : {})
                }));
                this.queue.set(result);
                this.orders.set(result.items);
            }
            else
                this.orders.set(await this.api.get('/customer/orders'));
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
    imports: [FormsModule, RouterLink, DatePipe],
    template: ordersPageTemplate
})(OrdersPage);
export class OrderDetailPage {
    api = inject(Api);
    route = inject(ActivatedRoute);
    staff = this.route.snapshot.data['staff'] === true;
    tracking = this.route.snapshot.data['tracking'] === true;
    id = this.route.snapshot.paramMap.get('id');
    order = signal(null);
    payment = signal(null);
    problem = signal('');
    notice = signal('');
    busy = signal(false);
    privateLink = signal('');
    staffOrder;
    paymentVersion;
    key;
    reason = '';
    cashConfirmed = false;
    ngOnInit() {
        if (this.tracking) {
            const fragment = this.route.snapshot.fragment;
            const key = fragment ? new URLSearchParams(fragment).get('key') : sessionStorage.getItem('cafe.angular.tracking');
            if (!key || !/^[A-Za-z0-9_-]{43}$/.test(key)) {
                this.problem.set('Open the private tracking link for your order.');
                return;
            }
            this.key = key;
            sessionStorage.setItem('cafe.angular.tracking', key);
            this.privateLink.set(location.origin + '/orders/track#key=' + key);
            if (fragment)
                history.replaceState(history.state, '', location.pathname);
        }
        void this.load();
    }
    get next() {
        const order = this.order();
        switch (order?.status) {
            case 'Submitted': return 'Accepted';
            case 'Accepted': return 'Preparing';
            case 'Preparing': return 'Ready';
            case 'Ready': return order.orderType === 'Delivery' ? 'OutForDelivery' : 'Completed';
            case 'OutForDelivery': return 'Completed';
            default: return null;
        }
    }
    get contacts() { return this.staffOrder; }
    get canReject() { return ['Submitted', 'Accepted'].includes(this.order()?.status ?? '') && this.payment()?.state === 'Unpaid'; }
    async load() {
        if (this.tracking && !this.key)
            return;
        await this.perform(() => this.refresh());
    }
    async change(status) {
        if (!this.staffOrder || (status === 'Rejected' && !this.reason.trim()))
            return;
        await this.perform(async () => {
            await this.api.write('POST', '/pos/orders/' + this.id + '/status', {
                status, rowVersion: this.staffOrder?.rowVersion, rejectionReason: status === 'Rejected' ? this.reason : null
            });
            this.reason = '';
            await this.refresh();
            this.notice.set('Order status updated.');
        });
    }
    async cash() {
        if (!this.cashConfirmed || !this.paymentVersion)
            return;
        await this.perform(async () => {
            await this.api.write('POST', '/pos/orders/' + this.id + '/cash', { rowVersion: this.paymentVersion });
            await this.refresh();
            this.notice.set('Cash receipt recorded.');
        });
    }
    async copy() {
        try {
            await navigator.clipboard.writeText(this.privateLink());
            this.notice.set('Private tracking link copied.');
        }
        catch {
            this.notice.set('Select the link below and copy it.');
        }
    }
    async refresh() {
        this.cashConfirmed = false;
        if (this.staff) {
            const base = '/pos/orders/' + this.id;
            const [order, payment] = await Promise.all([
                this.api.get(base), this.api.get(base + '/payment')
            ]);
            this.staffOrder = order;
            this.order.set(order);
            this.paymentVersion = payment.rowVersion;
            this.payment.set(payment.payment);
        }
        else if (this.tracking) {
            const [order, payment] = await Promise.all([
                this.api.get('/orders/tracking', this.key), this.api.get('/orders/payment', this.key)
            ]);
            this.order.set(order);
            this.payment.set(payment);
        }
        else {
            const detail = await this.api.get('/customer/orders/' + this.id);
            this.order.set({ ...detail.order, deliveryAddress: detail.deliveryAddress ?? detail.order.deliveryAddress });
            this.payment.set({ state: detail.paymentState });
        }
    }
    async perform(action) {
        if (this.busy())
            return;
        this.busy.set(true);
        this.problem.set('');
        this.notice.set('');
        try {
            await action();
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
    imports: [FormsModule, RouterLink, DatePipe],
    template: orderDetailTemplate
})(OrderDetailPage);
export class ProfilePage {
    api = inject(Api);
    profile = signal(null);
    problem = signal('');
    busy = signal(false);
    saved = signal(false);
    async ngOnInit() {
        try {
            this.profile.set(await this.api.get('/customer/profile'));
        }
        catch (error) {
            this.problem.set(errorText(error));
        }
    }
    async save(profile) {
        if (this.busy())
            return;
        this.busy.set(true);
        this.saved.set(false);
        this.problem.set('');
        try {
            await this.api.write('PUT', '/customer/profile', profile);
            this.profile.set(await this.api.get('/customer/profile'));
            this.saved.set(true);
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
    imports: [FormsModule],
    template: profilePageTemplate
})(ProfilePage);
