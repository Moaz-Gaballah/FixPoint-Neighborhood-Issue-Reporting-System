import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { delay } from 'rxjs/operators';

export interface ContactPayload {
  name: string;
  email: string;
  subject: string;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class ContactService {
  submitContactForm(payload: ContactPayload): Observable<void> {
    // TODO: Replace with actual HTTP POST to contact API endpoint
    return of(void 0).pipe(delay(800));
  }
}
