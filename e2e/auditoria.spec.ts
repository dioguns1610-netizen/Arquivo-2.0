import { test, expect, hasCredentials, login } from "./helpers";

test.describe("Fluxo de Auditoria", () => {
  test.skip(!hasCredentials, "Defina E2E_EMAIL e E2E_PASSWORD (usuário com perfil master/admin/auditor)");

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("página de auditoria é acessível para perfis autorizados", async ({ page }) => {
    await page.goto("/auditoria");
    // Permanece na rota de auditoria (não redirecionado por falta de permissão)
    await expect(page).toHaveURL(/\/auditoria/, { timeout: 15_000 });
    // O conteúdo é carregado de forma preguiçosa — algo da página deve aparecer
    await expect(page.locator("body")).toContainText(/auditoria|log|registro/i, {
      timeout: 15_000,
    });
  });
});
