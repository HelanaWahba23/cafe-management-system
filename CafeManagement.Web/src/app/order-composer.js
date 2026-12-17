import orderComposerTemplate from './order-composer.html';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { Api, attemptKey, errorText } from './cafe-api.js';
export class OrderComposer {
    api = inject(Api);
    route = inject(ActivatedRoute);
    router = inject(Router);
    staff = this.route.snapshot.data['staff'] === true;
    code = this.route.snapshot.paramMap.get('code');
    categories = signal(null);
    tables = signal([]);
    table = signal(undefined);
    problem = signal('');
    busy = signal(false);
    review = signal(null);
    quantities = signal({});
    unresolved = signal(false);
    orderType = this.code ? 'DineIn' : 'Pickup';
    tableCode = '';
    name = '';
    phone = '';
    address = '';
    addressConfirmed = false;
    key = attemptKey();
    get pendingKey() { return this.staff ? 'cafe.angular.counter' : 'cafe.angular.guest'; }
    async ngOnInit() {
        try {
            const pending = sessionStorage.getItem(this.pendingKey);
            if (pending && !this.staff) {
                try {
                    await this.api.get('/orders/tracking', pending);
                    sessionStorage.removeItem(this.pendingKey);
                    await this.router.navigate(['/orders/track'], { fragment: 'key=' + pending });
                    return;
                }
                catch (error) {
                    if (!(error instanceof HttpErrorResponse) || error.status !== 404)
                        throw error;
                }
            }
            // Keep the same attempt after reload until the operator resolves it.
            this.key = pending ?? this.key;
            this.unresolved.set(!!pending);
            if (this.staff) {
                const [catalog, tables] = await Promise.all([
                    this.api.get('/pos/catalog'), this.api.get('/pos/tables')
                ]);
                this.categories.set(catalog.categories.map(category => ({
                    ...category, products: category.products.map(product => ({ ...product, price: Number(product.price).toFixed(2) }))
                })));
                this.tables.set(tables);
            }
            else {
                const menu = await this.api.get(this.code ? '/menu/tables/' + encodeURIComponent(this.code) : '/menu/pickup');
                this.categories.set(menu.categories);
                this.table.set(menu.table);
                this.tableCode = menu.table?.publicCode ?? '';
                const profile = await this.api.get('/customer/profile').catch(() => null);
                if (profile && !this.name && !this.phone && !this.address) {
                    this.name = profile.displayName;
                    this.phone = profile.phone;
                    this.address = profile.address;
                }
            }
        }
        catch (error) {
            this.problem.set(errorText(error));
        }
    }
    get selected() {
        const quantities = this.quantities();
        return (this.categories() ?? []).flatMap(category => category.products)
            .filter(product => quantities[product.id] > 0)
            .map(product => ({ ...product, quantity: quantities[product.id] }));
    }
    get estimate() {
        return (this.selected.reduce((sum, item) => sum + Math.round(Number(item.price) * 100) * item.quantity, 0) / 100).toFixed(2);
    }
    change(product, amount) {
        this.quantities.update(values => ({ ...values, [product.id]: Math.max(0, (values[product.id] || 0) + amount) }));
        this.invalidate();
    }
    invalidate() { this.review.set(null); this.problem.set(''); }
    beforeUnload(event) {
        if (this.selected.length)
            event.preventDefault();
    }
    canLeave() {
        return this.selected.length === 0 || window.confirm('Leave this order and clear your cart?');
    }
    async submit() {
        if (this.busy() || !this.selected.length)
            return;
        this.busy.set(true);
        this.problem.set('');
        const review = this.review();
        const draft = {
            orderType: this.orderType, tablePublicCode: this.orderType === 'DineIn' ? this.tableCode : null,
            customerName: this.name, customerPhone: this.phone,
            items: this.selected.map(item => ({ productId: item.id, quantity: item.quantity }))
        };
        const reviewedPrices = review?.items.map(({ productId, unitPrice }) => ({ productId, unitPrice })) ?? [];
        const path = this.staff ? '/pos/orders' : '/orders';
        const guestDraft = { ...draft, deliveryAddress: this.orderType === 'Delivery' ? this.address : null,
            addressConfirmed: this.orderType === 'Delivery' && this.addressConfirmed };
        const payload = this.staff ? { ...draft, attemptKey: this.key, reviewedPrices }
            : review ? { draft: guestDraft, reviewedPrices } : guestDraft;
        try {
            if (!review) {
                this.review.set(await this.api.write('POST', path + '/review', payload, this.staff ? undefined : this.key));
                return;
            }
            sessionStorage.setItem(this.pendingKey, this.key);
            const result = await this.api.write('POST', path, payload, this.staff ? undefined : this.key);
            sessionStorage.removeItem(this.pendingKey);
            this.quantities.set({});
            if (this.staff)
                await this.router.navigate(['/pos/orders', result.id]);
            else
                await this.router.navigate(['/orders/track'], { fragment: 'key=' + this.key });
        }
        catch (error) {
            if (error instanceof HttpErrorResponse && error.error?.errorCode === 'price_changed' && error.error.review) {
                this.review.set(error.error.review);
            }
            if (review && !(error instanceof HttpErrorResponse && [400, 401, 403, 409].includes(error.status))) {
                this.unresolved.set(true);
            }
            this.problem.set(errorText(error));
        }
        finally {
            this.busy.set(false);
        }
    }
}
Component({
    imports: [FormsModule, RouterLink],
    host: { '(window:beforeunload)': 'beforeUnload($event)' },
    template: orderComposerTemplate
})(OrderComposer);
