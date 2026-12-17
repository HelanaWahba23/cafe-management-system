import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);

  get<T>(path: string, key?: string) {
    return firstValueFrom(this.http.get<T>('/api' + path, { headers: this.headers(key) }));
  }

  async write<T>(method: 'POST' | 'PUT', path: string, body: unknown, key?: string) {
    const { requestToken } = await this.get<{ requestToken: string }>('/auth/antiforgery');
    return firstValueFrom(this.http.request<T>(method, '/api' + path, {
      body, headers: { ...this.headers(key), RequestVerificationToken: requestToken }
    }));
  }

  private headers(key?: string): Record<string, string> {
    return key ? { Authorization: 'Bearer ' + key } : {};
  }
}

export function errorText(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const errors = Object.values(error.error?.errors ?? {}).flat().join(' ');
    return errors || error.error?.detail || error.error?.message ||
      (error.status === 401 ? 'Please sign in to continue.' :
       error.status === 403 ? 'Your account does not have access to this page.' :
       error.status === 404 ? 'We could not find that page or order.' :
       'The request could not be completed. Please try again.');
  }
  return 'Something went wrong. Please try again.';
}

export function attemptKey(): string {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export interface Product { id: number; name: string; price: string }
export interface Category { id: number; name: string; products: Product[] }
export interface Table { publicCode: string; label: string }
export interface Menu { categories: Category[]; table?: Table }
export interface Line { productName: string; quantity: number; unitPrice: string; lineTotal: string }
export interface Review { items: (Line & { productId: number })[]; total: string }
export interface Order {
  reference: string; orderType: string; tableLabel?: string; items: Line[];
  total: string; status: string; createdAtUtc: string; rejectionReason?: string;
  deliveryAddress?: string;
}
export interface Payment { state: string; method?: string; recordedAtUtc?: string }
export interface Profile { displayName: string; phone: string; address: string; rowVersion: string }
export interface Identity { email: string; roles: string[] }
