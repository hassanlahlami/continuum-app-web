import { HttpResponse, bypass, http } from 'msw';
import type { ThemeManifest } from '../api-clients/public';
import { problemJson } from './auth.handlers';

/** Ressources graphiques de la banque de démonstration, servies depuis `public/brand/`. */
const ASSETS: Record<string, string> = {
  'b0000000-0000-0000-0000-000000000001': 'bank-logo.svg',
  'b0000000-0000-0000-0000-000000000002': 'bank-logo-dark.svg',
  'b0000000-0000-0000-0000-000000000003': 'login-visual.svg',
};

export const themeManifestFixture: ThemeManifest = {
  appName: 'Continuum — Banque Démo',
  themeVersion: 1,
  logoAssetId: 'b0000000-0000-0000-0000-000000000001',
  logoDarkAssetId: 'b0000000-0000-0000-0000-000000000002',
  loginImageAssetId: 'b0000000-0000-0000-0000-000000000003',
  locales: ['fr', 'en', 'ar'],
  defaultLocale: 'fr',
};

export const publicHandlers = [
  http.get('*/api/public/theme/manifest', () => {
    const forced = (globalThis as { __ctMock?: { manifest?: string } }).__ctMock?.manifest;
    return forced === 'unavailable' ? problemJson(404, 'Manifeste indisponible') : HttpResponse.json(themeManifestFixture);
  }),
  http.get('*/api/public/assets/:assetId', async ({ params }) => {
    const file = ASSETS[String(params['assetId'])];
    if (!file) return problemJson(404, 'Ressource introuvable');
    const res = await fetch(bypass(new URL(`/brand/${file}`, location.origin)));
    return new HttpResponse(await res.text(), { headers: { 'Content-Type': 'image/svg+xml' } });
  }),
];
