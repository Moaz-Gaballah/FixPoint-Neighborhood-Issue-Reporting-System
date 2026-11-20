import { CommonModule } from '@angular/common';
import {
  Component,
  ElementRef,
  ViewChild,
  computed,
  inject,
  signal
} from '@angular/core';
import { ContactService } from './contact.service';

// Pure helper (export for PBT)
export function isValidEmail(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  const at = trimmed.lastIndexOf('@');
  if (at < 1) return false;
  const domain = trimmed.slice(at + 1);
  if (!domain) return false;
  return domain.includes('.');
}

// Field limits
const MAX_NAME = 100;
const MAX_EMAIL = 254;
const MAX_SUBJECT = 200;
const MAX_MESSAGE = 2000;

@Component({
  selector: 'app-contact-form',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './contact-form.html'
})
export class ContactFormComponent {
  private readonly contactService = inject(ContactService);

  readonly name = signal('');
  readonly email = signal('');
  readonly subject = signal('');
  readonly message = signal('');

  readonly nameTouched = signal(false);
  readonly emailTouched = signal(false);
  readonly subjectTouched = signal(false);
  readonly messageTouched = signal(false);
  readonly submittedOnce = signal(false);

  readonly isSubmitting = signal(false);
  readonly submitError = signal(false);
  readonly submitSuccess = signal(false);

  readonly maxName = MAX_NAME;
  readonly maxEmail = MAX_EMAIL;
  readonly maxSubject = MAX_SUBJECT;
  readonly maxMessage = MAX_MESSAGE;

  // Input handlers — slice to field limit
  onNameInput(event: Event): void {
    this.name.set((event.target as HTMLInputElement).value.slice(0, MAX_NAME));
  }
  onEmailInput(event: Event): void {
    this.email.set((event.target as HTMLInputElement).value.slice(0, MAX_EMAIL));
  }
  onSubjectInput(event: Event): void {
    this.subject.set((event.target as HTMLInputElement).value.slice(0, MAX_SUBJECT));
  }
  onMessageInput(event: Event): void {
    this.message.set((event.target as HTMLTextAreaElement).value.slice(0, MAX_MESSAGE));
  }

  // Computed errors (null = valid)
  readonly nameError = computed(() => {
    if (!this.nameTouched() && !this.submittedOnce()) return null;
    if (!this.name().trim()) return 'Please enter your name.';
    return null;
  });

  readonly emailError = computed(() => {
    if (!this.emailTouched() && !this.submittedOnce()) return null;
    if (!this.email().trim()) return 'Please enter your email address.';
    if (!isValidEmail(this.email())) return 'Please enter a valid email address.';
    return null;
  });

  readonly subjectError = computed(() => {
    if (!this.subjectTouched() && !this.submittedOnce()) return null;
    if (!this.subject().trim()) return 'Please enter a subject.';
    return null;
  });

  readonly messageError = computed(() => {
    if (!this.messageTouched() && !this.submittedOnce()) return null;
    if (!this.message().trim()) return 'Please write a message.';
    return null;
  });

  @ViewChild('nameInput') private nameInputRef?: ElementRef<HTMLInputElement>;
  @ViewChild('emailInput') private emailInputRef?: ElementRef<HTMLInputElement>;
  @ViewChild('subjectInput') private subjectInputRef?: ElementRef<HTMLInputElement>;
  @ViewChild('messageInput') private messageInputRef?: ElementRef<HTMLTextAreaElement>;

  onSubmit(): void {
    this.submittedOnce.set(true);
    this.nameTouched.set(true);
    this.emailTouched.set(true);
    this.subjectTouched.set(true);
    this.messageTouched.set(true);

    if (this.nameError()) { this.nameInputRef?.nativeElement.focus(); return; }
    if (this.emailError()) { this.emailInputRef?.nativeElement.focus(); return; }
    if (this.subjectError()) { this.subjectInputRef?.nativeElement.focus(); return; }
    if (this.messageError()) { this.messageInputRef?.nativeElement.focus(); return; }

    this.isSubmitting.set(true);
    this.submitError.set(false);

    this.contactService.submitContactForm({
      name: this.name().trim(),
      email: this.email().trim(),
      subject: this.subject().trim(),
      message: this.message().trim()
    }).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.submitSuccess.set(true);
        // Reset on success
        this.name.set('');
        this.email.set('');
        this.subject.set('');
        this.message.set('');
        this.nameTouched.set(false);
        this.emailTouched.set(false);
        this.subjectTouched.set(false);
        this.messageTouched.set(false);
        this.submittedOnce.set(false);
      },
      error: () => {
        this.isSubmitting.set(false);
        this.submitError.set(true); // preserve field values
      }
    });
  }
}
