import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { HowItWorksComponent } from './how-it-works';
import { vi } from 'vitest';

describe('HowItWorksComponent', () => {
  let component: HowItWorksComponent;
  let fixture: ComponentFixture<HowItWorksComponent>;
  let compiled: HTMLElement;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HowItWorksComponent],
      providers: [
        provideRouter([])
      ]
    }).compileComponents();

    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(HowItWorksComponent);
    component = fixture.componentInstance;
    compiled = fixture.nativeElement;
    fixture.detectChanges();
  });

  describe('Component Initialization', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should have current year', () => {
      expect(component.currentYear).toBe(new Date().getFullYear());
    });

    it('should contain 3 defined steps', () => {
      expect(component.steps.length).toBe(3);
      expect(component.steps[0].title).toBe('Take a photo');
      expect(component.steps[1].title).toBe('Place a pin');
      expect(component.steps[2].title).toBe('Describe it in one line');
    });

    it('should contain 5 FAQ items', () => {
      expect(component.faqs.length).toBe(5);
      expect(component.faqs[0].question).toContain('Do I need an account?');
    });

    it('should contain 4 timeline stages', () => {
      expect(component.timeline.length).toBe(4);
      expect(component.timeline[0].label).toBe('Received');
      expect(component.timeline[3].label).toBe('Resolved');
    });
  });

  describe('Template & Accessibility Rendering', () => {
    it('should render skip link for accessibility', () => {
      const skipLink = compiled.querySelector('a[href="#main-content"]');
      expect(skipLink).toBeTruthy();
      expect(skipLink?.textContent?.trim()).toBe('Skip to main content');
    });

    it('should render main content with semantic role', () => {
      const main = compiled.querySelector('main#main-content[role="main"]');
      expect(main).toBeTruthy();
    });

    it('should render header with back link to landing', () => {
      const backLink = compiled.querySelector('nav a[routerLink="/landing"]');
      expect(backLink).toBeTruthy();
    });

    it('should render all 3 step list items', () => {
      const stepItems = compiled.querySelectorAll('ol[role="list"] li[role="listitem"]');
      expect(stepItems.length).toBe(3);
    });

    it('should render FAQ accordion details elements', () => {
      const detailsElements = compiled.querySelectorAll('details');
      expect(detailsElements.length).toBe(5);
    });

    it('should render report CTA button', () => {
      const ctaBtn = compiled.querySelector('button[aria-label="Report an issue on Fixpoint"]');
      expect(ctaBtn).toBeTruthy();
    });
  });

  describe('Actions', () => {
    it('should navigate to /reports/new when onReport is called', () => {
      const navigateSpy = vi.spyOn(router, 'navigate');
      component.onReport();
      expect(navigateSpy).toHaveBeenCalledWith(['/reports/new']);
    });
  });
});
