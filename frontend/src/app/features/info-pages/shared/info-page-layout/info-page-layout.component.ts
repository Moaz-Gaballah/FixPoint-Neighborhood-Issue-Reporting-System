import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Shared layout component for all info pages (Terms, Privacy, FAQ, About, Contact).
 * Provides consistent chrome: skip link, sticky navigation header, and footer.
 */
@Component({
  selector: 'app-info-page-layout',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './info-page-layout.component.html'
})
export class InfoPageLayoutComponent {
  /**
   * The page title to display in the header context.
   * Optional, defaults to empty string.
   */
  @Input() title: string = '';

  /**
   * Current year for the copyright notice in the footer.
   */
  readonly currentYear = new Date().getFullYear();
}
