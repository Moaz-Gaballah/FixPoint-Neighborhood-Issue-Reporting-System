import { Injectable } from '@angular/core';

export type PriorityLevel = 'urgent' | 'high' | 'normal' | 'low';
export type TimeUnit = 'hours' | 'days';

export interface DurationRule {
  value: number;
  unit: TimeUnit;
}

export interface ResponseTimeTarget {
  priority: PriorityLevel;
  label: string;
  firstResponse: DurationRule;
  resolveWithin: DurationRule;
}

export interface SystemRulesConfig {
  targets: ResponseTimeTarget[];
  duplicateRadiusMeters: number;
}

export const DUPLICATE_RADIUS_MIN = 10;
export const DUPLICATE_RADIUS_MAX = 200;
const STORAGE_KEY = 'fixpoint_admin_system_rules_v1';

export const DEFAULT_SYSTEM_RULES: SystemRulesConfig = {
  targets: [
    {
      priority: 'urgent',
      label: 'Urgent',
      firstResponse: { value: 2, unit: 'hours' },
      resolveWithin: { value: 1, unit: 'days' }
    },
    {
      priority: 'high',
      label: 'High',
      firstResponse: { value: 8, unit: 'hours' },
      resolveWithin: { value: 3, unit: 'days' }
    },
    {
      priority: 'normal',
      label: 'Normal',
      firstResponse: { value: 1, unit: 'days' },
      resolveWithin: { value: 5, unit: 'days' }
    },
    {
      priority: 'low',
      label: 'Low',
      firstResponse: { value: 2, unit: 'days' },
      resolveWithin: { value: 7, unit: 'days' }
    }
  ],
  duplicateRadiusMeters: 50
};

/** Converts a duration rule into total hours for comparison. */
export function toHours(rule: DurationRule): number {
  return rule.unit === 'days' ? rule.value * 24 : rule.value;
}

/** Validates a single response-time target row and returns an error message if invalid. */
export function validateTarget(target: ResponseTimeTarget): string | null {
  const firstVal = Number(target.firstResponse.value);
  const resolveVal = Number(target.resolveWithin.value);

  if (!Number.isFinite(firstVal) || firstVal < 1 || !Number.isFinite(resolveVal) || resolveVal < 1) {
    return 'Target values must be at least 1.';
  }

  if (toHours(target.resolveWithin) <= toHours(target.firstResponse)) {
    return 'Resolve time must be longer than first response.';
  }

  return null;
}

/** Deep-clones a SystemRulesConfig so draft edits do not mutate saved state. */
export function cloneSystemRules(config: SystemRulesConfig): SystemRulesConfig {
  return {
    duplicateRadiusMeters: config.duplicateRadiusMeters,
    targets: config.targets.map((target) => ({
      priority: target.priority,
      label: target.label,
      firstResponse: { ...target.firstResponse },
      resolveWithin: { ...target.resolveWithin }
    }))
  };
}

@Injectable({
  providedIn: 'root'
})
export class SystemRulesService {
  /** Loads persisted system rules from localStorage, falling back to defaults. */
  loadRules(): SystemRulesConfig {
    try {
      const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
      if (!raw) {
        return cloneSystemRules(DEFAULT_SYSTEM_RULES);
      }

      const parsed = JSON.parse(raw) as Partial<SystemRulesConfig>;
      if (!parsed || !Array.isArray(parsed.targets) || parsed.targets.length !== DEFAULT_SYSTEM_RULES.targets.length) {
        return cloneSystemRules(DEFAULT_SYSTEM_RULES);
      }

      const radius = Number(parsed.duplicateRadiusMeters);
      const clampedRadius = Number.isFinite(radius)
        ? Math.min(DUPLICATE_RADIUS_MAX, Math.max(DUPLICATE_RADIUS_MIN, Math.round(radius)))
        : DEFAULT_SYSTEM_RULES.duplicateRadiusMeters;

      const validUnits = new Set<TimeUnit>(['hours', 'days']);
      const targets: ResponseTimeTarget[] = DEFAULT_SYSTEM_RULES.targets.map((def, idx) => {
        const candidate = parsed.targets?.[idx];
        if (!candidate || candidate.priority !== def.priority) {
          return {
            priority: def.priority,
            label: def.label,
            firstResponse: { ...def.firstResponse },
            resolveWithin: { ...def.resolveWithin }
          };
        }

        const firstVal = Number(candidate.firstResponse?.value);
        const resolveVal = Number(candidate.resolveWithin?.value);
        const firstUnit = validUnits.has(candidate.firstResponse?.unit) ? candidate.firstResponse.unit : def.firstResponse.unit;
        const resolveUnit = validUnits.has(candidate.resolveWithin?.unit) ? candidate.resolveWithin.unit : def.resolveWithin.unit;

        return {
          priority: def.priority,
          label: def.label,
          firstResponse: {
            value: Number.isFinite(firstVal) && firstVal >= 1 ? Math.round(firstVal) : def.firstResponse.value,
            unit: firstUnit
          },
          resolveWithin: {
            value: Number.isFinite(resolveVal) && resolveVal >= 1 ? Math.round(resolveVal) : def.resolveWithin.value,
            unit: resolveUnit
          }
        };
      });

      return { targets, duplicateRadiusMeters: clampedRadius };
    } catch {
      return cloneSystemRules(DEFAULT_SYSTEM_RULES);
    }
  }

  /** Persists validated system rules to localStorage. */
  saveRules(config: SystemRulesConfig): SystemRulesConfig {
    const normalized = cloneSystemRules(config);
    normalized.duplicateRadiusMeters = Math.min(
      DUPLICATE_RADIUS_MAX,
      Math.max(DUPLICATE_RADIUS_MIN, Math.round(normalized.duplicateRadiusMeters))
    );

    try {
      globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore storage quota or private-browsing errors
    }

    return normalized;
  }
}
