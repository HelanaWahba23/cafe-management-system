import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api, errorText } from './cafe-api';

interface Row { id: number; name?: string; label?: string; price?: string; categoryId?: number; isAvailable?: boolean }
interface Count { label: string; count: number }
interface Report {
  from: string; to: string; totalOrders: number; cashRevenue: string; cashReceiptCount: number;
  sandboxReceiptCount: number; sandboxValue: string; statuses: Count[]; origins: Count[]; fulfillment: Count[];
  dailyCash: { date: string; count: number; total: string }[];
}

@Component({
  selector: 'app-admin-nav',
  imports: [RouterLink],
  template: `<nav class="toolbar" aria-label="Admin navigation">
    <a routerLink="/admin/dashboard">Dashboard</a><a routerLink="/admin/categories">Categories</a>
    <a routerLink="/admin/products">Products</a><a routerLink="/admin/tables">Tables</a>
  </nav>`
})
export class AdminNav {}

@Component({
  imports: [FormsModule, AdminNav],
  template: `
    <section class="shell page">
      <app-admin-nav />
      <h1>{{ title }}</h1>
      @if (problem()) { <p class="notice error" role="alert">{{ problem() }}</p> }
      @if (notice()) { <p class="notice" role="status">{{ notice() }}</p> }
      @if (rows(); as list) {
        <div class="order-layout">
          <div class="record-list">
            @for (row of list; track row.id) {
              <article class="panel record">
                <div><strong>{{ row.name || row.label }}</strong>
                  @if (kind === 'products') { <span>{{ row.price }} EGP · {{ row.isAvailable ? 'Available' : 'Unavailable' }}</span> }
                </div>
                <div class="toolbar">
                  <button class="button secondary" [disabled]="busy()" (click)="edit(row)">Edit</button>
                  @if (kind === 'tables') { <a [href]="'/api/admin/tables/' + row.id + '/qr'" target="_blank" rel="noopener">View QR ↗</a> }
                </div>
              </article>
            } @empty { <p>No entries yet.</p> }
          </div>
          <form class="panel checkout" (ngSubmit)="save()">
            <h2>{{ editing() ? 'Edit entry' : 'Add entry' }}</h2>
            <fieldset [disabled]="busy()">
              <label>{{ kind === 'tables' ? 'Table label' : 'Name' }}
                <input name="name" [(ngModel)]="name" required maxlength="120">
              </label>
              @if (kind === 'products') {
                <label>Category <select name="category" [(ngModel)]="categoryId" required>
                  <option [ngValue]="null">Choose a category</option>
                  @for (category of categories(); track category.id) { <option [ngValue]="category.id">{{ category.name }}</option> }
                </select></label>
                <label>Price in EGP <input name="price" [(ngModel)]="price" inputmode="decimal" required></label>
                <label class="check"><input type="checkbox" name="available" [(ngModel)]="available"> Available</label>
              }
              <div class="toolbar">
                <button class="button" [disabled]="!name.trim()">Save</button>
                @if (editing()) { <button type="button" class="button secondary" (click)="edit()">Cancel</button> }
              </div>
            </fieldset>
          </form>
        </div>
      } @else if (!problem()) { <p role="status">Loading entries…</p> }
    </section>
  `
})
export class CatalogAdminPage implements OnInit {
  private api = inject(Api);
  readonly kind = inject(ActivatedRoute).snapshot.data['kind'] as 'categories' | 'products' | 'tables';
  readonly title = { categories: 'Categories', products: 'Products', tables: 'Tables & QR codes' }[this.kind];
  readonly rows = signal<Row[] | null>(null);
  readonly categories = signal<Row[]>([]);
  readonly editing = signal<number | null>(null);
  readonly problem = signal('');
  readonly notice = signal('');
  readonly busy = signal(false);
  name = '';
  price = '';
  categoryId: number | null = null;
  available = true;

  async ngOnInit() {
    try {
      if (this.kind === 'products') this.categories.set(await this.api.get<Row[]>('/admin/categories'));
      await this.load();
    } catch (error) { this.problem.set(errorText(error)); }
  }

  edit(row?: Row) {
    this.editing.set(row?.id ?? null);
    this.name = row?.name ?? row?.label ?? '';
    this.price = row?.price ?? '';
    this.categoryId = row?.categoryId ?? null;
    this.available = row?.isAvailable ?? true;
  }

  async save() {
    if (this.busy()) return;
    this.busy.set(true);
    this.notice.set('');
    this.problem.set('');
    const id = this.editing();
    const body = this.kind === 'tables' ? { label: this.name }
      : this.kind === 'products' ? { name: this.name, price: this.price, categoryId: this.categoryId, isAvailable: this.available }
      : { name: this.name };
    try {
      await this.api.write(id === null ? 'POST' : 'PUT', '/admin/' + this.kind + (id === null ? '' : '/' + id), body);
      this.edit();
      await this.load();
      this.notice.set('Saved.');
    } catch (error) { this.problem.set(errorText(error)); }
    finally { this.busy.set(false); }
  }

  private async load() { this.rows.set(await this.api.get<Row[]>('/admin/' + this.kind)); }
}

@Component({
  imports: [FormsModule, AdminNav],
  template: `
    <section class="shell page">
      <app-admin-nav /><h1>Dashboard</h1>
      <form class="toolbar" (ngSubmit)="load()">
        <label>From (UTC) <input type="date" name="from" [(ngModel)]="from"></label>
        <label>To (UTC) <input type="date" name="to" [(ngModel)]="to"></label>
        <button class="button" [disabled]="busy()">Apply dates</button>
      </form>
      @if (problem()) { <p class="notice error" role="alert">{{ problem() }}</p> }
      @if (report(); as value) {
        <div class="product-grid summary">
          <article class="panel"><h2>Orders</h2><strong>{{ value.totalOrders }}</strong></article>
          <article class="panel"><h2>Cash revenue</h2><strong>{{ value.cashRevenue }} EGP</strong><p>{{ value.cashReceiptCount }} receipts</p></article>
          <article class="panel"><h2>Sandbox tests</h2><strong>{{ value.sandboxValue }} EGP</strong><p>{{ value.sandboxReceiptCount }} test receipts</p></article>
        </div>
        <div class="product-grid">
          @for (group of [{ title: 'Status', rows: value.statuses }, { title: 'Fulfillment', rows: value.fulfillment }, { title: 'Origin', rows: value.origins }]; track group.title) {
            <article class="panel"><h2>{{ group.title }}</h2>
              @for (row of group.rows; track row.label) { <p class="line"><span>{{ row.label }}</span><strong>{{ row.count }}</strong></p> }
            </article>
          }
        </div>
        <article class="panel">
          <h2>Daily cash receipts (UTC)</h2>
          @for (day of value.dailyCash; track day.date) {
            <p class="line"><span>{{ day.date }} · {{ day.count }} receipts</span><strong>{{ day.total }} EGP</strong></p>
          } @empty { <p>No cash receipts in this period.</p> }
        </article>
      } @else if (busy()) { <p role="status">Loading report…</p> }
    </section>
  `
})
export class DashboardPage implements OnInit {
  private api = inject(Api);
  readonly report = signal<Report | null>(null);
  readonly problem = signal('');
  readonly busy = signal(false);
  from = '';
  to = '';

  ngOnInit() { void this.load(); }
  async load() {
    if (this.busy()) return;
    this.busy.set(true);
    this.problem.set('');
    const dates = new URLSearchParams();
    if (this.from) dates.set('from', this.from);
    if (this.to) dates.set('to', this.to);
    try {
      const report = await this.api.get<Report>('/admin/reports/overview?' + dates);
      this.report.set(report);
      this.from = report.from;
      this.to = report.to;
    } catch (error) { this.problem.set(errorText(error)); }
    finally { this.busy.set(false); }
  }
}
