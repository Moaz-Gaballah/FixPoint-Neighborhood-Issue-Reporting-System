import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AnimateOnScrollDirective } from '../../../shared/directives/animate-on-scroll.directive';
import { InfoPageLayoutComponent } from '../shared/info-page-layout/info-page-layout.component';

interface StatItem {
  value: string;
  label: string;
}

export type CategoryId = 'pothole' | 'streetlight' | 'garbage' | 'water_leak' | 'graffiti' | 'other';

export interface CategoryItem {
  id: CategoryId;
  name: string;
}

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [RouterLink, AnimateOnScrollDirective, InfoPageLayoutComponent],
  templateUrl: './about.html'
})
export class AboutComponent {
  readonly stats: StatItem[] = [
    { value: '6',    label: 'Issue categories covered' },
    { value: '24 h', label: 'Average first response' },
    { value: '200 m', label: 'Duplicate detection radius' },
    { value: 'Free', label: 'Always free for residents' }
  ];

  readonly categories: CategoryItem[] = [
    { id: 'pothole',     name: 'Pothole' },
    { id: 'streetlight', name: 'Streetlight' },
    { id: 'garbage',     name: 'Garbage' },
    { id: 'water_leak',  name: 'Water leak' },
    { id: 'graffiti',    name: 'Graffiti' },
    { id: 'other',       name: 'Other' }
  ];
}
