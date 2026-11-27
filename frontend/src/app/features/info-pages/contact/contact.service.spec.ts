import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { ContactService, ContactPayload } from './contact.service';

describe('ContactService', () => {
  let service: ContactService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ContactService, provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(ContactService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should POST to /api/contact with the given payload', () => {
    const payload: ContactPayload = {
      name: 'Ahmed Sayed',
      email: 'ahmed@example.com',
      subject: 'Street light issue',
      message: 'The light near my house has been out for a week.'
    };

    let resolved = false;
    service.submitContactForm(payload).subscribe(() => { resolved = true; });

    const req = httpTesting.expectOne((r) => r.url.includes('/api/contact') && r.method === 'POST');
    expect(req.request.body).toEqual(payload);
    req.flush(null, { status: 201, statusText: 'Created' });

    expect(resolved).toBe(true);
  });

  it('should propagate HTTP errors to the caller', () => {
    const payload: ContactPayload = {
      name: 'x',
      email: 'bad',
      subject: 'x',
      message: 'x'
    };

    let errorCaught = false;
    service.submitContactForm(payload).subscribe({
      error: () => { errorCaught = true; }
    });

    const req = httpTesting.expectOne((r) => r.url.includes('/api/contact'));
    req.flush({ message: 'Validation failed' }, { status: 400, statusText: 'Bad Request' });

    expect(errorCaught).toBe(true);
  });
});
