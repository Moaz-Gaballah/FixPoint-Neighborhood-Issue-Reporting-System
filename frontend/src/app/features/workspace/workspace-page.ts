import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

@Component({
  selector: 'app-workspace-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-6 py-16 text-[#1c352b]">
      <p class="text-[11px] font-bold uppercase tracking-[0.08em] text-[#236650]">Fixpoint</p>
      <h1 class="mt-2 font-serif text-4xl font-bold">{{ heading }}</h1>
      <p class="mt-3 text-sm leading-relaxed text-[#5a6b63]">{{ body }}</p>
      <a routerLink="/landing" class="mt-8 font-bold text-[#236650] underline underline-offset-2">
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
