import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
export class Api {
    http = inject(HttpClient);
    get(path, key) {
        return firstValueFrom(this.http.get('/api' + path, { headers: this.headers(key) }));
    }
    async write(method, path, body, key) {
        const { requestToken } = await this.get('/auth/antiforgery');
        return firstValueFrom(this.http.request(method, '/api' + path, {
            body, headers: { ...this.headers(key), RequestVerificationToken: requestToken }
        }));
    }
    headers(key) {
        return key ? { Authorization: 'Bearer ' + key } : {};
    }
}
Injectable({ providedIn: 'root' })(Api);
export function errorText(error) {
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
export function attemptKey() {
    return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
        .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
