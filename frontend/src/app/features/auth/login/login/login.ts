import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService, UserRole } from '../../../../core/services/auth';

interface LoginForm {
  role: FormControl<UserRole>;
  email: FormControl<string>;
  password: FormControl<string>;
  rememberMe: FormControl<boolean>;
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.html'
})
export class LoginComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly showPassword = signal<boolean>(false);
  readonly isSubmitting = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly roles: { value: UserRole; label: string }[] = [
    { value: 'USER', label: 'User' },
    { value: 'SYSTEM_ADMIN', label: 'System Admin' },
    { value: 'OPERATOR', label: 'Operator' }
  ];

  readonly loginForm = new FormGroup<LoginForm>({
    role: new FormControl<UserRole>('USER', {
      nonNullable: true,
      validators: [Validators.required]
    }),
    email: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email]
    }),
    password: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(6)]
    }),
    rememberMe: new FormControl<boolean>(false, {
      nonNullable: true
    })
  });

  togglePasswordVisibility(): void {
    this.showPassword.update((visible) => !visible);
  }

  onSubmit(): void {
    if (this.isSubmitting()) {
      return;
    }

    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    const formValues = this.loginForm.getRawValue();

    this.authService
      .login({
        email: formValues.email.trim(),
        password: formValues.password,
        role: formValues.role,
        rememberMe: formValues.rememberMe
      })
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          void this.router.navigate(['/landing']);
        },
        error: (err: unknown) => {
          this.isSubmitting.set(false);
          const message =
            err instanceof Error && err.message
              ? err.message
              : 'Login failed. Please verify your credentials.';
          this.errorMessage.set(message);
        }
      });
  }

  onGoogleLogin(): void {
    this.authService.loginWithGoogle();
  }
}
