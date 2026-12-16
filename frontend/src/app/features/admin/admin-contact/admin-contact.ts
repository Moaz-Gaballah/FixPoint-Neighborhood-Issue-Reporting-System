import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { AdminService, ContactSubmission } from '../../../core/services/admin.service';
import { StaffHeaderComponent } from '../../../shared/components/staff-header/staff-header';
import { ErrorStateComponent } from '../../../shared/components/error-state/error-state';

export type InboxFilter = 'open' | 'handled' | 'all';

@Component({
  selector: 'app-admin-contact',
  standalone: true,
  imports: [StaffHeaderComponent, ErrorStateComponent],
  templateUrl: './admin-contact.html'
})
export class AdminContactComponent implements OnInit {
  private readonly adminService = inject(AdminService);
  private readonly destroyRef = inject(DestroyRef);

  readonly messages = signal<ContactSubmission[]>([]);
  readonly totalElements = signal<number>(0);
  readonly totalPages = signal<number>(1);
  readonly currentPage = signal<number>(0);
  readonly pageSize = 20;

  readonly filter = signal<InboxFilter>('open');
  readonly selectedId = signal<number | null>(null);
  readonly mobileDetailOpen = signal<boolean>(false);

  readonly loading = signal<boolean>(true);
  readonly errorMessage = signal<string | null>(null);
  readonly handlingId = signal<number | null>(null);
  readonly actionFeedback = signal<{ type: 'success' | 'error'; message: string } | null>(null);

  readonly selectedMessage = computed<ContactSubmission | null>(() => {
    const items = this.messages();
    if (items.length === 0) {
      return null;
    }
    const id = this.selectedId();
    return items.find((m) => m.id === id) ?? items[0];
  });

  ngOnInit(): void {
    this.loadMessages(0);
  }

  setFilter(next: InboxFilter): void {
    if (this.filter() === next) {
      return;
    }
    this.filter.set(next);
    this.mobileDetailOpen.set(false);
    this.selectedId.set(null);
    this.loadMessages(0);
  }

  loadMessages(page = this.currentPage()): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    const activeFilter = this.filter();
    const handledParam = activeFilter === 'open' ? false : activeFilter === 'handled' ? true : null;

    this.adminService
      .listContactSubmissions({
        handled: handledParam,
        page,
        size: this.pageSize
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: (response) => {
          this.messages.set(response.content);
          this.totalElements.set(response.totalElements);
          this.totalPages.set(Math.max(1, response.totalPages));
          this.currentPage.set(response.number);

          const current = this.selectedId();
          const stillExists = response.content.some((m) => m.id === current);
          if (!stillExists) {
            this.selectedId.set(response.content[0]?.id ?? null);
          }
        },
        error: (err: unknown) => {
          this.errorMessage.set(
            err instanceof Error ? err.message : 'Unable to load contact messages right now.'
          );
        }
      });
  }

  selectMessage(item: ContactSubmission): void {
    this.selectedId.set(item.id);
    this.mobileDetailOpen.set(true);
    this.actionFeedback.set(null);
  }

  closeMobileDetail(): void {
    this.mobileDetailOpen.set(false);
  }

  markAsHandled(item: ContactSubmission): void {
    if (item.handled || this.handlingId() !== null) {
      return;
    }
    this.handlingId.set(item.id);
    this.actionFeedback.set(null);

    this.adminService
      .markContactHandled(item.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.handlingId.set(null))
      )
      .subscribe({
        next: (updated) => {
          if (this.filter() === 'open') {
            this.messages.update((list) => list.filter((m) => m.id !== updated.id));
            this.totalElements.update((count) => Math.max(0, count - 1));
            const nextFirst = this.messages()[0] ?? null;
            this.selectedId.set(nextFirst?.id ?? null);
            if (!nextFirst) {
              this.mobileDetailOpen.set(false);
            }
          } else {
            this.messages.update((list) =>
              list.map((m) => (m.id === updated.id ? updated : m))
            );
          }
          this.actionFeedback.set({
            type: 'success',
            message: `Marked message from ${updated.name} as handled.`
          });
        },
        error: (err: unknown) => {
          this.actionFeedback.set({
            type: 'error',
            message: err instanceof Error ? err.message : 'Could not mark message as handled.'
          });
        }
      });
  }

  goToPage(page: number): void {
    if (page < 0 || page >= this.totalPages() || this.loading()) {
      return;
    }
    this.loadMessages(page);
  }

  mailtoHref(item: ContactSubmission): string {
    const subject = encodeURIComponent(`Re: ${item.subject}`);
    return `mailto:${encodeURIComponent(item.email)}?subject=${subject}`;
  }

  formatDate(iso: string | null): string {
    if (!iso) {
      return '—';
    }
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) {
      return '—';
    }
    return date.toLocaleString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
}
