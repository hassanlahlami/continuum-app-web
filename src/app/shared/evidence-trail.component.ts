import { Component, input } from '@angular/core';

export interface TrailStep {
  label: string;
  detail?: string;
  done: boolean;
}

/** Fil de preuve : jusqu'où une détection est allée, de l'enregistrement source au constat. */
@Component({
  selector: 'ct-evidence-trail',
  standalone: true,
  template: `
    <nav aria-label="Fil de preuve" data-cy="evidence-trail">
      <h2>Fil de preuve</h2>
      <ol>
        @for (s of steps(); track $index) {
          <li [attr.data-done]="s.done">
            <strong>{{ s.label }}</strong>
            @if (s.detail) { <span>{{ s.detail }}</span> }
          </li>
        }
      </ol>
    </nav>
  `,
  styles: [
    `
      h2 { margin: 0 0 var(--ct-space-4); font-size: 0.95rem; }
      ol { list-style: none; margin: 0; padding: 0; }
      li { position: relative; padding: 0 0 var(--ct-space-5) var(--ct-space-6); display: flex; flex-direction: column; }
      li::before {
        content: ''; position: absolute; left: 0; top: 4px; width: 12px; height: 12px; border-radius: var(--ct-radius-pill);
        border: 2px solid var(--ct-color-muted); background: var(--ct-color-surface);
      }
      li::after { content: ''; position: absolute; left: 7px; top: 22px; bottom: 2px; border-left: 2px solid var(--ct-color-border); }
      li:last-child { padding-bottom: 0; } li:last-child::after { display: none; }
      li[data-done='true']::before { border-color: var(--ct-color-primary); background: var(--ct-color-primary); }
      li[data-done='true']::after { border-color: var(--ct-color-primary); }
      li[data-done='false'] strong { color: var(--ct-color-muted); font-weight: 500; }
      span { color: var(--ct-color-muted); font-size: 0.82rem; overflow-wrap: anywhere; }
    `,
  ],
})
export class EvidenceTrailComponent {
  readonly steps = input.required<TrailStep[]>();
}
