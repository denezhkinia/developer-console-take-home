import { expect, test } from "./support";

const BRANDS = {
  polarfox: {
    consoleName: "Polarfox Console",
    billing: true,
    roles: { "Olivia Hart": "Owner", "Adam Reyes": "Admin", "Dana Kim": "Developer", "Victor Mills": "Viewer" },
  },
  brickyard: {
    consoleName: "Brickyard Developer Hub",
    billing: false,
    roles: { "Bea Lindqvist": "Owner", "Marco Silva": "Maintainer", "Mina Okafor": "Member", "Arlo Novak": "Auditor" },
  },
} as const;

test.describe("navigation", () => {
  test("shows the brand of the build", async ({ page }, testInfo) => {
    const brand = BRANDS[testInfo.project.name as keyof typeof BRANDS];
    await page.goto("/");

    await expect(page).toHaveTitle(brand.consoleName);
    await expect(page.getByText(brand.consoleName)).toBeVisible();
    await expect(page).toHaveURL(/\/keys$/);
  });

  test("offers billing only where the provider sells credits", async ({ page }, testInfo) => {
    const brand = BRANDS[testInfo.project.name as keyof typeof BRANDS];
    await page.goto("/");

    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav.getByRole("link", { name: "Usage" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Billing" })).toHaveCount(brand.billing ? 1 : 0);
  });

  test("opens usage and members", async ({ page }) => {
    await page.goto("/usage");
    await expect(page.getByRole("heading", { level: 1, name: "Usage" })).toBeVisible();
    await expect(page.getByText("Total cost")).toBeVisible();

    await page.getByRole("link", { name: "Members" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Members" })).toBeVisible();
    await expect(page.locator("tbody tr")).toHaveCount(4);
  });

  // Roles are defined by each provider: the console shows role_label from the API.
  test("shows the provider's role names", async ({ page }, testInfo) => {
    const brand = BRANDS[testInfo.project.name as keyof typeof BRANDS];
    await page.goto("/members");

    for (const [name, role] of Object.entries(brand.roles)) {
      const row = page.getByRole("row").filter({ hasText: name });
      await expect(row.getByRole("cell", { name: role, exact: true })).toBeVisible();
    }
    await expect(page.getByRole("banner").getByText("Owner", { exact: true })).toBeVisible();
  });
});
