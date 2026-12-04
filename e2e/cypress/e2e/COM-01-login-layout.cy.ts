// COM-01 — the login page is rendered outside the application shell.
describe('COM-01 — login outside the shell', () => {
  it('shows neither sidebar nor app bar on /login', () => {
    cy.visit('/login');
    cy.get('[data-cy=login-form]').should('be.visible');
    cy.get('[data-cy=app-sidenav]').should('not.be.visible');
    cy.get('mat-toolbar.app-bar').should('not.exist');
  });

  it('restores the shell, with the user block, after sign-in', () => {
    cy.visit('/login');
    cy.get('[data-cy=login-username]').type('auditeur');
    cy.get('[data-cy=login-password]').type('demo');
    cy.get('[data-cy=login-submit]').click();
    cy.get('[data-cy=app-sidenav]').should('be.visible');
    cy.get('[data-cy=app-user]').should('be.visible');
  });
});
