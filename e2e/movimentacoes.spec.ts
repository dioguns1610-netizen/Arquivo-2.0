import { test, expect, hasCredentials, login } from "./helpers";

test.describe("Fluxo de Movimentações", () => {
  test.skip(!hasCredentials, "Defina E2E_EMAIL e E2E_PASSWORD para os testes de movimentações");

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("página de movimentações carrega com busca", async ({ page }) => {
    await page.goto("/movimentacoes");
    await expect(page.getByPlaceholder(/buscar por número do processo/i)).toBeVisible();
  });

  test("buscar movimentação por número de processo", async ({ page }) => {
    await page.goto("/movimentacoes");
    const search = page.getByPlaceholder(/buscar por número do processo/i);
    await search.fill("001");
    await expect(search).toHaveValue("001");
  });
});
