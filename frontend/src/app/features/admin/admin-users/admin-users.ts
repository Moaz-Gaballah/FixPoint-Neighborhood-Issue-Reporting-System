import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import {
  AdminService,
  StaffRoleOption,
  StaffUserAccount
} from '../../../core/services/admin.service';
import { StaffHeaderComponent } from '../../../shared/components/staff-header/staff-header';

interface CreateStaffForm {
  fullName: FormControl<string>;
  email: FormControl<string>;
  role: FormControl<StaffRoleOption>;
  phone: FormControl<string>;
  governorate: FormControl<string>;
  password: FormControl<string>;
}

const PHONE_PATTERN = /^\+?[0-9 ()-]{7,20}$/;

const EGYPT_GOVERNORATES = [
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
  'South Sinai'
] as const;

interface RoleCapability {
  role: string;
  badgeClass: string;
  summary: string;
  permissions: readonly string[];
}

@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [ReactiveFormsModule, StaffHeaderComponent],
  templateUrl: './admin-users.html',
  host: {
    '(document:keydown.escape)': 'closeModal()'
  }
})
export class AdminUsersComponent {
  private readonly adminService = inject(AdminService);
  private readonly destroyRef = inject(DestroyRef);

  readonly governorates = EGYPT_GOVERNORATES;

  readonly createdAccounts = signal<StaffUserAccount[]>([]);
  readonly modalOpen = signal<boolean>(false);
  readonly showPassword = signal<boolean>(false);
  readonly submitting = signal<boolean>(false);
  readonly modalError = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);

  readonly roleMatrix: readonly RoleCapability[] = [
    {
      role: 'Resident',
      badgeClass: 'border border-border bg-surface-muted text-ink-secondary',
      summary: 'Public neighbourhood members reporting and supporting local issues.',
      permissions: [
        'Submit new reports with photos and map pins',
        'Track personal reports through status updates',
        'Support public neighbourhood issues with +1 upvotes',
        'Cannot open staff queues or admin configuration'
      ]
    },
    {
      role: 'City employee',
      badgeClass: 'border border-info-border bg-info-bg text-info',
      summary: 'Municipal field and triage staff reviewing the live city queue.',
      permissions: [
        'View all public and private resident reports in the queue',
        'Inspect full reports, photos, coordinates, and map pins',
        'Filter and sort issues by community upvote priority',
        'Cannot modify issue types or create staff accounts'
      ]
    },
    {
      role: 'Government admin',
      badgeClass: 'border border-primary-border bg-primary-tint text-primary',
      summary: 'City administrators managing categories, staff accounts, and resident inbox.',
      permissions: [
        'Everything city employees can access, plus status transitions',
        'Create, edit, deactivate, and reactivate issue types',
        'Provision verified city employee and admin accounts',
        'Review and resolve resident contact inbox messages'
      ]
    }
  ];

  readonly form = new FormGroup<CreateStaffForm>({
    fullName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(255)]
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, Validators.maxLength(255)]
    }),
    role: new FormControl<StaffRoleOption>('EMPLOYEE', {
      nonNullable: true,
      validators: [Validators.required]
    }),
    phone: new FormControl('', {
      nonNullable: true,
      validators: [Validators.pattern(PHONE_PATTERN)]
    }),
    governorate: new FormControl('', { nonNullable: true }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(8), Validators.maxLength(72)]
    })
  });

  openModal(): void {
    this.modalError.set(null);
    this.showPassword.set(false);
    this.form.reset({
      fullName: '',
      email: '',
      role: 'EMPLOYEE',
      phone: '',
      governorate: '',
      password: ''
    });
    this.modalOpen.set(true);
  }

  closeModal(): void {
    if (this.submitting()) {
      return;
    }
    this.modalOpen.set(false);
    this.modalError.set(null);
  }

  togglePasswordVisibility(): void {
    this.showPassword.update((v) => !v);
  }

  submit(): void {
    if (this.submitting()) {
      return;
    }

    this.form.controls.fullName.setValue(this.form.controls.fullName.value.trim());
    this.form.controls.email.setValue(this.form.controls.email.value.trim());
    this.form.controls.phone.setValue(this.form.controls.phone.value.trim());

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    this.submitting.set(true);
    this.modalError.set(null);
    this.successMessage.set(null);

    this.adminService
      .createStaffAccount({
        fullName: raw.fullName,
        email: raw.email,
        password: raw.password,
        phone: raw.phone || null,
        governorate: raw.governorate || null,
        role: raw.role
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.submitting.set(false))
      )
      .subscribe({
        next: (account) => {
          this.createdAccounts.update((list) => [account, ...list]);
          this.successMessage.set(
            `Created ${account.role === 'ADMIN' ? 'Government admin' : 'City employee'} account for ${account.fullName} (${account.email}).`
          );
          this.modalOpen.set(false);
        },
        error: (err: unknown) => {
          this.modalError.set(
            err instanceof Error ? err.message : 'Unable to create staff account.'
          );
        }
      });
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closeModal();
    }
  }
}
