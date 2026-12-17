import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { LandingComponent } from './landing';
import { AuthService, UserProfile } from '../../core/services/auth';
import { vi } from 'vitest';

describe('LandingComponent', () => {
  let component: LandingComponent;
  let fixture: ComponentFixture<LandingComponent>;
  let compiled: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LandingComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(LandingComponent);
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
  });

  describe('User Display', () => {
    it('should show "Neighbour" when no user name is provided', () => {
      const heading = compiled.querySelector('h1');
      expect(heading?.textContent).toContain('Neighbour');
    });
  });

  describe('getUserInitials()', () => {
    it('should return "N" when no user', () => {
      expect(component.getUserInitials()).toBe('N');
    });
  });

  describe('Template Rendering', () => {
    it('should render navigation bar', () => {
      const nav = compiled.querySelector('nav');
      expect(nav).toBeTruthy();
    });

    it('should render Fixpoint logo', () => {
      const logo = compiled.querySelector('span.font-bold');
      expect(logo?.textContent).toContain('fixpoint');
    });

    it('should render hero section', () => {
      const hero = compiled.querySelector('section');
      expect(hero).toBeTruthy();
    });

    it('should render tagline', () => {
      expect(compiled.textContent).toContain('Report a problem in your neighbourhood');
    });

    it('should render welcome headline', () => {
      const headline = compiled.querySelector('h1');
      expect(headline?.textContent).toContain('What needs fixing?');
    });

    it('should render description', () => {
      expect(compiled.textContent).toContain('check its status as the city team works on it');
    });

    it('should render Report an issue button', () => {
      const content = compiled.textContent || '';
      expect(content).toContain('Report an issue');
    });

    it('should render Track my reports button', () => {
      const content = compiled.textContent || '';
      expect(content).toContain('Track my reports');
    });

    it('should render How it works section', () => {
      const section = compiled.querySelector('#how-it-works');
      expect(section).toBeTruthy();
    });

    it('should render Everyday places section with story images', () => {
      const content = compiled.textContent || '';
      expect(content).toContain('Common neighbourhood issues');
      expect(content).toContain('Damaged pavements');
      expect(content).toContain('Public spaces');
      expect(content).toContain('Broken streetlights');

      const images = Array.from(compiled.querySelectorAll('article img')).map((img) => (img as HTMLImageElement).getAttribute('src'));
      expect(images).toContain('/images/pavements.jpeg');
      expect(images).toContain('/images/public_sites.jpg');
      expect(images).toContain('/images/egyptian_nights.jpg');
    });

    it('should render Features section with all 6 cards', () => {
      const section = compiled.querySelector('#features');
      expect(section).toBeTruthy();
      expect(section?.textContent).toContain('Tools to report and follow issues');
      expect(section?.textContent).toContain('Simple 3-step reporting');
      expect(section?.textContent).toContain('Live status tracking');
      expect(section?.textContent).toContain('Duplicate detection');
      expect(section?.textContent).toContain('Support an existing report');
      expect(section?.textContent).toContain('Privacy control');
      expect(section?.textContent).toContain('Accessible for everyone');
    });

    it('should render Report tracking stepper section', () => {
      const content = compiled.textContent || '';
      expect(content).toContain("You'll always know where things stand.");
      expect(content).toContain('Received');
      expect(content).toContain('Assigned');
      expect(content).toContain('In Progress');
      expect(content).toContain('Resolved');
    });

    it('should render FAQ section and Bottom CTA banner', () => {
      const content = compiled.textContent || '';
      expect(content).toContain('Good questions.');
      expect(content).toContain('What if someone has already reported it?');
      expect(content).toContain('How can I follow what happens next?');
      expect(content).toContain('See an issue? Send a report.');
    });

    it('should render footer', () => {
      const footer = compiled.querySelector('footer');
      expect(footer).toBeTruthy();
    });

    it('should display current year in footer', () => {
      const footer = compiled.querySelector('footer');
      const currentYear = new Date().getFullYear();
      expect(footer?.textContent).toContain(currentYear.toString());
    });

    it('should render all info page links in footer', () => {
      const privacyLink = compiled.querySelector('a[routerLink="/privacy"]');
      const termsLink = compiled.querySelector('a[routerLink="/terms"]');
      const faqLink = compiled.querySelector('a[routerLink="/faq"]');
      const aboutLink = compiled.querySelector('a[routerLink="/about"]');
      const contactLink = compiled.querySelector('a[routerLink="/contact"]');

      expect(privacyLink).toBeTruthy();
      expect(termsLink).toBeTruthy();
      expect(faqLink).toBeTruthy();
      expect(aboutLink).toBeTruthy();
      expect(contactLink).toBeTruthy();
    });
  });

  describe('Content', () => {
    it('should display correct step numbers', () => {
      const content = compiled.textContent || '';
      expect(content).toContain('01');
      expect(content).toContain('02');
      expect(content).toContain('03');
    });

    it('should display step titles', () => {
      const content = compiled.textContent || '';

      expect(content).toContain('Take a photo');
      expect(content).toContain('Place a pin on the map');
      expect(content).toContain('Describe it in one line');
    });

    it('should display link to how-it-works page', () => {
      const howItWorksLink = compiled.querySelector('a[routerLink="/how-it-works"]');
      expect(howItWorksLink).toBeTruthy();
    });

    it('should display security message', () => {
      const content = compiled.textContent || '';
      expect(content).toContain('You control whether neighbours can see it');
    });
  });

  describe('Accessibility', () => {
    it('should have semantic HTML structure', () => {
      expect(compiled.querySelector('nav')).toBeTruthy();
      expect(compiled.querySelector('section')).toBeTruthy();
      expect(compiled.querySelector('footer')).toBeTruthy();
    });

    it('should have proper button types', () => {
      const buttons = compiled.querySelectorAll('button[type="button"]');
      expect(buttons.length).toBeGreaterThan(0);
    });

    it('should have aria-label on footer nav', () => {
      const footerNav = compiled.querySelector('footer nav');
      expect(footerNav?.getAttribute('aria-label')).toBe('Info pages');
    });

    it('should have proper heading hierarchy', () => {
      const h1 = compiled.querySelector('h1');
      const h2 = compiled.querySelector('h2');
      const h3 = compiled.querySelector('h3');

      expect(h1).toBeTruthy();
      expect(h2).toBeTruthy();
      expect(h3).toBeTruthy();
    });
  });

  describe('Authenticated User Menu', () => {
    it('should display first name, initials, and toggleable account menu', async () => {
      TestBed.resetTestingModule();
      const mockUserSignal = signal<UserProfile | null>({
        id: 5,
        email: 'alex@example.com',
        fullName: 'Alex Morgan',
        role: 'RESIDENT',
        emailVerified: true
      });
      const logoutSpy = vi.fn();

      await TestBed.configureTestingModule({
        imports: [LandingComponent],
        providers: [
          provideRouter([]),
          provideHttpClient(),
          provideHttpClientTesting(),
          {
            provide: AuthService,
            useValue: {
              currentUser: mockUserSignal.asReadonly(),
              logout: logoutSpy
            }
          }
        ]
      }).compileComponents();

      const authFixture = TestBed.createComponent(LandingComponent);
      const authComponent = authFixture.componentInstance;
      const authEl = authFixture.nativeElement as HTMLElement;
      const router = TestBed.inject(Router);
      const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
      authFixture.detectChanges();

      expect(authEl.querySelector('h1')?.textContent).toContain('Hi, Alex.');
      expect(authComponent.getUserInitials()).toBe('AM');

      const menuTrigger = authEl.querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement;
      expect(menuTrigger).toBeTruthy();
      menuTrigger.click();
      authFixture.detectChanges();

      const menu = authEl.querySelector('[role="menu"]');
      expect(menu).toBeTruthy();

      const logoutBtn = Array.from(authEl.querySelectorAll('[role="menuitem"]')).find((el) =>
        el.textContent?.includes('Log out')
      ) as HTMLButtonElement;
      expect(logoutBtn).toBeTruthy();
      logoutBtn.click();

      expect(logoutSpy).toHaveBeenCalled();
      expect(navSpy).toHaveBeenCalledWith(['/login']);
    });
  });
});
