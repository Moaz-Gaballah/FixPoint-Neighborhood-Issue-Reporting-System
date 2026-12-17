import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { ErrorStateComponent } from './error-state';

describe('ErrorStateComponent', () => {
  let fixture: ComponentFixture<ErrorStateComponent>;
  let component: ErrorStateComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ErrorStateComponent],
      providers: [provideRouter([])]
    }).compileComponents();

    fixture = TestBed.createComponent(ErrorStateComponent);
    component = fixture.componentInstance;
  });

  it('renders meaningful copy and sign-in action for HTTP 401', () => {
    fixture.componentRef.setInput('statusCode', 401);
    fixture.componentRef.setInput('returnUrl', '/dashboard/reports');
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('401');
    expect(text).toContain('Please sign in again');
    expect(text).toContain('Sign in again');
    expect(component.loginQueryParams()).toEqual({ returnUrl: '/dashboard/reports' });
  });

  it('renders offline state for status code 0 and emits retry', () => {
    fixture.componentRef.setInput('statusCode', 0);
    fixture.detectChanges();

    const retrySpy = vi.fn();
    component.retry.subscribe(retrySpy);

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('OFFLINE');
    expect(text).toContain('Unable to reach Fixpoint');

    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    button.click();
    expect(retrySpy).toHaveBeenCalledTimes(1);
  });

  it('allows overriding title and message while keeping error code badge', () => {
    fixture.componentRef.setInput('statusCode', 503);
    fixture.componentRef.setInput('title', 'Scheduled maintenance');
    fixture.componentRef.setInput('message', 'Back in 10 minutes.');
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('503');
    expect(text).toContain('Scheduled maintenance');
    expect(text).toContain('Back in 10 minutes.');
  });
});
