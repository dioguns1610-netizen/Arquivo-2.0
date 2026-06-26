import { test as base, expect, type Page } from "@playwright/test";

/**
 * Shared e2e helpers.
 *
 * Credentials come from env so no secrets live in the repo:
 *   E2E_EMAIL / E2E_PASSWORD  — a seeded user with arquivista/admin role.
 *
 * If credentials are not provided, auth-dependent specs are skipped so the
 * suite still runs (and the public login flow is always exercised).
 */
export const E2E_EMAIL = process.env.E2E_EMAIL ?? "";
export const E2E_PASSWORD = process.env.E2E_PASSWORD ?? "";
export const hasCredentials = Boolean(E2E_EMAIL && E2E_PASSWORD);

export async function login(page: Page) {
  await page.goto("/login");
  await page.getByPlaceholder("seu@municipio.gov").fill(E2E_EMAIL);
  await page.getByPlaceholder("••••••••").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: /entrar|acessar/i }).click();
  // After a successful login the app leaves the /login route.
  await expect(page).not.toHaveURL(/\/login/, { timeout: 15_000 });
}

export const test = base;
export { expect };
