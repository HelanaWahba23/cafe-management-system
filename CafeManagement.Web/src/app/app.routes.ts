import { Routes } from '@angular/router';
import { AuthPage } from './auth-page';
import { DashboardPage, CatalogAdminPage } from './admin-pages';
import { HomePage, MissingPage } from './cafe-shell';
import { OrderComposer } from './order-composer';
import { OrderDetailPage, OrdersPage, ProfilePage } from './order-pages';

export const routes: Routes = [
  { path: 'account/login', component: AuthPage, title: 'Staff sign in | Café', data: { staff: true } },
  { path: 'account/logout', component: AuthPage, title: 'Sign out | Café', data: { logout: true } },
  { path: 'customer/login', component: AuthPage, title: 'Sign in | Café' },
  { path: 'customer/register', component: AuthPage, title: 'Create an account | Café', data: { register: true } },
  { path: 'customer/signout', component: AuthPage, title: 'Sign out | Café', data: { logout: true } },
  { path: '', component: HomePage, title: 'Café' },
  { path: 'menu', redirectTo: 'menu/pickup', pathMatch: 'full' },
  { path: 'menu/pickup', component: OrderComposer, title: 'Menu | Café', canDeactivate: [canLeaveOrder] },
  { path: 'menu/t/:code', component: OrderComposer, title: 'Table menu | Café', canDeactivate: [canLeaveOrder] },
  { path: 'orders/track', component: OrderDetailPage, title: 'Track order | Café', data: { tracking: true } },
  { path: 'customer/profile', component: ProfilePage, title: 'Profile | Café' },
  { path: 'customer/orders', component: OrdersPage, title: 'My orders | Café' },
  { path: 'customer/orders/:id', component: OrderDetailPage, title: 'Order | Café' },
  { path: 'pos/orders', component: OrdersPage, title: 'Cashier orders | Café', data: { staff: true } },
  { path: 'pos/orders/new', component: OrderComposer, title: 'Counter order | Café', data: { staff: true }, canDeactivate: [canLeaveOrder] },
  { path: 'pos/orders/:id', component: OrderDetailPage, title: 'Cashier order | Café', data: { staff: true } },
  { path: 'admin/dashboard', component: DashboardPage, title: 'Dashboard | Café' },
  { path: 'admin/categories', component: CatalogAdminPage, title: 'Categories | Café', data: { kind: 'categories' } },
  { path: 'admin/products', component: CatalogAdminPage, title: 'Products | Café', data: { kind: 'products' } },
  { path: 'admin/tables', component: CatalogAdminPage, title: 'Tables | Café', data: { kind: 'tables' } },
  { path: '**', component: MissingPage, title: 'Page unavailable | Café' }
];

function canLeaveOrder(component: OrderComposer) { return component.canLeave(); }
