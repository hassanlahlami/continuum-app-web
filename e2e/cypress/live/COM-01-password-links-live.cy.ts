/**
 * LIVE COM-01 — password links against the real BFF (Keycloak :8180 behind it).
 * We do NOT navigate the browser into Keycloak (cross-origin page load is flaky/slow in Cypress):
 * the link's href is requested without following redirects and the 302 to Keycloak is asserted.
 * Read-only: no password is ever submitted.
 */
const followHref = (sel: string) =>
  cy.get(sel, { timeout: 10000 }).should('have.attr', 'href').then((href) => {
    expect(String(href)).to.contain('entity=');
    cy.request({ url: String(href), followRedirect: false }).then((res) => {
      expect(res.status).to.eq(302);
      expect(res.headers.location as string).to.contain('/protocol/openid-connect/auth');
      return res.headers.location as string;
    });
  });

describe('LIVE COM-01 — password links', () => {
  it('login page: « mot de passe oublié » is a valid BFF authorize link (302 to Keycloak)', () => {
    cy.visit('/login');
    followHref('[data-cy=login-forgot-password]');
  });

  it('profile: « changer le mot de passe » requests the update-password action (302 to Keycloak)', () => {
    cy.loginKeycloak();
    cy.visit('/profile');
    followHref('[data-cy=profile-change-password]');
    cy.get('[data-cy=profile-change-password]').should('have.attr', 'href').and('contain', 'action=update-password');
  });
});
