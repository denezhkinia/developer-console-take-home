import { editKeyButton, expect, holdKeysRequest, keyRows, test } from "./support";

test.describe("API keys", () => {
  test("shows the first page and loads the rest", async ({ page }) => {
    await page.goto("/keys");
    await expect(page.getByRole("heading", { level: 1, name: "API keys" })).toBeVisible();
    await expect(keyRows(page)).toHaveCount(10);

    await page.getByRole("button", { name: "Load more" }).click();
    await expect(keyRows(page)).toHaveCount(14);
    await expect(page.getByRole("button", { name: "Load more" })).toBeHidden();
  });

  test("creates a key and shows the secret once", async ({ page }) => {
    await page.goto("/keys");
    await page.getByRole("button", { name: "Create key" }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Name").fill("reporting-job");
    await dialog.getByRole("button", { name: "Create key" }).click();

    await expect(dialog.getByRole("heading", { name: "Key created" })).toBeVisible();
    await expect(dialog.locator("code")).toContainText("_live_");
    await dialog.getByRole("button", { name: "Done" }).click();

    await expect(keyRows(page).first()).toContainText("reporting-job");
  });

  // Closed before the answer arrives, the dialog would never show the secret of a key that exists.
  test("the create dialog can't be closed while the key is being created", async ({ page }) => {
    let release!: () => void;
    const released = new Promise<void>((resolve) => (release = resolve));
    await page.route(
      (url) => url.pathname === "/api/v1/keys",
      async (route) => {
        if (route.request().method() === "POST") await released;
        await route.continue();
      },
    );
    await page.goto("/keys");
    await page.getByRole("button", { name: "Create key" }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Name").fill("reporting-job");
    const post = page.waitForRequest((r) => r.method() === "POST" && r.url().endsWith("/api/v1/keys"));
    await dialog.getByRole("button", { name: "Create key" }).click();
    await post;

    await page.keyboard.press("Escape");
    await page.mouse.click(5, 5);
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Cancel" })).toBeDisabled();
    await expect(dialog.getByRole("button", { name: "Close" })).toBeDisabled();

    release();
    await expect(dialog.getByRole("heading", { name: "Key created" })).toBeVisible();
    await expect(dialog.locator("code")).toContainText("_live_");
  });

  test("rejects a name that an active key already has", async ({ page }) => {
    await page.goto("/keys");
    await page.getByRole("button", { name: "Create key" }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Name").fill("ci-runner");
    await dialog.getByRole("button", { name: "Create key" }).click();

    await expect(dialog.getByRole("alert")).toHaveText("An active key with this name already exists.");
  });

  test("renames a key", async ({ page }) => {
    await page.goto("/keys");
    await page.getByRole("button", { name: editKeyButton("ci-runner") }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Name").fill("ci-runner-linux");
    await dialog.getByRole("button", { name: "Save" }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByRole("cell", { name: "ci-runner-linux", exact: true })).toBeVisible();
  });

  test("revokes a key", async ({ page }) => {
    await page.goto("/keys");
    await page.getByRole("button", { name: "Revoke ci-runner" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Revoke key" }).click();

    const row = keyRows(page).filter({ hasText: "ci-runner" });
    await expect(row).toContainText("Revoked");
    await expect(row.getByRole("button")).toHaveCount(0);
  });

  test("search narrows the list as you type", async ({ page }) => {
    await page.goto("/keys");
    await expect(keyRows(page)).toHaveCount(10);

    await page.getByRole("searchbox", { name: "Search keys" }).pressSequentially("ingest-eu-11", { delay: 40 });

    await expect(keyRows(page)).toHaveCount(1);
    await expect(page.getByRole("cell", { name: "ingest-eu-11", exact: true })).toBeVisible();
  });

  test("tells the user when nothing matches", async ({ page }) => {
    await page.goto("/keys");
    await expect(keyRows(page)).toHaveCount(10);
    await page.getByRole("searchbox", { name: "Search keys" }).fill("does-not-exist");

    await expect(page.getByText("No keys match “does-not-exist”")).toBeVisible();
  });

  test("a stale search response does not replace a newer one", async ({ page }) => {
    const stale = await holdKeysRequest(page, (url) => url.searchParams.get("search") === "ingest-eu-1");
    await page.goto("/keys");
    await expect(keyRows(page)).toHaveCount(10);

    const searchbox = page.getByRole("searchbox", { name: "Search keys" });
    const staleSent = page.waitForRequest((r) => new URL(r.url()).searchParams.get("search") === "ingest-eu-1");
    await searchbox.fill("ingest-eu-1");
    await staleSent;
    await searchbox.fill("ingest-eu-11");
    await expect(keyRows(page)).toHaveCount(1);

    stale.release();
    await stale.settled;
    await expect(keyRows(page)).toHaveCount(1);
  });

  test("a page loaded for the previous search does not mix into the results", async ({ page }) => {
    const nextPage = await holdKeysRequest(page, (url) => url.searchParams.has("cursor"));
    await page.goto("/keys");
    await expect(keyRows(page)).toHaveCount(10);

    await page.getByRole("button", { name: "Load more" }).click();
    await page.getByRole("searchbox", { name: "Search keys" }).fill("ingest");
    await expect(keyRows(page)).toHaveCount(5);

    nextPage.release();
    await nextPage.settled;
    await expect(keyRows(page)).toHaveCount(5);
  });

  test("Load more waits while the list for a new search is loading", async ({ page }) => {
    const newSearch = await holdKeysRequest(page, (url) => url.searchParams.get("search") === "ingest");
    await page.goto("/keys");
    await expect(keyRows(page)).toHaveCount(10);
    const loadMore = page.getByRole("button", { name: "Load more" });
    await expect(loadMore).toBeEnabled();

    await page.getByRole("searchbox", { name: "Search keys" }).fill("ingest");
    await expect(loadMore).toBeDisabled();
    await expect(keyRows(page)).toHaveCount(10);

    newSearch.release();
    await newSearch.settled;
    await expect(keyRows(page)).toHaveCount(5);
    await expect(loadMore).toBeHidden();
  });
});
