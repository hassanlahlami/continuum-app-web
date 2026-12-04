// UI-01 — the evidence trail shows how far a detection has travelled towards a finding.
const step = (n: number) => cy.get('[data-cy=evidence-trail] li').eq(n);

describe('UI-01 — evidence trail', () => {
  beforeEach(() => cy.viewport(1280, 800));

  it('follows an exception from detection to finding', () => {
    cy.visit('/ccm/exceptions/ce000000-0000-0000-0000-0000000000e1');
    cy.get('[data-cy=evidence-trail] li').should('have.length', 3);
    step(0).should('have.attr', 'data-done', 'true').and('contain', 'Détectée');
    step(1).should('have.attr', 'data-done', 'false');
    cy.get('[data-cy=ccm-action-retain]').click();
    step(1).should('have.attr', 'data-done', 'true').and('contain', 'Retenue');
    step(2).should('have.attr', 'data-done', 'false');
    cy.get('[data-cy=ccm-convert]').click();
    step(2).should('have.attr', 'data-done', 'true');
  });

  it('shows the origin and validation state of a finding, accessibly', () => {
    cy.visit('/missions/9b2d7e4a-1c3f-4a6b-8d5e-7f0a1b2c3d4e/findings/c1a2b3d4-0000-0000-0000-000000000001');
    cy.get('[data-cy=evidence-trail] li').should('have.length', 3);
    step(2).should('have.attr', 'data-done', 'false');
    cy.injectAxe();
    cy.checkA11y('[data-cy=evidence-trail]');
  });
});
