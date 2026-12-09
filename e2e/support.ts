import { test as base, expect, type Page } from "@playwright/test";
import type { Permissions } from "@/api/types";

// Every test starts from the seed data of its brand.
export const test = base.extend<{ resetData: void }>({
  resetData: [
    async ({ request }, use) => {
      const response = await request.post("/api/__mock/reset");
      expect(response.ok()).toBe(true);
      await use();
    },
    { auto: true },
  ],
});

export { expect };

/**
 * Opens the console as another member of the demo organization.
 * The user ids are listed in README.md, "Demo users". Call before `page.goto`.
 */
export async function signInAs(page: Page, userId: string): Promise<void> {
  await page.addInitScript((id) => window.localStorage.setItem("demo-user", id), userId);
}

/** Permission ids, taken from `Permissions` (contract/openapi.yaml). */
export type Permission = keyof Permissions;

/**
 * Opens the console with exactly the given permissions, whatever the role.
 * Rewrites only the session response, so the backend still checks the real
 * user's permissions. Call before `page.goto`.
 */
export async function withPermissions(page: Page, granted: Permission[]): Promise<void> {
  const permissions: Permissions = {
    keys_create: false,
    keys_update: false,
    keys_revoke: false,
    members_invite: false,
    billing_view: false,
  };
  for (const permission of granted) permissions[permission] = true;

  await page.route("**/api/v1/session", async (route) => {
    const response = await route.fetch();
    const session = (await response.json()) as Record<string, unknown>;
    await route.fulfill({ response, json: { ...session, permissions } });
  });
}

/** Rows of the keys table without the header row. */
export function keyRows(page: Page) {
  return page.locator("tbody tr");
}

/**
 * Holds back the first `GET /v1/keys` that `match` accepts until `release()`,
 * so a test can choose the order in which responses reach the page.
 * `settled` resolves once that request has been answered (or cancelled by the
 * page) and the page has rendered a frame after it.
 */
export async function holdKeysRequest(page: Page, match: (url: URL) => boolean) {
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  let settle!: () => void;
  const settled = new Promise<void>((resolve) => (settle = resolve));
  let holding = false;

  await page.route(
    (url) => url.pathname === "/api/v1/keys",
    async (route) => {
      const request = route.request();
      if (holding || request.method() !== "GET" || !match(new URL(request.url()))) return route.continue();
      holding = true;
      await released;
      // The page may have cancelled the request while it was held.
      await route.continue().catch(() => undefined);
      const response = await request.response().catch(() => null);
      await response?.finished();
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve))));
      settle();
    },
  );

  return { release, settled };
}

/** Edit-dialog button: "Edit" with spend limits, "Rename" without. */
export function editKeyButton(keyName: string): RegExp {
  return new RegExp(`^(Edit|Rename) ${keyName}$`);
}
