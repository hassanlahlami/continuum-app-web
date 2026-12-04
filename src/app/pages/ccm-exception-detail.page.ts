import { Component, ElementRef, OnInit, inject, signal, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { AvailableAction, CcmException } from '../../../libs/api-clients/ccm';
import { CcmFacade } from '../ccm.facade';
import { EvidenceTrailComponent, TrailStep } from '../shared/evidence-trail.component';

/**
 * Détail d'une exception CCM (§5.3, D34) : résumé, contrôle, criticité, enregistrement source du CBS, et
 * les <strong>actions de triage</strong> décidées par le serveur ({@code availableActions} — retenir /
 * écarter / affecter / rouvrir). Écarter exige une justification. Une exception <em>retenue</em> peut être
 * convertie en constat candidat (§5.3). Le front n'invente aucune règle (D32). Composants Material (--ct-*).
 */
@Component({
  selector: 'ct-ccm-exception-detail',
  standalone: true,
  imports: [
    RouterLink,
    MatCardModule,
    MatChipsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    DatePipe,
    EvidenceTrailComponent,
  ],
  template: `
    <section>
      <a mat-button routerLink="/ccm"><mat-icon>arrow_back</mat-icon> Flux d'exceptions</a>
      @if (exc(); as e) {
        <div class="record">
        <div>
        <mat-card appearance="outlined" class="block">
          <mat-card-header>
            <mat-card-title data-cy="ccm-exc-summary">{{ e.summary || e.controlCode }}</mat-card-title>
            <mat-card-subtitle>
              <code>{{ e.controlCode }}</code>
              @if (e.controlLabel) { · {{ e.controlLabel }} }
              · Détectée le {{ e.detectedAt | date: 'medium' }}
            </mat-card-subtitle>
          </mat-card-header>
          <mat-card-content>
            <mat-chip-set>
              <mat-chip disableRipple data-cy="ccm-exc-status">{{ e.status.label }}</mat-chip>
              @if (e.criticality; as c) {
                <mat-chip disableRipple [attr.data-criticality]="c.code">{{ c.label }}</mat-chip>
              }
            </mat-chip-set>

            <dl class="info" data-cy="ccm-exc-info">
              @if (e.unit; as u) { <dt>Unité</dt><dd>{{ u.label }}</dd> }
              @if (e.amount; as m) { <dt>Montant</dt><dd class="amount">{{ money(m) }}</dd> }
              @if (e.assignee; as a) {
                <dt>Affectée à</dt>
                <dd>{{ a.displayName }}@if (a.positionLabel) { <span class="muted"> · {{ a.positionLabel }}</span> }</dd>
              }
              @if (e.runId) { <dt>Exécution</dt><dd><code>{{ e.runId }}</code></dd> }
            </dl>

            @if (e.sourceRecord) {
              <span class="meta-label">Enregistrement source (CBS)</span>
              <dl class="source" data-cy="ccm-source-record">
                @for (entry of sourceEntries(e); track entry.key) {
                  <dt>{{ entry.key }}</dt><dd>{{ entry.value }}</dd>
                }
              </dl>
            }
            @if (e.dismissalJustification) {
              <p data-cy="ccm-exc-justification">Motif d'écart : {{ e.dismissalJustification }}</p>
            }
            @if (e.findingId) {
              <p data-cy="ccm-exc-finding">Converti en constat : <code>{{ e.findingId }}</code></p>
            }
            @if (error(); as msg) {
              <p class="error" role="alert" data-cy="ccm-action-error">{{ msg }}</p>
            }
          </mat-card-content>
        </mat-card>

        @if (e.relatedRecords?.length) {
          <mat-card appearance="outlined" class="block" data-cy="ccm-related-records">
            <mat-card-header><mat-card-title>Enregistrements liés ({{ e.relatedRecords?.length }})</mat-card-title></mat-card-header>
            <mat-card-content>
              <ul class="related">
                @for (rec of e.relatedRecords; track $index) {
                  <li>
                    @for (entry of recordEntries(rec); track entry.key) {
                      <span class="pair"><span class="k">{{ entry.key }}</span> {{ entry.value }}</span>
                    }
                  </li>
                }
              </ul>
            </mat-card-content>
          </mat-card>
        }

        <mat-card appearance="outlined" class="block">
          <mat-card-header><mat-card-title>Triage</mat-card-title></mat-card-header>
          <mat-card-content>
            <mat-form-field appearance="outline" class="full">
              <mat-label>Justification (écart)</mat-label>
              <textarea matInput #justif data-cy="ccm-justification" rows="2"></textarea>
            </mat-form-field>
          </mat-card-content>
          @if (e.availableActions?.length) {
            <mat-card-actions align="end" data-cy="ccm-actions">
              @for (action of e.availableActions; track action.code) {
                @if (action.style === 'primary') {
                  <button mat-flat-button color="primary" [attr.data-cy]="'ccm-action-' + action.code"
                          [disabled]="busy()" (click)="run(e, action, justif.value)">{{ action.label }}</button>
                } @else {
                  <button mat-stroked-button [attr.data-cy]="'ccm-action-' + action.code"
                          [disabled]="busy()" (click)="run(e, action, justif.value)">{{ action.label }}</button>
                }
              }
            </mat-card-actions>
          }
        </mat-card>

        <!-- Une seule conversion : après elle, il ne reste que le lien vers le constat créé. -->
        @if (e.status.code === 'RETAINED' && (!e.findingId || convertedRoute())) {
          <mat-card appearance="outlined" class="block" data-cy="ccm-convert-box">
            <mat-card-header><mat-card-title>Convertir en constat</mat-card-title></mat-card-header>
            <mat-card-content>
              @if (!e.findingId) {
                <mat-form-field appearance="outline" class="full">
                  <mat-label>Mission d'accueil</mat-label>
                  <input matInput #mission data-cy="ccm-convert-mission" [value]="defaultMissionId" />
                </mat-form-field>
              }
              @if (convertedRoute(); as r) {
                <p data-cy="ccm-converted">Constat créé : <a [routerLink]="[r]">voir</a></p>
              }
            </mat-card-content>
            @if (!e.findingId) {
            <mat-card-actions align="end">
              <button mat-flat-button color="primary" type="button" data-cy="ccm-convert"
                      [disabled]="busy()" (click)="convert(e)">Convertir en constat</button>
            </mat-card-actions>
            }
          </mat-card>
        }
        </div>
        <aside><ct-evidence-trail [steps]="trail(e)" /></aside>
        </div>
      } @else {
        <p>Chargement…</p>
      }
    </section>
  `,
  styles: [
    `
      .block { margin-top: var(--ct-space-4); }
      .full { width: 100%; max-width: 420px; }
      code { font-family: var(--ct-font-mono); }
      .info { display: grid; grid-template-columns: max-content 1fr; gap: var(--ct-space-1) var(--ct-space-4); margin: var(--ct-space-3) 0 0; }
      .info dt { color: var(--ct-color-muted); } .info dd { margin: 0; font-weight: 600; }
      .info dd.amount { font-variant-numeric: tabular-nums; }
      .muted { color: var(--ct-color-muted); font-weight: 400; }
      .meta-label { display: block; color: var(--ct-color-muted); font-size: 0.8rem; margin: var(--ct-space-3) 0 var(--ct-space-1); }
      .source { display: grid; grid-template-columns: max-content 1fr; gap: var(--ct-space-1) var(--ct-space-4); margin: 0; }
      .source dt { color: var(--ct-color-muted); } .source dd { margin: 0; font-family: var(--ct-font-mono); }
      .related { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--ct-space-2); }
      .related li { display: flex; flex-wrap: wrap; gap: var(--ct-space-1) var(--ct-space-4); padding: var(--ct-space-2) 0; border-bottom: 1px solid var(--ct-color-border); }
      .related li:last-child { border-bottom: 0; }
      .pair { font-family: var(--ct-font-mono); font-size: 0.85rem; }
      .pair .k { color: var(--ct-color-muted); }
      .error { color: var(--ct-red-700); }
    `,
  ],
})
export class CcmExceptionDetailPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly facade = inject(CcmFacade);
  readonly exc = signal<CcmException | null>(null);
  readonly error = signal<string | null>(null);
  readonly busy = signal(false);
  readonly convertedRoute = signal<string | null>(null);
  /** Mission de surveillance continue de démonstration (§5.5) — pré-remplie pour faciliter le triage. */
  readonly defaultMissionId = 'f1111111-1111-1111-1111-111111111101';
  private id = '';
  private readonly missionInput = viewChild<ElementRef<HTMLInputElement>>('mission');

  ngOnInit(): void {
    this.id = this.route.snapshot.paramMap.get('exceptionId') ?? '';
    if (this.id) {
      this.facade.getException(this.id).subscribe((e) => this.exc.set(e));
    }
  }

  /** Étapes du fil de preuve, déduites de ce que le serveur renvoie. */
  trail(e: CcmException): TrailStep[] {
    const triaged = e.status.code !== 'NEW';
    return [
      { label: 'Détectée', detail: e.controlLabel ?? e.controlCode, done: true },
      { label: triaged ? e.status.label : 'Triage à faire', done: triaged },
      { label: 'Constat', detail: e.findingId ? 'Créé dans la mission' : 'Pas encore créé', done: !!e.findingId },
    ];
  }

  sourceEntries(e: CcmException): { key: string; value: string }[] {
    return this.recordEntries(e.sourceRecord);
  }

  recordEntries(record?: { [key: string]: unknown }): { key: string; value: string }[] {
    return record ? Object.entries(record).map(([key, value]) => ({ key, value: String(value) })) : [];
  }

  /** Montant lisible avec devise (le serveur fournit `amount` en chaîne décimale, §5.3). */
  money(m: { amount: string; currency: string }): string {
    const n = Number(m.amount);
    const formatted = Number.isFinite(n) ? n.toLocaleString('fr-FR') : m.amount;
    return `${formatted} ${m.currency}`;
  }

  /** Exécute une action de triage décidée par le serveur ; écarter envoie la justification saisie. */
  run(exc: CcmException, action: AvailableAction, justification: string): void {
    this.busy.set(true);
    this.error.set(null);
    const comment = action.code === 'dismiss' ? justification : undefined;
    this.facade.performAction(exc.id, action.code, exc.version, comment).subscribe({
      next: () => {
        // La réponse d'action est partielle (ni piste source ni date) : on relit le détail complet.
        this.facade.getException(exc.id).subscribe((e) => this.exc.set(e));
        this.busy.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(this.messageFor(err));
        this.busy.set(false);
      },
    });
  }

  convert(exc: CcmException): void {
    const missionId = this.missionInput()?.nativeElement.value ?? this.defaultMissionId;
    this.busy.set(true);
    this.error.set(null);
    this.facade.convert(exc.id, missionId).subscribe({
      next: (result) => {
        this.convertedRoute.set(result.route ?? '/missions');
        this.facade.getException(exc.id).subscribe((e) => this.exc.set(e));
        this.busy.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(this.messageFor(err));
        this.busy.set(false);
      },
    });
  }

  private messageFor(err: HttpErrorResponse): string {
    switch (err.status) {
      case 403:
        return 'Action non autorisée sur cette exception.';
      case 409:
        return err.error?.detail ?? 'Action en conflit (état incompatible ou déjà traitée).';
      case 422:
        return err.error?.detail ?? 'Justification requise pour écarter.';
      case 404:
        return 'Exception introuvable.';
      default:
        return "Échec de l'action. Réessayez.";
    }
  }
}
