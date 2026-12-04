// UI-02 — one control height, primary action beside the title, readable dropdown.
const heightOf = (selector: string) => cy.get(selector).then(($e) => ($e[0] as HTMLElement).offsetHeight); // layout height: unaffected by the open animation

describe('UI-02 — controls and placement', () => {
  beforeEach(() => cy.viewport(1280, 800));

  it('aligns filter fields and buttons on the same height', () => {
    cy.visit('/findings');
    heightOf('[data-cy=findings-apply]').should('eq', 40);
    heightOf('[data-cy=findings-reset]').should('eq', 40);
    heightOf('form.filters .mat-mdc-text-field-wrapper').should('eq', 40);
  });

  it('puts the primary page action to the right of the title', () => {
    cy.visit('/missions');
    cy.get('header.page-head h1').then(($h) => {
      const title = $h[0].getBoundingClientRect();
      cy.get('[data-cy=mission-new]').then(($b) => {
        const button = $b[0].getBoundingClientRect();
        expect(button.left).to.be.greaterThan(title.right);
        expect(Math.abs(button.top + button.height / 2 - (title.top + title.height / 2))).to.be.lessThan(8);
      });
    });
  });

  it('shows dropdown options at a comfortable, consistent size', () => {
    cy.visit('/findings');
    cy.get('form.filters mat-select').first().click();
    heightOf('.mat-mdc-select-panel mat-option:first-child').should('eq', 36);
    cy.get('.mat-mdc-select-panel').should('have.css', 'border-top-width', '1px');
  });
});
