import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { ResetPassword } from './reset-password';

describe('ResetPassword', () => {
  let fixture: ComponentFixture<ResetPassword>;
  let httpMock: HttpTestingController;
  let component: ResetPassword;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ResetPassword],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap({ token: 'reset-token' }) } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ResetPassword);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  it('posts the token and password and displays completion', () => {
    component['form'].setValue({ password: 'new-password123' });
    component['onSubmit']();
    const request = httpMock.expectOne('http://localhost:8080/auth/reset-password');
    expect(request.request.body).toEqual({ token: 'reset-token', password: 'new-password123' });
    request.flush({ message: 'Your password has been reset. You can now log in.' });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="status"]')?.textContent)
      .toContain('Your password has been reset');
  });

  it('blocks short passwords before sending a reset request', () => {
    component['form'].setValue({ password: 'short' });
    component['onSubmit']();

    httpMock.expectNone('http://localhost:8080/auth/reset-password');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Use 8 to 72 characters.');
  });

  it('shows backend errors when a reset token has expired', () => {
    component['form'].setValue({ password: 'new-password123' });
    component['onSubmit']();
    httpMock.expectOne('http://localhost:8080/auth/reset-password').flush(
      { status: 400, detail: 'This link is invalid or has expired.' },
      { status: 400, statusText: 'Bad Request' },
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent)
      .toContain('This link is invalid or has expired.');
  });
});
