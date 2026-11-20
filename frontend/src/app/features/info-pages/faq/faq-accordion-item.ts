import { Component, HostListener, input, signal } from '@angular/core';

@Component({
  selector: 'app-faq-accordion-item',
  standalone: true,
  templateUrl: './faq-accordion-item.html'
})
export class FaqAccordionItemComponent {
  // Required inputs
  question = input.required<string>();
  answer = input.required<string>();

  // Expanded state - starts collapsed per Requirement 4.7
  expanded = signal(false);

  /**
   * Toggle the expanded state of this accordion item.
   */
  toggle(): void {
    this.expanded.update(v => !v);
  }

  /**
   * Keyboard support for Enter and Space keys (Requirement 4.4).
   * The button element natively handles these keys, but we explicitly
   * handle them here to ensure the behavior is consistent.
   */
  @HostListener('keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (event.target === event.currentTarget) {
      return; // Only handle events on the host element itself
    }
    
    // Handle Enter or Space key on the trigger button
    if (event.key === 'Enter' || event.key === ' ') {
      const button = (event.target as HTMLElement).closest('button[data-faq-trigger]');
      if (button) {
        event.preventDefault();
        this.toggle();
      }
    }
  }
}
