import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { InfoPageLayoutComponent } from '../shared/info-page-layout/info-page-layout.component';
import { FaqAccordionItemComponent } from './faq-accordion-item';

export interface FaqItem {
  question: string;
  answer: string;
}

export interface FaqCategory {
  label: string;
  items: readonly FaqItem[];
}

@Component({
  selector: 'app-faq',
  standalone: true,
  imports: [RouterLink, InfoPageLayoutComponent, FaqAccordionItemComponent],
  templateUrl: './faq.html'
})
export class FaqComponent {
  readonly faqCategories: readonly FaqCategory[] = [
    {
      label: 'Reporting',
      items: [
        {
          question: 'How do I report an issue?',
          answer: "Open FixPoint and tap 'Report an issue'. Follow the three-step flow: take or upload a photo of the problem, drop a pin on the map at the exact location, then write a one-line description. Submit and your report is on its way to the right local team."
        },
        {
          question: 'What types of issues can I report?',
          answer: 'FixPoint handles six categories: Potholes, Broken streetlights, Garbage/waste overflow, Water leaks, Graffiti, and Other public infrastructure problems. For private property disputes, please contact the owner directly.'
        },
        {
          question: 'Do I need a photo?',
          answer: 'A photo greatly helps the repair team identify the problem quickly, but it is optional. You can submit a report with just a location and description.'
        },
        {
          question: 'How many photos can I attach to a report?',
          answer: 'You can attach up to five photos (JPEG or PNG) to show both a close-up of the issue and the surrounding street context.'
        },
        {
          question: 'Should I report life-threatening emergencies here?',
          answer: 'No. For immediate hazards like downed power lines, gas leaks, or severe flooding, contact your local emergency services first so crews can respond right away.'
        }
      ]
    },
    {
      label: 'Tracking',
      items: [
        {
          question: 'How do I track the status of my report?',
          answer: "Go to your dashboard and click 'Track my reports'. Each report shows a live timeline with four stages: Received, Assigned, In Progress, and Resolved. You will receive an update each time the status changes."
        },
        {
          question: 'What do the report statuses mean?',
          answer: 'Received means your report has been logged. Assigned means it has been routed to the responsible team. In Progress means a crew is actively working on it. Resolved means the issue has been fixed and verified.'
        },
        {
          question: 'Can I edit a report after submitting?',
          answer: 'Report content cannot be edited after submission to preserve the integrity of the record. If you made an error, you can delete the report and submit a new one from your dashboard.'
        },
        {
          question: 'How long does it take for an issue to be resolved?',
          answer: 'Response and resolution targets depend on issue priority and local crew schedules. City administrators configure target windows for urgent, standard, and low-priority reports.'
        }
      ]
    },
    {
      label: 'Duplicates & Support',
      items: [
        {
          question: 'What happens if someone already reported the same issue?',
          answer: "FixPoint automatically checks for existing reports within 200 metres of your map pin in the same category. If a match is found, you can +1 vote to support the existing report instead of creating a duplicate. More votes raise the report's priority."
        },
        {
          question: 'How does the 200 m duplicate detection work?',
          answer: 'When you place your map pin, FixPoint queries our database using PostGIS spatial functions to find open reports of the same category within a 200 m radius. This prevents duplicates and aggregates community support behind a single report.'
        },
        {
          question: 'Can I still submit a new report if a duplicate was found?',
          answer: 'Yes. If you believe your situation is distinct enough to warrant a separate report, dismiss the duplicate suggestions and submit normally.'
        },
        {
          question: 'Does supporting an existing report really help?',
          answer: 'Yes. Every +1 vote increases the community priority count on that report, helping city staff spot high-impact neighborhood issues first.'
        }
      ]
    },
    {
      label: 'Privacy',
      items: [
        {
          question: 'Will my name appear on the public map?',
          answer: 'By default, your name is shown alongside your public reports on the map. If you prefer anonymity, switch the report to Private mode before submitting — your name will be hidden from the public, though the report location and description remain visible.'
        },
        {
          question: 'Who can see my reports?',
          answer: 'Public reports are visible to all FixPoint users and to the local authorities handling them. Private reports are hidden from the public map but are still transmitted to the relevant authority so the problem can be fixed.'
        },
        {
          question: 'What data does FixPoint store about me?',
          answer: 'FixPoint stores your name, email, the locations and descriptions of your reports, any photos you upload, and your +1 votes. See our Privacy Policy for the full details and your rights.'
        }
      ]
    },
    {
      label: 'Accounts',
      items: [
        {
          question: 'Do I need an account to use FixPoint?',
          answer: 'Yes. Creating a free account lets you submit reports, support nearby issues, and follow live repair updates in your dashboard.'
        },
        {
          question: 'How do I create an account?',
          answer: "Click 'Sign up' on the homepage. You can register with your email and a password, or sign in instantly with your Google account."
        },
        {
          question: 'What if I forget my password?',
          answer: "Select 'Forgot password?' on the login screen and enter your email address. We'll send a reset link so you can choose a new password."
        },
        {
          question: 'How do I delete my account?',
          answer: "Go to Account Settings and choose 'Delete account'. This permanently removes your profile and personal data within 30 days. Your public reports will remain on the map attributed to 'Anonymous' unless you delete them first."
        }
      ]
    }
  ];
}
