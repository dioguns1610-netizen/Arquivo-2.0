import { test, expect, hasCredentials, login } from "./helpers";

test.describe("Autenticação", () => {
  test("exibe a tela de acesso restrito", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByText(/acesso restrito/i)).toBeVisible();
    await expect(page.getByPlaceholder("seu@municipio.gov")).toBeVisible();
    await expect(page.getByPlaceholder("••••••••")).toBeVisible();
  });

  test("permite alternar para recuperação de senha", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: /esqueceu a senha/i }).click();
    await expect(page.getByText(/recuperar acesso/i)).toBeVisible();
  });

  test("rotas protegidas redirecionam para login quando deslogado", async ({ page }) => {
    await page.goto("/processos");
    await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
  });

  test("login com credenciais válidas entra no painel", async ({ page }) => {
    test.skip(!hasCredentials, "Defina E2E_EMAIL e E2E_PASSWORD para este teste");
    await login(page);
    await expect(page).not.toHaveURL(/\/login/);
  });
});
