import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

@Component({
  selector: 'app-workspace-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="mx-auto flex min-h-screen max-w-lg flex-col justify-center bg-canvas px-6 py-16 font-sans text-ink">
      <h1 class="text-3xl font-bold tracking-tight sm:text-4xl">{{ heading }}</h1>
      <p class="mt-3 text-base leading-relaxed text-ink-secondary">{{ body }}</p>
      <a routerLink="/landing" class="mt-8 inline-flex min-h-[44px] items-center font-semibold text-primary underline underline-offset-4 hover:text-primary-hover">
        Back to home
      </a>
    </main>
  `
})
export class WorkspacePage {
  private readonly data = inject(ActivatedRoute).snapshot.data;
  protected readonly heading = String(this.data['heading'] ?? 'Fixpoint');
  protected readonly body = String(this.data['body'] ?? '');
}
