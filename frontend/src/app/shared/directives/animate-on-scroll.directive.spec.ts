import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AnimateOnScrollDirective } from './animate-on-scroll.directive';
import { vi } from 'vitest';

@Component({
  standalone: true,
  imports: [AnimateOnScrollDirective],
  template: `
    <div animateOnScroll animClass="test-anim" [animDelay]="50" id="test-target">
      Animated content
    </div>
  `
})
class TestHostComponent {}

describe('AnimateOnScrollDirective', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent, AnimateOnScrollDirective]
    }).compileComponents();

    fixture = TestBed.createComponent(TestHostComponent);
    element = fixture.nativeElement.querySelector('#test-target');
    fixture.detectChanges();
  });

  it('should create test host with directive applied', () => {
    expect(element).toBeTruthy();
  });

  it('should gracefully handle environment without IntersectionObserver', () => {
    expect(element.textContent).toContain('Animated content');
  });

  it('should observe element when IntersectionObserver is supported', () => {
    const observeSpy = vi.fn();
    const disconnectSpy = vi.fn();
    const unobserveSpy = vi.fn();

    class MockIntersectionObserver {
      constructor(public callback: any) {}
      observe = observeSpy;
      disconnect = disconnectSpy;
      unobserve = unobserveSpy;
    }

    const originalIO = (globalThis as any).IntersectionObserver;
    (globalThis as any).IntersectionObserver = MockIntersectionObserver;

    try {
      const newFixture = TestBed.createComponent(TestHostComponent);
      newFixture.detectChanges();
      expect(observeSpy).toHaveBeenCalled();
      newFixture.destroy();
      expect(disconnectSpy).toHaveBeenCalled();
    } finally {
      (globalThis as any).IntersectionObserver = originalIO;
    }
  });
});
