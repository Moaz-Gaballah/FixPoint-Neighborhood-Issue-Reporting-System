import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_ORIGIN } from '../../../core/config/api.config';

export interface ContactPayload {
  name: string;
  email: string;
  subject: string;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class ContactService {
  private readonly http = inject(HttpClient);

  submitContactForm(payload: ContactPayload): Observable<void> {
    return this.http.post<void>(`${API_ORIGIN}/api/contact`, payload);
  }
}
