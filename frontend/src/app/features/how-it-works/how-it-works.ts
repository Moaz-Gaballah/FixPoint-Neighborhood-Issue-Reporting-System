import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AnimateOnScrollDirective } from '../../shared/directives/animate-on-scroll.directive';

interface Step {
  number: string;
  icon: string;
  title: string;
  description: string;
  detail: string;
}

interface FaqItem {
  question: string;
  answer: string;
}

interface TimelineItem {
  step: number;
  label: string;
  sublabel: string;
  done: boolean;
}

@Component({
  selector: 'app-how-it-works',
  standalone: true,
  imports: [RouterLink, AnimateOnScrollDirective],
  templateUrl: './how-it-works.html',
})
export class HowItWorksComponent {
  private readonly router = inject(Router);

  readonly currentYear = new Date().getFullYear();

  readonly steps: readonly Step[] = [
    {
      number: '01',
      icon: 'M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM18.75 10.5h.008v.008h-.008V10.5z',
      title: 'Take a photo',
      description: "Snap it, don't describe it",
      detail: 'Open Fixpoint, tap the camera icon and take a photo of the problem right where you are. One clear photo is worth a thousand words to the repair team.',
    },
    {
      number: '02',
      icon: 'M15 10.5a3 3 0 11-6 0 3 3 0 016 0z M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z',
      title: 'Place a pin',
      description: 'Tell us exactly where',
      detail: 'Drop a pin on the interactive map. Fixpoint shows any similar reports within 200 m, so you can support one that already exists instead of sending a duplicate.',
    },
    {
      number: '03',
      icon: 'M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125 M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10',
      title: 'Describe it in one line',
      description: 'Short note, big impact',
      detail: "Add a one-line description – 'Broken paving slab', 'Leaking drain'. That's it. Submit and we do the rest: routing to the right team, tracking the fix, keeping you posted.",
    },
  ] as const;

  readonly faqs: readonly FaqItem[] = [
    {
      question: 'Do I need an account?',
      answer: 'You can browse the map as a guest. To submit a report or track one you have submitted, you need a free account.',
    },
    {
      question: 'How long does it take for an issue to be fixed?',
      answer: 'That depends on the local authority. Fixpoint notifies you at every status change – Received, Assigned, In Progress, Resolved.',
    },
    {
      question: 'Can I report anonymously?',
      answer: 'Yes. Turn on Private mode when submitting and your name will not appear on the public map.',
    },
    {
      question: 'What happens after I submit?',
      answer: 'Your report is routed to the responsible team. If a duplicate is detected your +1 vote raises its priority instead.',
    },
    {
      question: 'Is Fixpoint free?',
      answer: 'Yes. Free for residents, funded by local authorities who use our dashboard.',
    },
  ] as const;

  readonly timeline: readonly TimelineItem[] = [
    { step: 1, label: 'Received',    sublabel: "We've got it",           done: true  },
    { step: 2, label: 'Assigned',    sublabel: 'Sent to the right team', done: true  },
    { step: 3, label: 'In Progress', sublabel: 'Crews are working on it', done: false },
    { step: 4, label: 'Resolved',    sublabel: 'Fixed and confirmed',    done: false },
  ] as const;

  onReport(): void {
    void this.router.navigate(['/reports/new']);
  }
}
