import { editKeyButton, expect, keyRows, signInAs, test, withPermissions, type Permission } from "./support";

// The console decides what to show from the session's permissions, never
// from the role: roles are defined by each provider (see CONTEXT.md).

type KeyPermission = Extract<Permission, `keys_${string}`>;

const KEY_ACTIONS = [
  ["keys_create", "Create key", "Create key"],
  ["keys_update", "Edit ci-runner", editKeyButton("ci-runner")],
  ["keys_revoke", "Revoke ci-runner", "Revoke ci-runner"],
] as const satisfies readonly (readonly [KeyPermission, string, string | RegExp])[];

const KEY_BUTTONS = KEY_ACTIONS.map(([, , button]) => button);

const ONLY_POLARFOX = "Only Polarfox has a Billing page";

// UI level: the session response is rewritten, so these tests show which
// controls each permission unlocks. The backend still sees the real user.
test.describe("permissions", () => {
  for (const [granted, title, button] of KEY_ACTIONS) {
    test(`${granted} alone shows only "${title}"`, async ({ page }) => {
      await withPermissions(page, [granted]);
      await page.goto("/keys");
      await expect(keyRows(page)).toHaveCount(10);

      for (const other of KEY_BUTTONS) {
        await expect(page.getByRole("button", { name: other, exact: true })).toHaveCount(other === button ? 1 : 0);
      }
      await expect(page.getByRole("columnheader", { name: "Actions" })).toHaveCount(granted === "keys_create" ? 0 : 1);
    });
  }

  test("no key permissions shows no key actions", async ({ page }) => {
    await withPermissions(page, []);
    await page.goto("/keys");
    await expect(keyRows(page)).toHaveCount(10);

    for (const button of KEY_BUTTONS) {
      await expect(page.getByRole("button", { name: button, exact: true })).toHaveCount(0);
    }
    await expect(page.getByRole("columnheader", { name: "Actions" })).toHaveCount(0);
  });

  test.describe("billing", () => {
    test("billing_view loads and shows the balance", async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "polarfox", ONLY_POLARFOX);
      await withPermissions(page, ["billing_view"]);

      const billing = page.waitForResponse((response) => response.url().endsWith("/api/v1/billing"));
      await page.goto("/billing");
      await billing;

      await expect(page.getByText("Credit balance")).toBeVisible();
    });

    test("without billing_view the page says there is no access and asks nothing", async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "polarfox", ONLY_POLARFOX);
      await withPermissions(page, []);
      const billingRequests: string[] = [];
      page.on("request", (request) => {
        if (request.url().endsWith("/api/v1/billing")) billingRequests.push(request.url());
      });

      await page.goto("/billing");

      await expect(page.getByText("You don't have access to billing")).toBeVisible();
      await expect(page.getByText("Credit balance")).toHaveCount(0);
      expect(billingRequests).toEqual([]);
    });
  });
});

// Integration level: real demo users (README.md, "Demo users"), nothing
// rewritten, so the backend decides every action.
interface DemoMember {
  brand: "polarfox" | "brickyard";
  id: string;
  name: string;
  role: string;
  can: readonly KeyPermission[];
}

const ALL_KEY_ACTIONS = ["keys_create", "keys_update", "keys_revoke"] as const;

const MEMBERS: readonly DemoMember[] = [
  { brand: "polarfox", id: "u_olivia", name: "Olivia Hart", role: "Owner", can: ALL_KEY_ACTIONS },
  { brand: "polarfox", id: "u_adam", name: "Adam Reyes", role: "Admin", can: ALL_KEY_ACTIONS },
  { brand: "polarfox", id: "u_dana", name: "Dana Kim", role: "Developer", can: ["keys_create"] },
  { brand: "polarfox", id: "u_victor", name: "Victor Mills", role: "Viewer", can: [] },
  { brand: "brickyard", id: "u_bea", name: "Bea Lindqvist", role: "Owner", can: ALL_KEY_ACTIONS },
  { brand: "brickyard", id: "u_marco", name: "Marco Silva", role: "Maintainer", can: ALL_KEY_ACTIONS },
  { brand: "brickyard", id: "u_mina", name: "Mina Okafor", role: "Member", can: ["keys_create"] },
  { brand: "brickyard", id: "u_arlo", name: "Arlo Novak", role: "Auditor", can: [] },
];

test.describe("key actions by role", () => {
  for (const member of MEMBERS) {
    const who = `${member.name} (${member.role})`;
    const can = (permission: KeyPermission) => member.can.includes(permission);

    test.describe(who, () => {
      test.beforeEach(async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== member.brand, `${member.name} is a ${member.brand} user`);
        await signInAs(page, member.id);
        await page.goto("/keys");
        await expect(keyRows(page)).toHaveCount(10);
      });

      if (can("keys_create")) {
        test("creates a key", async ({ page }) => {
          await page.getByRole("button", { name: "Create key" }).click();

          const dialog = page.getByRole("dialog");
          await dialog.getByLabel("Name").fill("dev-101-job");
          await dialog.getByRole("button", { name: "Create key" }).click();

          await expect(dialog.getByRole("heading", { name: "Key created" })).toBeVisible();
          await dialog.getByRole("button", { name: "Done" }).click();
          await expect(keyRows(page).first()).toContainText("dev-101-job");
        });
      } else {
        test("cannot create a key", async ({ page }) => {
          await expect(page.getByRole("button", { name: "Create key" })).toHaveCount(0);
        });
      }

      if (can("keys_update")) {
        test("renames a key", async ({ page }) => {
          await page.getByRole("button", { name: editKeyButton("ci-runner") }).click();

          const dialog = page.getByRole("dialog");
          await dialog.getByLabel("Name").fill("ci-runner-linux");
          await dialog.getByRole("button", { name: "Save" }).click();

          await expect(dialog).toBeHidden();
          await expect(page.getByRole("cell", { name: "ci-runner-linux", exact: true })).toBeVisible();
        });
      } else {
        test("cannot rename a key", async ({ page }) => {
          await expect(page.getByRole("button", { name: editKeyButton("ci-runner") })).toHaveCount(0);
        });
      }

      if (can("keys_revoke")) {
        test("revokes a key", async ({ page }) => {
          await page.getByRole("button", { name: "Revoke ci-runner" }).click();
          await page.getByRole("dialog").getByRole("button", { name: "Revoke key" }).click();

          await expect(keyRows(page).filter({ hasText: "ci-runner" })).toContainText("Revoked");
        });
      } else {
        test("cannot revoke a key", async ({ page }) => {
          await expect(page.getByRole("button", { name: "Revoke ci-runner" })).toHaveCount(0);
        });
      }
    });
  }
});
