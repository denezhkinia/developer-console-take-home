import { expect, keyRows, signInAs, test, withPermissions, type Permission } from "./support";

// The console decides what to show from the session's permissions, never
// from the role: roles are defined by each provider (see CONTEXT.md).

const KEY_ACTIONS: Record<"keys_create" | "keys_update" | "keys_revoke", string> = {
  keys_create: "Create key",
  keys_update: "Rename ci-runner",
  keys_revoke: "Revoke ci-runner",
};

const ONLY_POLARFOX = "Only Polarfox has a Billing page";

test.describe("permissions", () => {
  for (const [granted, button] of Object.entries(KEY_ACTIONS) as [Permission, string][]) {
    test(`${granted} alone shows only "${button}"`, async ({ page }) => {
      await withPermissions(page, [granted]);
      await page.goto("/keys");
      await expect(keyRows(page)).toHaveCount(10);

      for (const other of Object.values(KEY_ACTIONS)) {
        await expect(page.getByRole("button", { name: other, exact: true })).toHaveCount(other === button ? 1 : 0);
      }
      await expect(page.getByRole("columnheader", { name: "Actions" })).toHaveCount(granted === "keys_create" ? 0 : 1);
    });
  }

  test("no key permissions shows no key actions", async ({ page }) => {
    await withPermissions(page, []);
    await page.goto("/keys");
    await expect(keyRows(page)).toHaveCount(10);

    for (const button of Object.values(KEY_ACTIONS)) {
      await expect(page.getByRole("button", { name: button, exact: true })).toHaveCount(0);
    }
    await expect(page.getByRole("columnheader", { name: "Actions" })).toHaveCount(0);
  });

  test.describe("billing", () => {
    test("billing_view shows the balance", async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "polarfox", ONLY_POLARFOX);
      await withPermissions(page, ["billing_view"]);
      await page.goto("/billing");

      await expect(page.getByText("Credit balance")).toBeVisible();
    });

    test("without billing_view the page says there is no access", async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "polarfox", ONLY_POLARFOX);
      await withPermissions(page, []);
      await page.goto("/billing");

      await expect(page.getByText("You don't have access to billing")).toBeVisible();
      await expect(page.getByText("Credit balance")).toHaveCount(0);
    });
  });

  // DEV-101: a member who may create keys but is not the owner.
  const KEY_CREATOR = { polarfox: "u_dana", brickyard: "u_mina" } as const;

  test("a member with keys_create creates a key", async ({ page }, testInfo) => {
    await signInAs(page, KEY_CREATOR[testInfo.project.name as keyof typeof KEY_CREATOR]);
    await page.goto("/keys");
    await page.getByRole("button", { name: "Create key" }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Name").fill("dev-101-job");
    await dialog.getByRole("button", { name: "Create key" }).click();

    await expect(dialog.getByRole("heading", { name: "Key created" })).toBeVisible();
    await dialog.getByRole("button", { name: "Done" }).click();
    await expect(keyRows(page).first()).toContainText("dev-101-job");
  });
});
