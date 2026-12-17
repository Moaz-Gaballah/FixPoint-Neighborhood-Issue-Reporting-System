import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize, forkJoin } from 'rxjs';
import { AdminService } from '../../../core/services/admin.service';
import {
  EmployeeReportsService,
  ProblemTypeItem
} from '../../../core/services/employee-reports.service';
import { StaffHeaderComponent } from '../../../shared/components/staff-header/staff-header';
import { ErrorStateComponent } from '../../../shared/components/error-state/error-state';

type ActiveFilter = 'all' | 'active' | 'inactive';

interface ProblemTypeForm {
  name: FormControl<string>;
  slug: FormControl<string>;
  description: FormControl<string>;
  icon: FormControl<string>;
  isActive: FormControl<boolean>;
}

const SLUG_PATTERN = /^[a-z0-9_]+$/;

export const ICON_CHOICES: readonly { value: string; label: string }[] = [
  { value: 'alert-triangle', label: 'Road hazard / Pothole' },
  { value: 'lightbulb', label: 'Streetlight' },
  { value: 'trash-2', label: 'Garbage / Bins' },
  { value: 'dumpster', label: 'Illegal dumping' },
  { value: 'droplet', label: 'Water leak' },
  { value: 'waves', label: 'Sewage overflow' },
  { value: 'footprints', label: 'Sidewalk / Walkway' },
  { value: 'traffic-cone', label: 'Traffic signal' },
  { value: 'signpost', label: 'Road sign' },
  { value: 'trees', label: 'Tree / Greenery' },
  { value: 'filter', label: 'Storm drain' },
  { value: 'cloud-rain', label: 'Road flooding' },
  { value: 'spray-can', label: 'Graffiti / Vandalism' },
  { value: 'armchair', label: 'Bench / Playground' },
  { value: 'paw-print', label: 'Animals' },
  { value: 'volume-2', label: 'Noise' },
  { value: 'car', label: 'Vehicle' },
  { value: 'zap', label: 'Electrical hazard' },
  { value: 'circle-alert', label: 'Open manhole / Safety' },
  { value: 'flame', label: 'Smoke / Burning waste' },
  { value: 'help-circle', label: 'General / Other' }
] as const;

@Component({
  selector: 'app-admin-issue-types',
  standalone: true,
  imports: [FormsModule, ReactiveFormsModule, StaffHeaderComponent, ErrorStateComponent],
  templateUrl: './admin-issue-types.html',
  host: {
    '(document:keydown.escape)': 'closeModal()'
  }
})
export class AdminIssueTypesComponent implements OnInit {
  private readonly adminService = inject(AdminService);
  private readonly reportsService = inject(EmployeeReportsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly problemTypes = signal<ProblemTypeItem[]>([]);
  readonly reportCountsBySlug = signal<Record<string, number>>({});
  readonly loading = signal<boolean>(true);
  readonly errorMessage = signal<string | null>(null);
  readonly actionFeedback = signal<{ type: 'success' | 'error'; message: string } | null>(null);

  readonly searchQuery = signal<string>('');
  readonly statusFilter = signal<ActiveFilter>('all');

  readonly modalOpen = signal<boolean>(false);
  readonly editingItem = signal<ProblemTypeItem | null>(null);
  readonly savingModal = signal<boolean>(false);
  readonly modalError = signal<string | null>(null);
  readonly togglingId = signal<number | null>(null);

  private slugManuallyEdited = false;

  readonly form = new FormGroup<ProblemTypeForm>({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(150)]
    }),
    slug: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100), Validators.pattern(SLUG_PATTERN)]
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(1000)]
    }),
    icon: new FormControl('help-circle', {
      nonNullable: true,
      validators: [Validators.maxLength(100)]
    }),
    isActive: new FormControl(true, { nonNullable: true })
  });

  readonly iconChoices = computed(() => {
    const currentIcon = this.editingItem()?.icon?.trim();
    if (currentIcon && !ICON_CHOICES.some((c) => c.value === currentIcon)) {
      return [{ value: currentIcon, label: currentIcon }, ...ICON_CHOICES];
    }
    return ICON_CHOICES;
  });

  readonly filteredTypes = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const filter = this.statusFilter();

    return this.problemTypes().filter((item) => {
      if (filter === 'active' && !item.isActive) {
        return false;
      }
      if (filter === 'inactive' && item.isActive) {
        return false;
      }
      if (query) {
        const text = `${item.name} ${item.slug} ${item.description ?? ''}`.toLowerCase();
        if (!text.includes(query)) {
          return false;
        }
      }
      return true;
    });
  });

  readonly counts = computed(() => {
    const all = this.problemTypes();
    return {
      all: all.length,
      active: all.filter((i) => i.isActive).length,
      inactive: all.filter((i) => !i.isActive).length
    };
  });

  ngOnInit(): void {
    this.loadIssueTypes();
  }

  loadIssueTypes(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    forkJoin({
      types: this.adminService.listAllProblemTypes(),
      reports: this.reportsService.listReports({ page: 0, size: 100 })
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: ({ types, reports }) => {
          this.problemTypes.set(types);
          const countMap: Record<string, number> = {};
          for (const report of reports.items) {
            countMap[report.category] = (countMap[report.category] ?? 0) + 1;
          }
          this.reportCountsBySlug.set(countMap);
        },
        error: (err: unknown) => {
          this.errorMessage.set(
            err instanceof Error ? err.message : 'Unable to load issue types right now.'
          );
        }
      });
  }

  openCreateModal(): void {
    this.editingItem.set(null);
    this.slugManuallyEdited = false;
    this.modalError.set(null);
    this.form.reset({
      name: '',
      slug: '',
      description: '',
      icon: 'help-circle',
      isActive: true
    });
    this.modalOpen.set(true);
  }

  openEditModal(item: ProblemTypeItem): void {
    this.editingItem.set(item);
    this.slugManuallyEdited = true;
    this.modalError.set(null);
    this.form.reset({
      name: item.name,
      slug: item.slug,
      description: item.description ?? '',
      icon: item.icon ?? 'help-circle',
      isActive: item.isActive
    });
    this.modalOpen.set(true);
  }

  closeModal(): void {
    if (this.savingModal()) {
      return;
    }
    this.modalOpen.set(false);
    this.modalError.set(null);
  }

  onNameInput(value: string): void {
    if (!this.editingItem() && !this.slugManuallyEdited) {
      this.form.controls.slug.setValue(toProblemTypeSlug(value));
    }
  }

  onSlugInput(): void {
    this.slugManuallyEdited = true;
  }

  submitModal(): void {
    if (this.savingModal()) {
      return;
    }

    const cleanName = this.form.controls.name.value.trim();
    const cleanSlug = this.form.controls.slug.value.trim().toLowerCase();
    this.form.controls.name.setValue(cleanName);
    this.form.controls.slug.setValue(cleanSlug);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const payload = {
      name: raw.name,
      slug: raw.slug,
      description: raw.description.trim() || null,
      icon: raw.icon.trim() || null,
      isActive: raw.isActive
    };

    const editing = this.editingItem();
    this.savingModal.set(true);
    this.modalError.set(null);

    const request$ = editing
      ? this.adminService.updateProblemType(editing.id, payload)
      : this.adminService.createProblemType(payload);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.savingModal.set(false))
      )
      .subscribe({
        next: (saved) => {
          if (editing) {
            this.problemTypes.update((list) =>
              list.map((item) => (item.id === saved.id ? saved : item))
            );
            this.actionFeedback.set({
              type: 'success',
              message: `Updated "${saved.name}".`
            });
          } else {
            this.problemTypes.update((list) => [...list, saved]);
            this.actionFeedback.set({
              type: 'success',
              message: `Added issue type "${saved.name}".`
            });
          }
          this.modalOpen.set(false);
        },
        error: (err: unknown) => {
          this.modalError.set(
            err instanceof Error ? err.message : 'Unable to save this issue type.'
          );
        }
      });
  }

  toggleActive(item: ProblemTypeItem): void {
    if (this.togglingId() !== null) {
      return;
    }
    this.togglingId.set(item.id);
    this.actionFeedback.set(null);

    const request$ = item.isActive
      ? this.adminService.deactivateProblemType(item.id)
      : this.adminService.updateProblemType(item.id, {
          slug: item.slug,
          name: item.name,
          description: item.description,
          icon: item.icon,
          isActive: true
        });

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.togglingId.set(null))
      )
      .subscribe({
        next: (updated) => {
          this.problemTypes.update((list) =>
            list.map((entry) => (entry.id === updated.id ? updated : entry))
          );
          this.actionFeedback.set({
            type: 'success',
            message: updated.isActive
              ? `Reactivated "${updated.name}".`
              : `Deactivated "${updated.name}". Existing reports remain intact.`
          });
        },
        error: (err: unknown) => {
          this.actionFeedback.set({
            type: 'error',
            message: err instanceof Error ? err.message : 'Could not change issue type status.'
          });
        }
      });
  }

  reportCount(slug: string): number {
    return this.reportCountsBySlug()[slug] ?? 0;
  }

  onModalBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closeModal();
    }
  }
}

export function toProblemTypeSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 100);
}
