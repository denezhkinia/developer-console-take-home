// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/client";
import { listKeys } from "@/api/keys";
import type { ApiKey, ApiKeyList } from "@/api/types";
import { useKeys } from "./use-keys";

vi.mock("@/api/keys", () => ({ listKeys: vi.fn() }));

/** A `listKeys` call the test answers by hand, in whatever order it needs. */
interface HeldRequest {
  search?: string;
  cursor?: string | null;
  signal?: AbortSignal;
  respond: (page: ApiKeyList) => Promise<void>;
  fail: (error: unknown) => Promise<void>;
}

let requests: HeldRequest[];

beforeEach(() => {
  requests = [];
  vi.mocked(listKeys).mockImplementation(
    (params) =>
      new Promise<ApiKeyList>((resolve, reject) => {
        // Answers even after an abort: a response can be on its way when the request is cancelled,
        // and the hook has to ignore it either way.
        requests.push({
          ...params,
          respond: (page) => act(async () => resolve(page)),
          fail: (error) => act(async () => reject(error)),
        });
      }),
  );
});

function key(name: string): ApiKey {
  return {
    id: `key_${name}`,
    name,
    prefix: "sk-",
    status: "active",
    created_at: "2026-01-01T00:00:00Z",
    last_used_at: null,
    created_by: { id: "user_1", name: "Test user" },
    monthly_limit_nano: null,
    spent_this_month_nano: "0",
  };
}

function page(names: string[], nextCursor: string | null = null): ApiKeyList {
  return { items: names.map(key), next_cursor: nextCursor };
}

function render(search: string, options: { reactStrictMode?: boolean } = {}) {
  return renderHook(({ search }) => useKeys(search), { initialProps: { search }, ...options });
}

function itemNames(state: ReturnType<typeof useKeys>["state"]): string[] | null {
  return state.status === "ready" ? state.items.map((item) => item.name) : null;
}

describe("useKeys", () => {
  it("ignores the response for an older search, whichever comes first", async () => {
    const { result, rerender } = render("ingest-eu-1");
    rerender({ search: "ingest-eu-11" });
    const [stale, current] = requests;
    expect(stale.signal?.aborted).toBe(true);

    await current.respond(page(["ingest-eu-11"]));
    await stale.respond(page(["ingest-eu-1", "ingest-eu-11", "ingest-eu-12"]));

    expect(itemNames(result.current.state)).toEqual(["ingest-eu-11"]);
  });

  it("ignores an error from a request for an older search", async () => {
    const { result, rerender } = render("a");
    rerender({ search: "b" });
    const [stale, current] = requests;

    await current.respond(page(["b"]));
    await stale.fail(new ApiError(500, "unknown"));

    expect(result.current.state.status).toBe("ready");
    expect(itemNames(result.current.state)).toEqual(["b"]);
  });

  it("does not add a page loaded for the previous search to the new results", async () => {
    const { result, rerender } = render("");
    await requests[0].respond(page(["a1", "b1"], "cursor-2"));

    void act(() => void result.current.loadMore());
    const nextPage = requests[1];
    rerender({ search: "b" });
    expect(nextPage.signal?.aborted).toBe(true);

    await requests[2].respond(page(["b1"]));
    await nextPage.respond(page(["a2", "b2"]));

    expect(itemNames(result.current.state)).toEqual(["b1"]);
  });

  it("marks the list as refreshing from the moment the search changes, also on a way back (A → B → A)", async () => {
    const { result, rerender } = render("a");
    await requests[0].respond(page(["a1"], "cursor-2"));
    expect(result.current.state).toMatchObject({ search: "a", refreshing: false });

    rerender({ search: "b" });
    expect(result.current.state).toMatchObject({ search: "a", refreshing: true });
    rerender({ search: "a" });
    // The list on screen is for "a" again, but its requests were cancelled when "b" started.
    expect(result.current.state).toMatchObject({ search: "a", refreshing: true });

    await act(() => result.current.loadMore());
    expect(requests.filter((request) => request.cursor)).toHaveLength(0);

    await requests[2].respond(page(["a1"], "cursor-2"));
    expect(result.current.state).toMatchObject({ search: "a", refreshing: false });
  });

  it("requests a page once when Load more is called twice in a row", async () => {
    const { result } = render("");
    await requests[0].respond(page(["k1"], "cursor-2"));

    await act(async () => {
      void result.current.loadMore();
      void result.current.loadMore();
    });

    expect(requests.filter((request) => request.cursor === "cursor-2")).toHaveLength(1);
    await requests[1].respond(page(["k2"]));
    expect(itemNames(result.current.state)).toEqual(["k1", "k2"]);
  });

  it("ignores the response of the request that a reload replaced", async () => {
    const { result } = render("");
    act(() => result.current.reload());
    const [replaced, current] = requests;
    expect(replaced.signal?.aborted).toBe(true);

    await current.respond(page(["fresh"]));
    await replaced.respond(page(["old"]));

    expect(itemNames(result.current.state)).toEqual(["fresh"]);
  });

  it("keeps the pages loaded so far when a duplicate first page arrives late (StrictMode)", async () => {
    // StrictMode runs the effect twice, so the first page is requested twice.
    const { result } = render("", { reactStrictMode: true });
    const [duplicate, current] = requests;
    expect(duplicate.signal?.aborted).toBe(true);

    await current.respond(page(["k1"], "cursor-2"));
    void act(() => void result.current.loadMore());
    await requests[2].respond(page(["k2"]));
    await duplicate.respond(page(["k1"], "cursor-2"));

    expect(itemNames(result.current.state)).toEqual(["k1", "k2"]);
    expect(result.current.state).toMatchObject({ nextCursor: null });
  });

  it("cancels its requests when unmounted", () => {
    const { unmount } = render("");

    unmount();

    expect(requests[0].signal?.aborted).toBe(true);
  });
});
