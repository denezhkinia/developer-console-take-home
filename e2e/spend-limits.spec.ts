import type { Page } from "@playwright/test";
import { expect, keyRows, signInAs, test, withPermissions } from "./support";

// Seed: data-team-notebooks spent $310.00 of $500.00; ci-runner spent $0.84, no limit.

const ONLY_POLARFOX = "Only Polarfox has spend limits";

function row(page: Page, keyName: string) {
  return keyRows(page).filter({ has: page.getByRole("cell", { name: keyName, exact: true }) });
}

function keyPatch(page: Page) {
  return page.waitForRequest((request) => request.method() === "PATCH" && request.url().includes("/api/v1/keys/"));
}

test.describe("spend limits as the Owner", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "polarfox", ONLY_POLARFOX);
    await page.goto("/keys");
  });

  test("the table shows each key's spend this month and its limit", async ({ page }) => {
    await expect(page.getByRole("columnheader", { name: "Spent this month" })).toBeVisible();
    await expect(row(page, "data-team-notebooks")).toContainText("$310.00 of $500.00");
    await expect(row(page, "ci-runner")).toContainText("$0.84 · No limit");
  });

  test("the owner sets a limit, and only the limit is sent", async ({ page }) => {
    await page.getByRole("button", { name: "Edit ci-runner" }).click();

    const dialog = page.getByRole("dialog", { name: "Edit key" });
    await dialog.getByLabel("Monthly spend limit (USD)").fill("25");
    const patch = keyPatch(page);
    await dialog.getByRole("button", { name: "Save" }).click();

    expect((await patch).postDataJSON()).toEqual({ monthly_limit_nano: "25000000000" });
    await expect(dialog).toBeHidden();
    await expect(row(page, "ci-runner")).toContainText("$0.84 of $25.00");
  });

  test("the owner removes a limit", async ({ page }) => {
    await page.getByRole("button", { name: "Edit data-team-notebooks" }).click();

    const dialog = page.getByRole("dialog");
    const field = dialog.getByLabel("Monthly spend limit (USD)");
    await expect(field).toHaveValue("500.00");
    await dialog.getByRole("button", { name: "Remove limit" }).click();
    await expect(field).toHaveValue("");
    await expect(dialog.getByRole("button", { name: "Remove limit" })).toBeDisabled();
    const patch = keyPatch(page);
    await dialog.getByRole("button", { name: "Save" }).click();

    expect((await patch).postDataJSON()).toEqual({ monthly_limit_nano: null });
    await expect(row(page, "data-team-notebooks")).toContainText("$310.00 · No limit");
  });

  test("a limit equal to the spend marks the key as having reached it", async ({ page }) => {
    await expect(row(page, "data-team-notebooks")).toContainText("$310.00 of $500.00");
    await expect(row(page, "data-team-notebooks")).not.toContainText("Limit reached");
    await page.getByRole("button", { name: "Edit data-team-notebooks" }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Monthly spend limit (USD)").fill("310");
    await dialog.getByRole("button", { name: "Save" }).click();

    await expect(row(page, "data-team-notebooks")).toContainText("$310.00 of $310.00");
    await expect(row(page, "data-team-notebooks")).toContainText("Limit reached");
  });

  test("a limit below the spend is refused before anything is sent", async ({ page }) => {
    const patches: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "PATCH") patches.push(request.url());
    });
    await page.getByRole("button", { name: "Edit data-team-notebooks" }).click();

    const dialog = page.getByRole("dialog");
    const field = dialog.getByLabel("Monthly spend limit (USD)");
    await field.fill("300");
    await dialog.getByRole("button", { name: "Save" }).click();

    await expect(dialog.getByRole("alert")).toHaveText("Enter at least what this key has spent this month.");
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await expect(field).toBeFocused();
    expect(patches).toEqual([]);
  });
  test("the owner creates a key with a limit", async ({ page }) => {
    await page.getByRole("button", { name: "Create key" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Name").fill("billing-worker");
    await dialog.getByLabel("Monthly spend limit (USD)").fill("25");
    const post = page.waitForRequest((r) => r.method() === "POST" && r.url().endsWith("/api/v1/keys"));
    const patch = keyPatch(page);
    await dialog.getByRole("button", { name: "Create key" }).click();

    expect((await post).postDataJSON()).toEqual({ name: "billing-worker" });
    expect((await patch).postDataJSON()).toEqual({ monthly_limit_nano: "25000000000" });
    await expect(dialog.getByRole("heading", { name: "Key created" })).toBeVisible();
    await expect(dialog.getByRole("alert")).toHaveCount(0);
    await dialog.getByRole("button", { name: "Done" }).click();
    await expect(row(page, "billing-worker")).toContainText("$0.00 of $25.00");
  });

  // The limit reaches the server but its answer is lost, so the page can't tell whether it was set.
  test("a new key whose limit request gets no answer says the limit is unconfirmed", async ({ page }) => {
    await page.route(
      (url) => url.pathname.startsWith("/api/v1/keys/"),
      async (route) => {
        if (route.request().method() !== "PATCH") return route.continue();
        await route.fetch();
        await route.abort("failed");
      },
    );
    await page.getByRole("button", { name: "Create key" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Name").fill("billing-worker");
    await dialog.getByLabel("Monthly spend limit (USD)").fill("25");
    await dialog.getByRole("button", { name: "Create key" }).click();

    await expect(dialog.getByRole("heading", { name: "Key created" })).toBeVisible();
    await expect(dialog.getByRole("alert")).toHaveText(
      "The key was created, but its spend limit could not be confirmed. Check it in the keys table and set it with Edit if it's missing.",
    );
    await dialog.getByRole("button", { name: "Done" }).click();
    await expect(row(page, "billing-worker")).toContainText("$0.00 of $25.00");
  });

  test("an invalid limit for a new key is refused before the key is created", async ({ page }) => {
    const posts: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "POST") posts.push(request.url());
    });
    await page.getByRole("button", { name: "Create key" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Name").fill("billing-worker");
    const field = dialog.getByLabel("Monthly spend limit (USD)");
    await field.fill("0.50");
    await dialog.getByRole("button", { name: "Create key" }).click();

    await expect(dialog.getByRole("alert")).toHaveText("Enter at least $1.00.");
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await expect(field).toBeFocused();
    expect(posts).toEqual([]);
  });
});

test.describe("spend limits as Adam Reyes (Admin)", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "polarfox", ONLY_POLARFOX);
    await signInAs(page, "u_adam");
    await page.goto("/keys");
  });

  test("renaming does not send the limit", async ({ page }) => {
    await page.getByRole("button", { name: "Edit data-team-notebooks" }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Name").fill("notebooks");
    const patch = keyPatch(page);
    await dialog.getByRole("button", { name: "Save" }).click();

    expect((await patch).postDataJSON()).toEqual({ name: "notebooks" });
    await expect(dialog).toBeHidden();
    await expect(row(page, "notebooks")).toContainText("$310.00 of $500.00");
  });

  // Contract: keys_update allows it. Backend: Owner only. The error must reach the user.
  test("a refused limit change shows the error and keeps the dialog open", async ({ page }) => {
    await page.getByRole("button", { name: "Edit ci-runner" }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Monthly spend limit (USD)").fill("25");
    const response = page.waitForResponse((r) => r.request().method() === "PATCH");
    await dialog.getByRole("button", { name: "Save" }).click();
    expect((await response).status()).toBe(403);

    const field = dialog.getByLabel("Monthly spend limit (USD)");
    await expect(dialog.getByRole("alert")).toHaveText("You don't have permission to change the spend limit.");
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await expect(field).toHaveValue("25");

    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(row(page, "ci-runner")).toContainText("$0.84 · No limit");
  });

  test("a refused limit change points at the limit, so the rename can still be saved", async ({ page }) => {
    await page.getByRole("button", { name: "Edit data-team-notebooks" }).click();

    const dialog = page.getByRole("dialog");
    const field = dialog.getByLabel("Monthly spend limit (USD)");
    await dialog.getByLabel("Name").fill("notebooks");
    await field.fill("600");
    const refused = page.waitForResponse((r) => r.request().method() === "PATCH");
    await dialog.getByRole("button", { name: "Save" }).click();
    expect((await refused).status()).toBe(403);
    await expect(field).toHaveAttribute("aria-invalid", "true");

    await field.fill("500");
    const patch = keyPatch(page);
    await dialog.getByRole("button", { name: "Save" }).click();

    expect((await patch).postDataJSON()).toEqual({ name: "notebooks" });
    await expect(dialog).toBeHidden();
    await expect(row(page, "notebooks")).toContainText("$310.00 of $500.00");
  });

  // The key is created, then the backend refuses the limit; the secret must still be shown.
  test("a new key whose limit is refused is still shown with its secret", async ({ page }) => {
    await page.getByRole("button", { name: "Create key" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Name").fill("billing-worker");
    await dialog.getByLabel("Monthly spend limit (USD)").fill("25");
    const refused = page.waitForResponse((r) => r.request().method() === "PATCH");
    await dialog.getByRole("button", { name: "Create key" }).click();
    expect((await refused).status()).toBe(403);

    await expect(dialog.getByRole("heading", { name: "Key created" })).toBeVisible();
    await expect(dialog.getByRole("alert")).toHaveText(
      "The key was created without a spend limit. You don't have permission to change the spend limit. You can set it later with Edit.",
    );
    await expect(dialog.getByRole("button", { name: "Copy" })).toBeVisible();
    await dialog.getByRole("button", { name: "Done" }).click();
    await expect(row(page, "billing-worker")).toContainText("$0.00 · No limit");
  });
});

test("without keys_update the create dialog has no limit field", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "polarfox", ONLY_POLARFOX);
  await withPermissions(page, ["keys_create"]);
  await page.goto("/keys");
  await page.getByRole("button", { name: "Create key" }).click();

  const dialog = page.getByRole("dialog", { name: "Create API key" });
  await expect(dialog.getByLabel("Name")).toBeVisible();
  await expect(dialog.getByLabel("Monthly spend limit (USD)")).toHaveCount(0);
});

test("Brickyard has no spend limits: no column, no limit field in either dialog", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "brickyard", "Brickyard has not enabled spend limits");
  await page.goto("/keys");
  await expect(keyRows(page)).toHaveCount(10);

  await expect(page.getByRole("columnheader", { name: "Spent this month" })).toHaveCount(0);
  await page.getByRole("button", { name: "Rename ci-runner", exact: true }).click();

  const dialog = page.getByRole("dialog", { name: "Rename key" });
  await expect(dialog.getByLabel("Name")).toBeVisible();
  await expect(dialog.getByLabel("Monthly spend limit (USD)")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("button", { name: "Create key" }).click();
  const create = page.getByRole("dialog", { name: "Create API key" });
  await expect(create.getByLabel("Name")).toBeVisible();
  await expect(create.getByLabel("Monthly spend limit (USD)")).toHaveCount(0);
});
