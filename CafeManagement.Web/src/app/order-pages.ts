import { Component, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api, errorText, Order, Payment, Profile } from './cafe-api';

interface StaffOrder extends Order { id: number; rowVersion: string; customerName?: string; customerPhone?: string }
interface Queue { items: StaffOrder[]; totalCount: number; page: number; pageSize: number }
interface StaffPayment { payment: Payment; rowVersion: string }

@Component({
  imports: [FormsModule, RouterLink, DatePipe],
  template: `
    <section class="shell page">
      <div class="page-heading"><h1>{{ staff ? 'Order queue' : 'My orders' }}</h1>
        @if (staff) { <a class="button" routerLink="/pos/orders/new">New counter order</a> }
      </div>
      @if (staff) {
        <form class="toolbar" (ngSubmit)="load(1)">
          <label>Status <select name="status" [(ngModel)]="status"><option value="">All statuses</option>
            @for (option of statuses; track option) { <option>{{ option }}</option> }
          </select></label><button class="button secondary" [disabled]="busy()">Apply filter</button>
        </form>
      }
      @if (problem()) { <p class="notice error" role="alert">{{ problem() }}</p> }
      @if (busy()) { <p role="status">Loading orders…</p> }
      <div class="record-list">
        @for (order of orders(); track order.reference) {
          <a class="panel record" [routerLink]="[staff ? '/pos/orders' : '/customer/orders', orderId(order)]">
            <div><strong>{{ order.tableLabel || order.orderType }}</strong><span>{{ order.createdAtUtc | date:'medium' }}</span></div>
            <div><strong>{{ order.status }}</strong><span>{{ order.total }} EGP</span></div>
          </a>
        } @empty { @if (!problem() && !busy()) { <p>No orders found.</p> } }
      </div>
      @if (queue(); as result) {
        <div class="toolbar pagination">
          <button class="button secondary" [disabled]="busy() || result.page <= 1" (click)="load(result.page - 1)">Previous</button>
          <span>Page {{ result.page }}</span>
          <button class="button secondary" [disabled]="busy() || result.page * result.pageSize >= result.totalCount" (click)="load(result.page + 1)">Next</button>
        </div>
      }
    </section>
  `
})
export class OrdersPage implements OnInit {
  private api = inject(Api);
  readonly staff = inject(ActivatedRoute).snapshot.data['staff'] === true;
  readonly orders = signal<(Order | StaffOrder)[]>([]);
  readonly queue = signal<Queue | null>(null);
  readonly problem = signal('');
  readonly busy = signal(false);
  readonly statuses = ['Submitted', 'Accepted', 'Preparing', 'Ready', 'OutForDelivery', 'Completed', 'Rejected'];
  status = '';

  orderId(order: Order | StaffOrder) { return 'id' in order ? order.id : order.reference; }

  ngOnInit() { void this.load(1); }
  async load(page: number) {
    if (this.busy()) return;
    this.busy.set(true);
    this.problem.set('');
    try {
      if (this.staff) {
        const result = await this.api.get<Queue>('/pos/orders?' + new URLSearchParams({
          page: String(page), ...(this.status ? { status: this.status } : {})
        }));
        this.queue.set(result);
        this.orders.set(result.items);
      } else this.orders.set(await this.api.get<Order[]>('/customer/orders'));
    } catch (error) { this.problem.set(errorText(error)); }
    finally { this.busy.set(false); }
  }
}

@Component({
  imports: [FormsModule, RouterLink, DatePipe],
  templateUrl: './order-detail.html'
})
export class OrderDetailPage implements OnInit {
  private api = inject(Api);
  private route = inject(ActivatedRoute);
  readonly staff = this.route.snapshot.data['staff'] === true;
  readonly tracking = this.route.snapshot.data['tracking'] === true;
  readonly id = this.route.snapshot.paramMap.get('id');
  readonly order = signal<Order | null>(null);
  readonly payment = signal<Payment | null>(null);
  readonly problem = signal('');
  readonly notice = signal('');
  readonly busy = signal(false);
  readonly privateLink = signal('');
  private staffOrder?: StaffOrder;
  private paymentVersion?: string;
  private key?: string;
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
      if (fragment) history.replaceState(history.state, '', location.pathname);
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
    if (this.tracking && !this.key) return;
    await this.perform(() => this.refresh());
  }

  async change(status: string) {
    if (!this.staffOrder || (status === 'Rejected' && !this.reason.trim())) return;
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
    if (!this.cashConfirmed || !this.paymentVersion) return;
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
    } catch { this.notice.set('Select the link below and copy it.'); }
  }

  private async refresh() {
    this.cashConfirmed = false;
    if (this.staff) {
      const base = '/pos/orders/' + this.id;
      const [order, payment] = await Promise.all([
        this.api.get<StaffOrder>(base), this.api.get<StaffPayment>(base + '/payment')
      ]);
      this.staffOrder = order;
      this.order.set(order);
      this.paymentVersion = payment.rowVersion;
      this.payment.set(payment.payment);
    } else if (this.tracking) {
      const [order, payment] = await Promise.all([
        this.api.get<Order>('/orders/tracking', this.key), this.api.get<Payment>('/orders/payment', this.key)
      ]);
      this.order.set(order);
      this.payment.set(payment);
    } else {
      const detail = await this.api.get<{ order: Order; deliveryAddress?: string; paymentState: string }>('/customer/orders/' + this.id);
      this.order.set({ ...detail.order, deliveryAddress: detail.deliveryAddress ?? detail.order.deliveryAddress });
      this.payment.set({ state: detail.paymentState });
    }
  }

  private async perform(action: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.problem.set('');
    this.notice.set('');
    try { await action(); }
    catch (error) { this.problem.set(errorText(error)); }
    finally { this.busy.set(false); }
  }
}

@Component({
  imports: [FormsModule],
  template: `
    <section class="shell page narrow">
      <h1>My profile</h1>
      @if (problem()) { <p class="notice error" role="alert">{{ problem() }}</p> }
      @if (saved()) { <p class="notice" role="status">Profile saved.</p> }
      @if (profile(); as value) {
        <form class="panel" (ngSubmit)="save(value)">
          <fieldset [disabled]="busy()">
            <label>Full name <input name="name" [(ngModel)]="value.displayName" required maxlength="120" autocomplete="name"></label>
            <label>Phone <input name="phone" [(ngModel)]="value.phone" required maxlength="40" autocomplete="tel"></label>
            <label>Saved delivery address <textarea name="address" [(ngModel)]="value.address" maxlength="500" autocomplete="street-address"></textarea></label>
            <button class="button">Save profile</button>
          </fieldset>
        </form>
      } @else if (!problem()) { <p role="status">Loading profile…</p> }
    </section>
  `
})
export class ProfilePage implements OnInit {
  private api = inject(Api);
  readonly profile = signal<Profile | null>(null);
  readonly problem = signal('');
  readonly busy = signal(false);
  readonly saved = signal(false);

  async ngOnInit() {
    try { this.profile.set(await this.api.get<Profile>('/customer/profile')); }
    catch (error) { this.problem.set(errorText(error)); }
  }

  async save(profile: Profile) {
    if (this.busy()) return;
    this.busy.set(true);
    this.saved.set(false);
    this.problem.set('');
    try {
      await this.api.write('PUT', '/customer/profile', profile);
      this.profile.set(await this.api.get<Profile>('/customer/profile'));
      this.saved.set(true);
    } catch (error) { this.problem.set(errorText(error)); }
    finally { this.busy.set(false); }
  }
}
