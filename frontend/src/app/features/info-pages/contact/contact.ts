import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { InfoPageLayoutComponent } from '../shared/info-page-layout/info-page-layout.component';
import { ContactFormComponent } from './contact-form';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [RouterLink, InfoPageLayoutComponent, ContactFormComponent],
  templateUrl: './contact.html'
})
export class ContactComponent {}
