import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FaqAccordionItemComponent } from './faq-accordion-item';
import { Component } from '@angular/core';

describe('FaqAccordionItemComponent', () => {
  let fixture: ComponentFixture<FaqAccordionItemComponent>;
  let component: FaqAccordionItemComponent;
  let compiled: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FaqAccordionItemComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(FaqAccordionItemComponent);
    component = fixture.componentInstance;
    compiled = fixture.nativeElement;
  });

  describe('Initial State (Requirement 4.7)', () => {
    it('should start collapsed with expanded = false', () => {
      fixture.componentRef.setInput('question', 'Test Question?');
      fixture.componentRef.setInput('answer', 'Test Answer');
      fixture.detectChanges();

      expect(component.expanded()).toBe(false);
    });

    it('should have aria-expanded="false" on the trigger button initially', () => {
      fixture.componentRef.setInput('question', 'Test Question?');
      fixture.componentRef.setInput('answer', 'Test Answer');
      fixture.detectChanges();

      const button = compiled.querySelector('button[data-faq-trigger]');
      expect(button?.getAttribute('aria-expanded')).toBe('false');
    });

    it('should not display the answer panel when collapsed', () => {
      fixture.componentRef.setInput('question', 'Test Question?');
      fixture.componentRef.setInput('answer', 'Test Answer');
      fixture.detectChanges();

      const answerPanel = compiled.querySelector('[role="region"]');
      expect(answerPanel).toBeNull();
    });
  });

  describe('Toggle Behavior (Requirement 4.2)', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('question', 'How do I report?');
      fixture.componentRef.setInput('answer', 'Snap, pin, describe.');
      fixture.detectChanges();
    });

    it('should expand when toggle() is called', () => {
      expect(component.expanded()).toBe(false);
      
      component.toggle();
      fixture.detectChanges();

      expect(component.expanded()).toBe(true);
    });

    it('should collapse when toggle() is called twice', () => {
      component.toggle();
      fixture.detectChanges();
      expect(component.expanded()).toBe(true);

      component.toggle();
      fixture.detectChanges();
      expect(component.expanded()).toBe(false);
    });

    it('should expand when the trigger button is clicked', () => {
      const button = compiled.querySelector('button[data-faq-trigger]') as HTMLButtonElement;
      expect(component.expanded()).toBe(false);

      button.click();
      fixture.detectChanges();

      expect(component.expanded()).toBe(true);
    });

    it('should collapse when the trigger button is clicked twice', () => {
      const button = compiled.querySelector('button[data-faq-trigger]') as HTMLButtonElement;

      button.click();
      fixture.detectChanges();
      expect(component.expanded()).toBe(true);

      button.click();
      fixture.detectChanges();
      expect(component.expanded()).toBe(false);
    });
  });

  describe('ARIA Attributes (Requirement 4.3)', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('question', 'What is the radius?');
      fixture.componentRef.setInput('answer', '200 meters');
      fixture.detectChanges();
    });

    it('should set aria-expanded="true" when expanded', () => {
      component.toggle();
      fixture.detectChanges();

      const button = compiled.querySelector('button[data-faq-trigger]');
      expect(button?.getAttribute('aria-expanded')).toBe('true');
    });

    it('should set aria-expanded="false" when collapsed', () => {
      component.toggle();
      fixture.detectChanges();
      component.toggle();
      fixture.detectChanges();

      const button = compiled.querySelector('button[data-faq-trigger]');
      expect(button?.getAttribute('aria-expanded')).toBe('false');
    });

    it('should have aria-controls pointing to the answer panel id', () => {
      component.toggle();
      fixture.detectChanges();

      const button = compiled.querySelector('button[data-faq-trigger]');
      const answerPanel = compiled.querySelector('[role="region"]');
      
      const ariaControls = button?.getAttribute('aria-controls');
      const panelId = answerPanel?.getAttribute('id');

      expect(ariaControls).toBeTruthy();
      expect(panelId).toBeTruthy();
      expect(ariaControls).toBe(panelId);
    });

    it('should have role="region" on the answer panel', () => {
      component.toggle();
      fixture.detectChanges();

      const answerPanel = compiled.querySelector('[role="region"]');
      expect(answerPanel).toBeTruthy();
    });
  });

  describe('Keyboard Support (Requirement 4.4)', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('question', 'Keyboard test?');
      fixture.componentRef.setInput('answer', 'Press Enter or Space');
      fixture.detectChanges();
    });

    it('should toggle when Enter key is pressed on the button', () => {
      const button = compiled.querySelector('button[data-faq-trigger]') as HTMLButtonElement;
      button.focus();
      
      expect(component.expanded()).toBe(false);

      const enterEvent = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true });
      Object.defineProperty(enterEvent, 'target', { value: button, configurable: true });
      button.dispatchEvent(enterEvent);
      fixture.detectChanges();

      expect(component.expanded()).toBe(true);
    });

    it('should toggle when Space key is pressed on the button', () => {
      const button = compiled.querySelector('button[data-faq-trigger]') as HTMLButtonElement;
      button.focus();
      
      expect(component.expanded()).toBe(false);

      const spaceEvent = new KeyboardEvent('keydown', { key: ' ', bubbles: true });
      Object.defineProperty(spaceEvent, 'target', { value: button, configurable: true });
      button.dispatchEvent(spaceEvent);
      fixture.detectChanges();

      expect(component.expanded()).toBe(true);
    });
  });

  describe('Content Display', () => {
    it('should display the question text in the trigger button', () => {
      const questionText = 'How do I track my report?';
      fixture.componentRef.setInput('question', questionText);
      fixture.componentRef.setInput('answer', 'Use the tracking page');
      fixture.detectChanges();

      const button = compiled.querySelector('button[data-faq-trigger]');
      expect(button?.textContent).toContain(questionText);
    });

    it('should display the answer text when expanded', () => {
      const answerText = 'You can track your report on the tracking page.';
      fixture.componentRef.setInput('question', 'How to track?');
      fixture.componentRef.setInput('answer', answerText);
      fixture.detectChanges();

      component.toggle();
      fixture.detectChanges();

      const answerPanel = compiled.querySelector('[role="region"]');
      expect(answerPanel?.textContent).toContain(answerText);
    });

    it('should show chevron icon that rotates when expanded', () => {
      fixture.componentRef.setInput('question', 'Test?');
      fixture.componentRef.setInput('answer', 'Answer');
      fixture.detectChanges();

      const chevron = compiled.querySelector('svg') as SVGElement;
      expect(chevron).toBeTruthy();
      expect(chevron.classList.contains('rotate-180')).toBe(false);

      component.toggle();
      fixture.detectChanges();

      expect(chevron.classList.contains('rotate-180')).toBe(true);
    });
  });

  describe('Accessibility', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('question', 'Accessible question?');
      fixture.componentRef.setInput('answer', 'Accessible answer');
      fixture.detectChanges();
    });

    it('should have button type="button" to prevent form submission', () => {
      const button = compiled.querySelector('button[data-faq-trigger]');
      expect(button?.getAttribute('type')).toBe('button');
    });

    it('should have aria-hidden="true" on the chevron icon', () => {
      const chevron = compiled.querySelector('svg');
      expect(chevron?.getAttribute('aria-hidden')).toBe('true');
    });

    it('should have accessible button text (the question)', () => {
      const button = compiled.querySelector('button[data-faq-trigger]') as HTMLButtonElement;
      const buttonText = button.textContent?.trim();
      expect(buttonText).toContain('Accessible question?');
    });

    it('should have min-h-[44px] for touch target size', () => {
      const button = compiled.querySelector('button[data-faq-trigger]');
      expect(button?.classList.contains('min-h-[44px]')).toBe(true);
    });
  });
});
