import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { InfoPageLayoutComponent } from '../shared/info-page-layout/info-page-layout.component';

@Component({
  selector: 'app-privacy',
  standalone: true,
  imports: [RouterLink, InfoPageLayoutComponent],
  templateUrl: './privacy.html'
})
export class PrivacyComponent {
  readonly lastUpdated = 'November 20, 2025';
  readonly privacyEmail = 'privacy@fixpoint.app';
}
