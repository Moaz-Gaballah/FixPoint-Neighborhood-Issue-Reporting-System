import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth';

interface ProcessStep {
  number: string;
  title: string;
  description: string;
}

interface NeighborhoodStory {
  title: string;
  description: string;
  imageAlt: string;
  imageUrl: string;
}

interface FeatureItem {
  id: 'reporting' | 'tracking' | 'duplicate' | 'support' | 'privacy' | 'accessible';
  title: string;
  description: string;
}

interface ReportStage {
  step: number;
  title: string;
  subtitle: string;
  status: 'completed' | 'current' | 'pending';
}

interface FaqItem {
  question: string;
  answer: string;
}

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './landing.html',
  host: {
    '(document:keydown.escape)': 'closeUserMenu()'
  }
})
export class LandingComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly currentUser = this.authService.currentUser;
  readonly currentYear = new Date().getFullYear();
  readonly userMenuOpen = signal(false);

  readonly firstName = computed(() => {
    const fullName = this.currentUser()?.fullName?.trim();
    if (!fullName) {
      return 'Neighbour';
    }
    return fullName.split(/\s+/)[0] || 'Neighbour';
  });

  readonly howItWorksSteps: ProcessStep[] = [
    {
      number: '01',
      title: 'Take a photo',
      description: 'Snap or choose a photo of the problem. One simple screen, nothing cluttered.'
    },
    {
      number: '02',
      title: 'Place a pin on the map',
      description: "Drop a pin where it is. We'll show similar reports nearby."
    },
    {
      number: '03',
      title: 'Describe it in one line',
      description: 'Add a short note and send it to your local repair teams.'
    }
  ];

  readonly neighborhoodStories: NeighborhoodStory[] = [
    {
      title: 'Safer crossings.',
      description: 'From damaged pavements to safer crossings, make everyday journeys better.',
      imageAlt: 'Repaired pavements and safe pedestrian crossings',
      imageUrl: '/images/pavements.jpeg'
    },
    {
      title: 'Shared spaces.',
      description: 'Add your voice to the local issues that matter to your neighbours.',
      imageAlt: 'Local public sites and vibrant neighbourhood spaces',
      imageUrl: '/images/public_sites.jpg'
    },
    {
      title: 'Brighter walks home.',
      description: "Spot a broken streetlight and follow your report until it's fixed.",
      imageAlt: 'Neighbourhood street illuminated at night with streetlights',
      imageUrl: '/images/egyptian_nights.jpg'
    }
  ];

  readonly features: FeatureItem[] = [
    {
      id: 'reporting',
      title: 'Simple 3-step reporting',
      description: 'A photo, a pin and one line. One uncluttered screen for each step.'
    },
    {
      id: 'tracking',
      title: 'Live status tracking',
      description: 'Follow every report from Received to Assigned, In Progress and Resolved.'
    },
    {
      id: 'duplicate',
      title: 'Duplicate detection',
      description: 'See similar reports nearby and add your support instead of repeating.'
    },
    {
      id: 'support',
      title: 'Support an existing report',
      description: "Add your voice with a +1. More support raises the issue's priority."
    },
    {
      id: 'privacy',
      title: 'Privacy control',
      description: 'Choose whether your report is visible to your neighbours.'
    },
    {
      id: 'accessible',
      title: 'Accessible for everyone',
      description: 'Built to WCAG 2.1 AA: clear contrast, keyboard friendly, screen reader ready.'
    }
  ];

  readonly reportStages: ReportStage[] = [
    {
      step: 1,
      title: 'Received',
      subtitle: "We've got your report",
      status: 'completed'
    },
    {
      step: 2,
      title: 'Assigned',
      subtitle: 'Sent to the right team',
      status: 'completed'
    },
    {
      step: 3,
      title: 'In Progress',
      subtitle: 'Crews are on it',
      status: 'current'
    },
    {
      step: 4,
      title: 'Resolved',
      subtitle: 'Fixed and shared with you',
      status: 'pending'
    }
  ];

  readonly faqs: FaqItem[] = [
    {
      question: 'What if someone has already reported it?',
      answer:
        'Fixpoint shows similar reports nearby. Support an existing report with a +1 instead of repeating it.'
    },
    {
      question: 'How can I follow what happens next?',
      answer:
        "Track your report through Received, Assigned, In Progress and Resolved. You'll always know where things stand."
    },
    {
      question: 'Do I have to upload a photo?',
      answer:
        'No. A clear photo helps crews locate and assess the problem faster, but you can still submit with a map pin and short description.'
    },
    {
      question: 'Can I keep my report private?',
      answer:
        'Yes. Switch visibility to Private before submitting so only you and city maintenance staff can view the report.'
    },
    {
      question: 'What about urgent safety hazards?',
      answer:
        'For immediate emergencies such as downed power lines, gas leaks, or active flooding, call local emergency services directly instead of waiting for a ticket review.'
    }
  ];

  getUserInitials(): string {
    const user = this.currentUser();
    if (!user?.fullName?.trim()) return 'N';

    const names = user.fullName.trim().split(/\s+/);
    if (names.length === 1) return names[0].charAt(0).toUpperCase();

    return (names[0].charAt(0) + names[names.length - 1].charAt(0)).toUpperCase();
  }

  toggleUserMenu(): void {
    this.userMenuOpen.update((open) => !open);
  }

  closeUserMenu(): void {
    this.userMenuOpen.set(false);
  }

  onReportIssue(): void {
    this.closeUserMenu();
    void this.router.navigate(['/reports/new']);
  }

  onTrackReports(): void {
    this.closeUserMenu();
    void this.router.navigate(['/dashboard/reports']);
  }

  logout(): void {
    this.closeUserMenu();
    this.authService.logout();
    void this.router.navigate(['/login']);
  }
}
