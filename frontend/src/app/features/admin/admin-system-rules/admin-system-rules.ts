import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { StaffHeaderComponent } from '../../../shared/components/staff-header/staff-header';
import {
  DUPLICATE_RADIUS_MAX,
  DUPLICATE_RADIUS_MIN,
  PriorityLevel,
  SystemRulesConfig,
  SystemRulesService,
  TimeUnit,
  cloneSystemRules,
  validateTarget
} from '../../../core/services/system-rules.service';

@Component({
  selector: 'app-admin-system-rules',
  standalone: true,
  imports: [FormsModule, RouterLink, StaffHeaderComponent],
  templateUrl: './admin-system-rules.html',
  styleUrl: './admin-system-rules.css'
})
export class AdminSystemRulesComponent {
  private readonly rulesService = inject(SystemRulesService);

  readonly radiusMin = DUPLICATE_RADIUS_MIN;
  readonly radiusMax = DUPLICATE_RADIUS_MAX;

  readonly savedRules = signal<SystemRulesConfig>(this.rulesService.loadRules());
  readonly draftRules = signal<SystemRulesConfig>(cloneSystemRules(this.savedRules()));
  readonly attemptedSave = signal(false);
  readonly saveSuccessMessage = signal<string | null>(null);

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

    if (this.invalidCount() > 0) {
      return;
    }

    const persisted = this.rulesService.saveRules(this.draftRules());
    this.savedRules.set(cloneSystemRules(persisted));
    this.draftRules.set(cloneSystemRules(persisted));
    this.attemptedSave.set(false);
    this.saveSuccessMessage.set('System rules saved. Updated targets and duplicate radius are now active.');
  }
}
