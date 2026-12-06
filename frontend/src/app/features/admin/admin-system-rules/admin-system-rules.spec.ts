import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { AuthService } from '../../../core/services/auth';
import { DEFAULT_SYSTEM_RULES, SystemRulesService } from '../../../core/services/system-rules.service';
import { AdminSystemRulesComponent } from './admin-system-rules';

describe('AdminSystemRulesComponent', () => {
  beforeEach(async () => {
    globalThis.localStorage?.clear();

    await TestBed.configureTestingModule({
      imports: [AdminSystemRulesComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            currentUser: signal({
              id: 1,
              fullName: 'Sam Okafor',
              email: 'admin@fixpoint.gov',
              role: 'ADMIN'
            }),
            logout: () => {}
          }
        }
      ]
    }).compileComponents();
  });

  it('renders default response-time targets and duplicate radius with no unsaved changes', () => {
    const fixture = TestBed.createComponent(AdminSystemRulesComponent);
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('How fast reports should move');
    expect(el.textContent).toContain('50 m');
    expect(el.textContent).toContain('All changes saved');
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
  });

  it('tracks unsaved changes and restores saved values on discard', () => {
    const fixture = TestBed.createComponent(AdminSystemRulesComponent);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    component.updateRadius(120);
    fixture.detectChanges();

    expect(component.hasUnsavedChanges()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('You have unsaved changes');
    expect(fixture.nativeElement.textContent).toContain('120 m');

    component.discardChanges();
    fixture.detectChanges();

    expect(component.hasUnsavedChanges()).toBe(false);
    expect(component.draftRules().duplicateRadiusMeters).toBe(DEFAULT_SYSTEM_RULES.duplicateRadiusMeters);
  });

  it('blocks saving and shows validation banner when resolve time is not longer than first response', () => {
    const fixture = TestBed.createComponent(AdminSystemRulesComponent);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    component.updateTargetValue('normal', 'firstResponse', 5);
    component.updateTargetUnit('normal', 'firstResponse', 'days');
    component.updateTargetValue('normal', 'resolveWithin', 1);
    component.updateTargetUnit('normal', 'resolveWithin', 'days');
    fixture.detectChanges();

    expect(component.invalidCount()).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('Resolve time must be longer than first response.');

    component.saveRules();
    fixture.detectChanges();

    expect(component.showValidationBanner()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain("Rules weren't saved");
    expect(fixture.nativeElement.textContent).toContain('1 target needs fixing before you can save.');
    expect(component.hasUnsavedChanges()).toBe(true);
  });

  it('persists valid rules and clears unsaved-changes state on save', () => {
    const fixture = TestBed.createComponent(AdminSystemRulesComponent);
    const rulesService = TestBed.inject(SystemRulesService);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    component.updateRadius(85);
    component.updateTargetValue('urgent', 'firstResponse', 1);
    component.saveRules();
    fixture.detectChanges();

    expect(component.hasUnsavedChanges()).toBe(false);
    expect(component.saveSuccessMessage()).toContain('System rules saved');
    expect(rulesService.loadRules().duplicateRadiusMeters).toBe(85);
    expect(rulesService.loadRules().targets[0].firstResponse.value).toBe(1);
  });
});
