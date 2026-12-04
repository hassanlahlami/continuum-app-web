import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ActivatedRoute, Router } from '@angular/router';
import { LoginOptions, LoginResult } from '../../../libs/api-clients/auth';
import { ThemeManifest, ThemeService as PublicThemeApi } from '../../../libs/api-clients/public';
import { AUTH_ENTITY, AuthFacade, problemOf, safeReturnTo } from '../auth/auth.facade';
import { ThemeService } from '../theme.service';
import { LANGUAGE_NAMES, LOGIN_TEXTS, LoginLang, LoginTexts } from './login.i18n';

type Step = 'credentials' | 'mfa';

const DEFAULT_MARK = 'brand/bank-mark.svg';
const LANG_KEY = 'ct-lang';

const assetUrl = (id: string | undefined): string | undefined => (id ? `/api/public/assets/${id}` : undefined);

function storedLang(): LoginLang | undefined {
  try {
    const v = localStorage.getItem(LANG_KEY);
    return v && v in LOGIN_TEXTS ? (v as LoginLang) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * COM-01 — Connexion (D41, contrat public/auth.yaml). Le mode (`rest` | `redirect`) vient de
 * `GET /options` : en `redirect` on navigue vers `/authorize` ; en `rest` on poste les identifiants au BFF
 * (cookie de session HttpOnly, CSRF double-submit). Identifiants faux et compte verrouillé ont le même
 * message (pas d'énumération) ; le mot de passe n'est jamais journalisé ni conservé après l'envoi.
 */
@Component({
  selector: 'ct-login',
  standalone: true,
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule],
  template: `
    <div class="screen" data-cy="login-page" [attr.dir]="lang() === 'ar' ? 'rtl' : 'ltr'" [attr.lang]="lang()">
      <aside class="brand" [class.plain]="!imageUrl()">
        @if (imageUrl(); as src) {
          <img class="brand-image" [src]="src" alt="" data-cy="login-image" />
        }
        <p class="brand-name" data-cy="login-app-name">{{ appName() }}</p>
      </aside>

      <div class="panel">
        <div class="tools">
          @if (languages().length > 1) {
            <select data-cy="login-language" [attr.aria-label]="t().language" (change)="setLang($any($event.target).value)">
              @for (l of languages(); track l) {
                <option [value]="l" [selected]="l === lang()">{{ languageNames[l] }}</option>
              }
            </select>
          }
          <button mat-icon-button type="button" (click)="theme.cycle()" [attr.aria-label]="t().theme" data-cy="login-theme">
            <mat-icon aria-hidden="true">{{ theme.icon() }}</mat-icon>
          </button>
        </div>

        <div class="card">
          <img class="logo" [src]="logoUrl()" [alt]="appName()" data-cy="login-logo" />
          <h1 data-cy="login-title">{{ t().title }}</h1>

          @if (message(); as m) {
            <p class="err" role="alert" data-cy="login-error">{{ m }}</p>
          }

          @if (unavailable()) {
            <button mat-stroked-button type="button" (click)="load()" data-cy="login-retry">{{ t().retry }}</button>
          } @else {
            @if (options(); as o) {
            @if (o.mode === 'rest') {
              @if (step() === 'credentials') {
                <p class="help">{{ t().subtitle }}</p>
                <form [formGroup]="form" (ngSubmit)="submit()" data-cy="login-form">
                  <mat-form-field appearance="outline">
                    <mat-label>{{ t().username }}</mat-label>
                    <input matInput formControlName="username" autocomplete="username" data-cy="login-username" />
                  </mat-form-field>
                  <mat-form-field appearance="outline">
                    <mat-label>{{ t().password }}</mat-label>
                    <input matInput [type]="reveal() ? 'text' : 'password'" formControlName="password"
                           autocomplete="current-password" data-cy="login-password"
                           (keydown)="trackCapsLock($event)" (keyup)="trackCapsLock($event)" />
                    <button mat-icon-button matSuffix type="button" (click)="reveal.set(!reveal())"
                            [attr.aria-label]="t().show" [attr.aria-pressed]="reveal()" data-cy="login-reveal">
                      <mat-icon aria-hidden="true">{{ reveal() ? 'visibility_off' : 'visibility' }}</mat-icon>
                    </button>
                  </mat-form-field>
                  @if (capsLock()) {
                    <p class="warn" role="status" data-cy="login-capslock">{{ t().capsLock }}</p>
                  }
                  <button mat-flat-button type="submit" class="primary"
                          [disabled]="form.invalid || busy() || wait() > 0" data-cy="login-submit">
                    @if (busy()) { <mat-spinner diameter="18" aria-hidden="true" /> }
                    {{ t().submit }}
                  </button>
                </form>
              } @else {
                <p class="help">{{ t().mfaHelp }}</p>
                <form [formGroup]="mfaForm" (ngSubmit)="submitMfa()" data-cy="mfa-form">
                  <mat-form-field appearance="outline">
                    <mat-label>{{ t().code }}</mat-label>
                    <input matInput formControlName="code" inputmode="numeric" autocomplete="one-time-code" data-cy="mfa-code" />
                  </mat-form-field>
                  <button mat-flat-button type="submit" class="primary"
                          [disabled]="mfaForm.invalid || busy() || wait() > 0" data-cy="mfa-submit">
                    @if (busy()) { <mat-spinner diameter="18" aria-hidden="true" /> }
                    {{ t().verify }}
                  </button>
                </form>
              }
            } @else {
              <button mat-flat-button type="button" class="primary" (click)="redirect()" data-cy="login-redirect">
                {{ t().submit }}
              </button>
            }
            @if (step() === 'credentials') {
              <a class="link" [href]="forgotUrl()" data-cy="login-forgot-password">{{ t().forgot }}</a>
              @if (o.ssoProviders.length) {
                <p class="separator"><span>{{ t().or }}</span></p>
                @for (p of o.ssoProviders; track p.alias) {
                  <button mat-stroked-button type="button" (click)="redirect(p.alias)" [attr.data-cy]="'login-sso-' + p.alias">
                    {{ p.label[lang()] ?? p.label.fr }}
                  </button>
                }
              }
            }
            } @else {
              <mat-spinner diameter="32" class="loading" aria-label="…" />
            }
          }
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      :host { display: block; position: fixed; inset: 0; overflow: auto; background: var(--ct-color-bg); color: var(--ct-color-text); }
      .screen { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); min-height: 100%; }
      .brand { position: relative; overflow: hidden; display: flex; align-items: flex-end; }
      .brand.plain { background: linear-gradient(150deg, var(--ct-color-primary), var(--ct-color-primary-hover)); }
      .brand-image { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
      .brand-name {
        position: relative; margin: var(--ct-space-6); padding: var(--ct-space-3) var(--ct-space-4);
        font-family: var(--ct-font-heading); font-size: 1.5rem; font-weight: 700;
        background: var(--ct-color-surface); color: var(--ct-color-text); border-radius: var(--ct-radius-md);
      }
      .panel { display: flex; flex-direction: column; background: var(--ct-color-surface); padding: var(--ct-space-4); }
      .tools { display: flex; justify-content: flex-end; align-items: center; gap: var(--ct-space-2); }
      select {
        font: inherit; color: var(--ct-color-text); background: var(--ct-color-surface);
        border: 1px solid var(--ct-color-border); border-radius: var(--ct-radius-sm); padding: var(--ct-space-1) var(--ct-space-2);
      }
      .card { margin: auto; width: 100%; max-width: 22rem; display: flex; flex-direction: column; gap: var(--ct-space-3); padding-block: var(--ct-space-5); }
      .logo { align-self: flex-start; height: 48px; max-width: 100%; margin-bottom: var(--ct-space-4); }
      h1 { margin: 0; font-family: var(--ct-font-heading); font-size: 1.6rem; }
      .help { margin: 0 0 var(--ct-space-2); color: var(--ct-color-muted); }
      form { display: flex; flex-direction: column; gap: var(--ct-space-2); }
      .primary mat-spinner { display: inline-block; vertical-align: middle; margin-inline-end: var(--ct-space-2); }
      .link { color: var(--ct-color-primary); align-self: flex-start; }
      .warn { margin: 0; color: var(--ct-color-muted); font-size: 0.85rem; }
      .separator { display: flex; align-items: center; gap: var(--ct-space-3); margin: var(--ct-space-2) 0; color: var(--ct-color-muted); }
      .separator::before, .separator::after { content: ''; flex: 1; border-top: 1px solid var(--ct-color-border); }
      .loading { align-self: center; }
      .err { background: var(--ct-red-50); color: var(--ct-red-700); border: 1px solid var(--ct-red-100); border-radius: var(--ct-radius-sm); padding: var(--ct-space-2) var(--ct-space-3); margin: 0; }
      @media (max-width: 860px) {
        .screen { grid-template-columns: minmax(0, 1fr); }
        .brand { display: none; }
      }
    `,
  ],
})
export class LoginPage implements OnInit, OnDestroy {
  private readonly auth = inject(AuthFacade);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);

  private readonly brandApi = inject(PublicThemeApi);
  private readonly entity = inject(AUTH_ENTITY) || undefined;
  protected readonly theme = inject(ThemeService);

  readonly languageNames = LANGUAGE_NAMES;
  readonly manifest = signal<ThemeManifest | undefined>(undefined);
  readonly lang = signal<LoginLang>(storedLang() ?? 'fr');
  readonly t = computed(() => LOGIN_TEXTS[this.lang()]);
  readonly languages = computed<LoginLang[]>(() => (this.manifest()?.locales as LoginLang[] | undefined) ?? ['fr']);
  readonly appName = computed(() => this.manifest()?.appName ?? 'Continuum');
  readonly imageUrl = computed(() => assetUrl(this.manifest()?.loginImageAssetId));
  readonly logoUrl = computed(() => {
    const m = this.manifest();
    const pref = this.theme.theme();
    const dark = pref === 'dark' || (pref === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    return assetUrl((dark ? m?.logoDarkAssetId : undefined) ?? m?.logoAssetId) ?? DEFAULT_MARK;
  });

  readonly options = signal<LoginOptions | undefined>(undefined);
  readonly step = signal<Step>('credentials');
  readonly error = signal<keyof LoginTexts | undefined>(undefined);
  readonly wait = signal(0);
  readonly busy = signal(false);
  readonly unavailable = signal(false);
  readonly reveal = signal(false);
  readonly capsLock = signal(false);
  /** Message affiché, traduit à la volée : suit la langue et le compte à rebours. */
  readonly message = computed(() => {
    if (this.unavailable()) return this.t().unavailable;
    if (this.wait() > 0) return this.t().rateLimited.replace('{s}', String(this.wait()));
    const key = this.error();
    return key ? this.t()[key] : undefined;
  });
  private challengeId = '';
  private timer?: ReturnType<typeof setInterval>;

  readonly form = this.fb.nonNullable.group({
    username: ['', Validators.required],
    password: ['', Validators.required],
  });
  readonly mfaForm = this.fb.nonNullable.group({ code: ['', [Validators.required, Validators.pattern(/^\d{6,8}$/)]] });

  private get returnTo(): string {
    return safeReturnTo(this.route.snapshot.queryParamMap.get('returnTo'));
  }

  ngOnInit(): void {
    // Identité de l'entité : facultative, l'écran reste utilisable sans elle.
    this.brandApi.getThemeManifest(this.entity).subscribe({
      next: (m) => {
        this.manifest.set(m);
        if (!storedLang() && m.defaultLocale && m.defaultLocale in LOGIN_TEXTS) this.lang.set(m.defaultLocale as LoginLang);
      },
      error: () => this.manifest.set(undefined),
    });
    this.load();
  }

  ngOnDestroy(): void {
    clearInterval(this.timer);
  }

  load(): void {
    this.unavailable.set(false);
    // GET /session pose le cookie XSRF-TOKEN ; si déjà connecté, on repart vers la destination.
    this.auth.refresh().subscribe({
      next: (s) => {
        if (s.authenticated) void this.router.navigateByUrl(this.returnTo);
      },
      error: () => this.unavailable.set(true),
    });
    this.auth.options('app').subscribe({
      next: (o) => this.options.set(o),
      error: () => this.unavailable.set(true),
    });
  }

  setLang(lang: LoginLang): void {
    this.lang.set(lang);
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      // stockage indisponible : le choix vaut pour cette visite.
    }
  }

  trackCapsLock(event: Event): void {
    if (event instanceof KeyboardEvent) this.capsLock.set(event.getModifierState('CapsLock'));
  }

  submit(): void {
    if (this.form.invalid || this.busy() || this.wait() > 0) return;
    const { username, password } = this.form.getRawValue();
    this.run(this.auth.signIn(username, password));
    this.form.controls.password.reset('');
  }

  submitMfa(): void {
    if (this.mfaForm.invalid || this.busy() || this.wait() > 0) return;
    this.run(this.auth.verifyMfa(this.challengeId, this.mfaForm.getRawValue().code));
  }

  forgotUrl(): string {
    return this.auth.forgotPasswordUrl();
  }

  redirect(idp?: string): void {
    window.location.assign(this.auth.redirectLoginUrl(this.returnTo, idp));
  }

  private run(call: ReturnType<AuthFacade['signIn']>): void {
    this.busy.set(true);
    this.error.set(undefined);
    call.subscribe({
      next: (r) => {
        this.busy.set(false);
        this.onResult(r);
      },
      error: (err: HttpErrorResponse) => {
        this.busy.set(false);
        this.fail(err);
      },
    });
  }

  private onResult(r: LoginResult): void {
    switch (r.status) {
      case 'AUTHENTICATED':
        void this.router.navigateByUrl(this.returnTo);
        break;
      case 'MFA_REQUIRED':
        this.challengeId = r.challengeId;
        this.step.set('mfa');
        break;
      case 'ACTION_REQUIRED':
        window.location.assign(r.redirectUrl);
        break;
    }
  }

  private fail(err: HttpErrorResponse): void {
    const p = problemOf(err);
    if (p?.reason === 'rate-limited') {
      const seconds = Number(err.headers?.get('Retry-After'));
      if (seconds > 0) this.countDown(seconds);
      else this.error.set('rateLimitedLater');
    } else if (p?.reason === 'invalid-credentials') {
      this.error.set(this.step() === 'mfa' ? 'badCode' : 'badCredentials');
    } else {
      this.error.set('failed');
    }
  }

  private countDown(seconds: number): void {
    clearInterval(this.timer);
    this.wait.set(seconds);
    this.timer = setInterval(() => {
      this.wait.update((v) => v - 1);
      if (this.wait() <= 0) clearInterval(this.timer);
    }, 1000);
  }
}
