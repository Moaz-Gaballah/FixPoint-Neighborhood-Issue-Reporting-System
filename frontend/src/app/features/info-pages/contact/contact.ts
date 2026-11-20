import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AnimateOnScrollDirective } from '../../../shared/directives/animate-on-scroll.directive';
import { InfoPageLayoutComponent } from '../shared/info-page-layout/info-page-layout.component';
import { ContactFormComponent } from './contact-form';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [RouterLink, AnimateOnScrollDirective, InfoPageLayoutComponent, ContactFormComponent],
  templateUrl: './contact.html'
})
export class ContactComponent {}
