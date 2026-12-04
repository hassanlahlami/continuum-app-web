// COM-01 — branded login screen: identity, language, password helpers, rate limit, outage, mobile, a11y.
type Mock = { __ctMock?: Record<string, string> };
const visit = (mock?: Record<string, string>) =>
  cy.visit('/login', {
    onBeforeLoad: (w) => {
      w.localStorage.removeItem('ct-lang');
      if (mock) (w as unknown as Mock).__ctMock = mock;
    },
  });

describe('COM-01 — login screen', () => {
  beforeEach(() => cy.viewport(1280, 800));

  it('shows the entity identity: logo, platform name and login image', () => {
    visit();
    cy.get('[data-cy=login-app-name]').should('contain', 'Banque Démo');
    for (const el of ['login-logo', 'login-image']) {
      cy.get(`[data-cy=${el}]`).should('be.visible').and(($img) => {
        expect(($img[0] as HTMLImageElement).naturalWidth).to.be.greaterThan(0);
      });
    }
  });

  it('falls back to the default identity when the manifest is unavailable', () => {
    visit({ manifest: 'unavailable' });
    cy.get('[data-cy=login-form]').should('be.visible');
    cy.get('[data-cy=login-app-name]').should('contain', 'Continuum');
    cy.get('[data-cy=login-image]').should('not.exist');
  });

  it('reveals and hides the password', () => {
    visit();
    cy.get('[data-cy=login-password]').should('have.attr', 'type', 'password');
    cy.get('[data-cy=login-reveal]').click().should('have.attr', 'aria-pressed', 'true');
    cy.get('[data-cy=login-password]').should('have.attr', 'type', 'text');
    cy.get('[data-cy=login-reveal]').click();
    cy.get('[data-cy=login-password]').should('have.attr', 'type', 'password');
  });

  it('warns when caps lock is on', () => {
    visit();
    const key = (caps: boolean) =>
      cy.get('[data-cy=login-password]').then(($i) => {
        const win = $i[0].ownerDocument.defaultView!;
        $i[0].dispatchEvent(new win.KeyboardEvent('keyup', { key: 'A', modifierCapsLock: caps, bubbles: true }));
      });
    key(true);
    cy.get('[data-cy=login-capslock]').should('be.visible');
    key(false);
    cy.get('[data-cy=login-capslock]').should('not.exist');
  });

  it('counts down and blocks submission after a 429', () => {
    visit();
    cy.get('[data-cy=login-username]').type('ratelimited');
    cy.get('[data-cy=login-password]').type('demo');
    cy.get('[data-cy=login-submit]').click();
    cy.get('[data-cy=login-error]').should('contain', '30 s');
    cy.get('[data-cy=login-password]').type('demo');
    cy.get('[data-cy=login-submit]').should('be.disabled');
    cy.get('[data-cy=login-error]').should('contain', '28 s');
  });

  it('offers a retry when the service is unavailable', () => {
    visit({ options: 'down' });
    cy.get('[data-cy=login-error]').should('contain', 'Service indisponible');
    cy.window().then((w) => ((w as unknown as Mock).__ctMock = {}));
    cy.get('[data-cy=login-retry]').click();
    cy.get('[data-cy=login-form]').should('be.visible');
    cy.get('[data-cy=login-error]').should('not.exist');
  });

  it('switches language, with right-to-left for Arabic, and remembers it', () => {
    visit();
    cy.get('[data-cy=login-language]').select('en');
    cy.get('[data-cy=login-title]').should('have.text', 'Sign in');
    cy.get('[data-cy=login-language]').select('ar');
    cy.get('[data-cy=login-page]').should('have.attr', 'dir', 'rtl');
    cy.reload();
    cy.get('[data-cy=login-language]').should('have.value', 'ar');
  });

  it('toggles the theme', () => {
    visit();
    cy.get('[data-cy=login-theme]').click();
    cy.get('html').should('have.attr', 'data-theme');
  });

  it('hides the image on small screens', () => {
    cy.viewport(390, 800);
    visit();
    cy.get('[data-cy=login-form]').should('be.visible');
    cy.get('[data-cy=login-image]').should('not.be.visible');
  });

  it('has no accessibility violation, in light and dark', () => {
    visit();
    cy.get('[data-cy=login-form]').should('be.visible');
    cy.injectAxe();
    cy.checkA11y('[data-cy=login-page]');
    cy.get('html').invoke('attr', 'data-theme', 'dark');
    cy.checkA11y('[data-cy=login-page]');
  });
});
