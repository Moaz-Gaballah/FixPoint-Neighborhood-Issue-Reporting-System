import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AnimateOnScrollDirective } from '../../../shared/directives/animate-on-scroll.directive';
import { InfoPageLayoutComponent } from '../shared/info-page-layout/info-page-layout.component';

@Component({
  selector: 'app-privacy',
  standalone: true,
  imports: [RouterLink, AnimateOnScrollDirective, InfoPageLayoutComponent],
  templateUrl: './privacy.html'
})
export class PrivacyComponent {
  readonly lastUpdated = 'November 20, 2025';
  readonly privacyEmail = 'privacy@fixpoint.app';
}
