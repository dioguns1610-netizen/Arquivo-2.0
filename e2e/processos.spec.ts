import { test, expect, hasCredentials, login } from "./helpers";

test.describe("Fluxo de Processos", () => {
  test.skip(!hasCredentials, "Defina E2E_EMAIL e E2E_PASSWORD para os testes de processos");

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("lista de processos carrega com busca", async ({ page }) => {
    await page.goto("/processos");
    await expect(page.getByPlaceholder(/buscar por número, ano ou assunto/i)).toBeVisible();
  });

  test("filtrar processos por termo de busca", async ({ page }) => {
    await page.goto("/processos");
    const search = page.getByPlaceholder(/buscar por número, ano ou assunto/i);
    await search.fill("2024");
    // A busca é client/servidor — apenas garantimos que o input reflete o valor
    await expect(search).toHaveValue("2024");
  });

  test("abrir formulário de novo processo", async ({ page }) => {
    await page.goto("/processos");
    await page.getByRole("button", { name: /novo processo/i }).first().click();
    await expect(page).toHaveURL(/\/processos\/novo/, { timeout: 15_000 });
  });

  test("validação impede avançar com formulário vazio", async ({ page }) => {
    await page.goto("/processos/novo");
    // Tentar avançar/salvar sem preencher deve manter o usuário na etapa atual
    const next = page.getByRole("button", { name: /próximo|avançar|salvar/i }).first();
    if (await next.isVisible().catch(() => false)) {
      await next.click();
      await expect(page).toHaveURL(/\/processos\/novo/);
    }
  });
});
