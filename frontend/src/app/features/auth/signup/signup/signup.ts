import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, PASSWORD_PATTERN } from '../../../../core/auth/password-policy';
import { AuthService } from '../../../../core/services/auth';

interface SignupForm {
  fullName: FormControl<string>;
  email: FormControl<string>;
  phoneNumber: FormControl<string>;
  governorate: FormControl<string>;
  password: FormControl<string>;
  acceptTerms: FormControl<boolean>;
}

const PHONE_NUMBER = /^\d{11}$/;

@Component({
  selector: 'app-signup',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './signup.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Signup {
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly showPassword = signal(false);
  protected readonly isSubmitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly registeredEmail = signal<string | null>(null);
  protected readonly isResendingVerification = signal(false);
  protected readonly verificationResent = signal(false);
  protected readonly governorates = [
    'Cairo',
    'Alexandria',
    'Port Said',
    'Suez',
    'Damietta',
    'Dakahlia',
    'Sharqia',
    'Qalyubia',
    'Kafr El Sheikh',
    'Gharbia',
    'Monufia',
    'Beheira',
    'Ismailia',
    'Giza',
    'Beni Suef',
    'Fayoum',
    'Minya',
    'Assiut',
    'Sohag',
    'Qena',
    'Aswan',
    'Luxor',
    'Red Sea',
    'New Valley',
    'Matrouh',
    'North Sinai',
    'South Sinai',
  ] as const;

  protected readonly form = new FormGroup<SignupForm>({
    fullName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    phoneNumber: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(PHONE_NUMBER)],
    }),
    governorate: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.minLength(PASSWORD_MIN_LENGTH),
        Validators.maxLength(PASSWORD_MAX_LENGTH),
        Validators.pattern(PASSWORD_PATTERN),
      ],
    }),
    acceptTerms: new FormControl(false, {
      nonNullable: true,
      validators: [Validators.requiredTrue],
    }),
  });

  protected togglePasswordVisibility(): void {
    this.showPassword.update((visible) => !visible);
  }

  protected onSubmit(): void {
    if (this.isSubmitting()) {
      return;
    }

    const emailControl = this.form.controls.email;
    emailControl.setValue(emailControl.value.trim());

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { fullName, email, phoneNumber, governorate, password } = this.form.getRawValue();

    this.errorMessage.set(null);
    this.isSubmitting.set(true);

    this.auth
      .register({
        fullName: fullName.trim(),
        email: email.trim(),
        phoneNumber: phoneNumber.trim(),
        governorate,
        password,
      })
      .pipe(
        finalize(() => this.isSubmitting.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => this.registeredEmail.set(email.trim()),
        error: (error: unknown) => this.errorMessage.set(this.toMessage(error)),
      });
  }

  protected resendVerification(): void {
    const email = this.registeredEmail();
    if (!email || this.isResendingVerification()) {
      return;
    }

    this.errorMessage.set(null);
    this.isResendingVerification.set(true);
    this.auth
      .resendVerification(email)
      .pipe(
        finalize(() => this.isResendingVerification.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => this.verificationResent.set(true),
        error: (error: unknown) => this.errorMessage.set(this.toMessage(error)),
      });
  }

  protected onGoogleSignup(): void {
    this.auth.loginWithGoogle();
  }

  private toMessage(error: unknown): string {
    if (error instanceof Error && error.message) {
      return error.message;
    }
    if (error instanceof HttpErrorResponse) {
      const detail = error.error?.detail || error.error?.message;
      if (typeof detail === 'string' && detail.trim()) {
        return detail;
      }
    }
    return 'We couldn’t create your account. Please try again.';
  }
}
