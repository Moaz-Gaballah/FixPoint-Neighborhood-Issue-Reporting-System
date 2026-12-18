import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminService } from '../../../core/services/admin.service';
import { StaffHeaderComponent } from '../../../shared/components/staff-header/staff-header';
import {
  DUPLICATE_RADIUS_MAX,
  DUPLICATE_RADIUS_MIN,
  PriorityLevel,
  SystemRulesConfig,
  SystemRulesService,
  TimeUnit,
  cloneSystemRules,
  toHours,
  validateTarget
} from '../../../core/services/system-rules.service';

@Component({
  selector: 'app-admin-system-rules',
  standalone: true,
  imports: [FormsModule, RouterLink, StaffHeaderComponent],
  templateUrl: './admin-system-rules.html',
  styleUrl: './admin-system-rules.css'
})
export class AdminSystemRulesComponent implements OnInit {
  private readonly rulesService = inject(SystemRulesService);
  private readonly adminService = inject(AdminService);
  private readonly destroyRef = inject(DestroyRef);

  readonly radiusMin = DUPLICATE_RADIUS_MIN;
  readonly radiusMax = DUPLICATE_RADIUS_MAX;

  readonly savedRules = signal<SystemRulesConfig>(this.rulesService.loadRules());
  readonly draftRules = signal<SystemRulesConfig>(cloneSystemRules(this.savedRules()));
  readonly attemptedSave = signal(false);
  readonly saving = signal(false);
  readonly saveSuccessMessage = signal<string | null>(null);
  readonly saveErrorMessage = signal<string | null>(null);
  private slaHoursByCategory: Record<string, number> = {};

  ngOnInit(): void {
    this.adminService
      .getSettings()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (settings) => {
          this.slaHoursByCategory = settings.slaHoursByCategory ?? {};
          const radius = Math.min(
            this.radiusMax,
            Math.max(this.radiusMin, Math.round(settings.duplicateRadiusMeters))
          );
          const merged = cloneSystemRules(this.savedRules());
          merged.duplicateRadiusMeters = radius;
          this.savedRules.set(merged);
          this.draftRules.set(cloneSystemRules(merged));
          this.rulesService.saveRules(merged);
        },
        error: () => {
          // Keep locally cached rules when offline
        }
      });
  }

  readonly targetErrors = computed<Record<PriorityLevel, string | null>>(() => {
    const errors: Record<PriorityLevel, string | null> = {
      urgent: null,
      high: null,
      normal: null,
      low: null
    };
    for (const target of this.draftRules().targets) {
      errors[target.priority] = validateTarget(target);
    }
    return errors;
  });

  readonly invalidCount = computed(
    () => Object.values(this.targetErrors()).filter((msg) => msg !== null).length
  );

  readonly hasUnsavedChanges = computed(
    () => JSON.stringify(this.draftRules()) !== JSON.stringify(this.savedRules())
  );

  readonly showValidationBanner = computed(
    () => this.attemptedSave() && this.invalidCount() > 0
  );

  readonly sliderProgressPercent = computed(() => {
    const radius = this.draftRules().duplicateRadiusMeters;
    return ((radius - this.radiusMin) / (this.radiusMax - this.radiusMin)) * 100;
  });

  readonly previewCircleRadius = computed(() => {
    const ratio = this.sliderProgressPercent() / 100;
    return Math.round(24 + ratio * 64);
  });

  updateTargetValue(
    priority: PriorityLevel,
    field: 'firstResponse' | 'resolveWithin',
    rawValue: string | number
  ): void {
    const parsed = Number(rawValue);
    const value = Number.isFinite(parsed) ? Math.max(0, Math.round(parsed)) : 0;

    this.saveSuccessMessage.set(null);
    this.draftRules.update((current) => ({
      ...current,
      targets: current.targets.map((target) =>
        target.priority === priority
          ? { ...target, [field]: { ...target[field], value } }
          : target
      )
    }));
  }

  updateTargetUnit(
    priority: PriorityLevel,
    field: 'firstResponse' | 'resolveWithin',
    unit: TimeUnit
  ): void {
    this.saveSuccessMessage.set(null);
    this.draftRules.update((current) => ({
      ...current,
      targets: current.targets.map((target) =>
        target.priority === priority
          ? { ...target, [field]: { ...target[field], unit } }
          : target
      )
    }));
  }

  updateRadius(rawValue: string | number): void {
    const parsed = Number(rawValue);
    const clamped = Number.isFinite(parsed)
      ? Math.min(this.radiusMax, Math.max(this.radiusMin, Math.round(parsed)))
      : this.radiusMin;

    this.saveSuccessMessage.set(null);
    this.draftRules.update((current) => ({
      ...current,
      duplicateRadiusMeters: clamped
    }));
  }

  unitLabel(unit: TimeUnit, value: number): string {
    if (unit === 'hours') {
      return value === 1 ? 'hour' : 'hours';
    }
    return value === 1 ? 'day' : 'days';
  }

  discardChanges(): void {
    this.draftRules.set(cloneSystemRules(this.savedRules()));
    this.attemptedSave.set(false);
    this.saveSuccessMessage.set(null);
  }

  saveRules(): void {
    this.attemptedSave.set(true);
    this.saveSuccessMessage.set(null);
    this.saveErrorMessage.set(null);

    if (this.invalidCount() > 0 || this.saving()) {
      return;
    }

    const draft = cloneSystemRules(this.draftRules());
    const normalTarget = draft.targets.find((t) => t.priority === 'normal');
    const slaHoursDefault = Math.min(
      720,
      Math.max(1, Math.round(normalTarget ? toHours(normalTarget.resolveWithin) : 48))
    );

    this.saving.set(true);
    this.adminService
      .updateSettings({
        duplicateRadiusMeters: draft.duplicateRadiusMeters,
        slaHoursDefault,
        slaHoursByCategory: this.slaHoursByCategory
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (saved) => {
          this.slaHoursByCategory = saved.slaHoursByCategory ?? this.slaHoursByCategory;
          draft.duplicateRadiusMeters = Math.min(
            this.radiusMax,
            Math.max(this.radiusMin, Math.round(saved.duplicateRadiusMeters))
          );
          const persisted = this.rulesService.saveRules(draft);
          this.savedRules.set(cloneSystemRules(persisted));
          this.draftRules.set(cloneSystemRules(persisted));
          this.attemptedSave.set(false);
          this.saving.set(false);
          this.saveSuccessMessage.set('System rules saved. Updated targets and duplicate radius are now active.');
        },
        error: () => {
          const persisted = this.rulesService.saveRules(draft);
          this.savedRules.set(cloneSystemRules(persisted));
          this.draftRules.set(cloneSystemRules(persisted));
          this.attemptedSave.set(false);
          this.saving.set(false);
          this.saveErrorMessage.set('Saved locally, but could not sync with the server.');
        }
      });
  }
}
