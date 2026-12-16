import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { InfoPageLayoutComponent } from '../shared/info-page-layout/info-page-layout.component';

@Component({
  selector: 'app-terms',
  standalone: true,
  imports: [RouterLink, InfoPageLayoutComponent],
  templateUrl: './terms.html'
})
export class TermsComponent {
  readonly lastUpdated = 'November 20, 2025';
  readonly currentYear = new Date().getFullYear();
}
