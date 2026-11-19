import {
  Directive,
  ElementRef,
  Input,
  OnDestroy,
  OnInit,
  Renderer2,
  inject,
} from '@angular/core';

/**
 * Directive that adds an `is-visible` class when the host element enters
 * the viewport (via IntersectionObserver).  Pair it with a CSS animation
 * that is only active when the class is present.
 *
 * Usage:
 *   <div animateOnScroll animClass="animate-fade-up" [animDelay]="200">…</div>
 */
@Directive({
  selector: '[animateOnScroll]',
  standalone: true,
})
export class AnimateOnScrollDirective implements OnInit, OnDestroy {
  /** Extra CSS class(es) to add once the element is visible. Defaults to 'animate-fade-up'. */
  @Input() animClass = 'animate-fade-up';
  /** Delay in ms before the animation class is applied (staggers sibling elements). */
  @Input() animDelay = 0;

  private readonly el = inject(ElementRef);
  private readonly renderer = inject(Renderer2);
  private observer: IntersectionObserver | null = null;

  ngOnInit(): void {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
      return;
    }

    // Apply a base invisible state immediately so there is no flash before
    // the observer fires.
    this.renderer.addClass(this.el.nativeElement, 'anim-hidden');

    this.observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setTimeout(() => {
              this.renderer.removeClass(this.el.nativeElement, 'anim-hidden');
              this.renderer.addClass(this.el.nativeElement, this.animClass);
              // Once visible, stop observing — animation should only play once.
              this.observer?.unobserve(this.el.nativeElement);
            }, this.animDelay);
          }
        });
      },
      {
        threshold: 0.12,  // trigger when 12% of the element is in view
        rootMargin: '0px 0px -40px 0px',
      },
    );

    this.observer.observe(this.el.nativeElement);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }
}
