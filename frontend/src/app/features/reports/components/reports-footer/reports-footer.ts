import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-reports-footer',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './reports-footer.html'
})
export class ReportsFooterComponent {
  readonly currentYear = new Date().getFullYear();
}
