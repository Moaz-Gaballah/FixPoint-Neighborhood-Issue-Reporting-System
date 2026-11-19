import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { VerifyEmail } from './verify-email';

describe('VerifyEmail', () => {
  let fixture: ComponentFixture<VerifyEmail>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VerifyEmail],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap({ token: 'verify-token' }) } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(VerifyEmail);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  it('posts the link token and displays the successful verification message', () => {
    const request = httpMock.expectOne('http://localhost:8080/auth/verify-email');
    expect(request.request.body).toEqual({ token: 'verify-token' });
    request.flush({ message: 'Your email has been verified. You can now log in.' });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="status"]')?.textContent)
      .toContain('Your email has been verified');
  });

  it('displays expired-link errors from the backend', () => {
    const request = httpMock.expectOne('http://localhost:8080/auth/verify-email');
    request.flush(
      { status: 400, detail: 'This link is invalid or has expired.' },
      { status: 400, statusText: 'Bad Request' },
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent)
      .toContain('This link is invalid or has expired.');
  });
});
