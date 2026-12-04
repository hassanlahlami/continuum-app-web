// UI-03 — analytical charts: rendered as SVG, same values available as a table, themable, accessible.
describe('UI-03 — charts', () => {
  beforeEach(() => cy.viewport(1280, 800));

  it('draws the detection trend and control health with their values', () => {
    cy.visit('/ccm/overview');
    cy.get('[data-cy=ccm-trend] svg').should('be.visible');
    cy.get('[data-cy=ccm-health-chart] svg').should('be.visible');
    cy.get('[data-cy=ccm-trend] summary').click();
    cy.get('[data-cy=ccm-trend-point]').should('have.length', 3).first().should('contain', '10/09').and('contain', '2');
    cy.get('[data-cy=ccm-health-point]').should('have.length.greaterThan', 0);
  });

  it('repaints when the theme changes and stays accessible', () => {
    cy.visit('/ccm/overview');
    cy.get('html').invoke('attr', 'data-theme', 'light');
    cy.get('[data-cy=ccm-trend] svg').invoke('html').then((light) => {
      cy.get('html').invoke('attr', 'data-theme', 'dark');
      cy.get('[data-cy=ccm-trend] svg').invoke('html').should('not.eq', light);
    });
    cy.injectAxe();
    cy.checkA11y('[data-cy=ccm-trend]');
  });

  it('shows a compact trend on the home page', () => {
    cy.visit('/');
    cy.get('[data-cy=home-trend] svg').should('be.visible');
    cy.get('[data-cy=home-trend-point]').should('have.length', 3);
  });
});
