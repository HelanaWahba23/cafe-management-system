import adminNavTemplate from './admin-nav.html';
import catalogAdminTemplate from './catalog-admin.html';
import dashboardTemplate from './dashboard.html';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api, errorText } from './cafe-api.js';
export class AdminNav {
}
Component({
    selector: 'app-admin-nav',
    imports: [RouterLink],
    template: adminNavTemplate
})(AdminNav);
export class CatalogAdminPage {
    api = inject(Api);
    kind = inject(ActivatedRoute).snapshot.data['kind'];
    title = { categories: 'Categories', products: 'Products', tables: 'Tables & QR codes' }[this.kind];
    rows = signal(null);
    categories = signal([]);
    editing = signal(null);
    problem = signal('');
    notice = signal('');
    busy = signal(false);
    name = '';
    price = '';
    categoryId = null;
    available = true;
    async ngOnInit() {
        try {
            if (this.kind === 'products')
                this.categories.set(await this.api.get('/admin/categories'));
            await this.load();
        }
        catch (error) {
            this.problem.set(errorText(error));
        }
    }
    edit(row) {
        this.editing.set(row?.id ?? null);
        this.name = row?.name ?? row?.label ?? '';
        this.price = row?.price ?? '';
        this.categoryId = row?.categoryId ?? null;
        this.available = row?.isAvailable ?? true;
    }
    async save() {
        if (this.busy())
            return;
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
        }
        catch (error) {
            this.problem.set(errorText(error));
        }
        finally {
            this.busy.set(false);
        }
    }
    async load() { this.rows.set(await this.api.get('/admin/' + this.kind)); }
}
Component({
    imports: [FormsModule, AdminNav],
    template: catalogAdminTemplate
})(CatalogAdminPage);
export class DashboardPage {
    api = inject(Api);
    report = signal(null);
    problem = signal('');
    busy = signal(false);
    from = '';
    to = '';
    ngOnInit() { void this.load(); }
    async load() {
        if (this.busy())
            return;
        this.busy.set(true);
        this.problem.set('');
        const dates = new URLSearchParams();
        if (this.from)
            dates.set('from', this.from);
        if (this.to)
            dates.set('to', this.to);
        try {
            const report = await this.api.get('/admin/reports/overview?' + dates);
            this.report.set(report);
            this.from = report.from;
            this.to = report.to;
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
    imports: [FormsModule, AdminNav],
    template: dashboardTemplate
})(DashboardPage);
