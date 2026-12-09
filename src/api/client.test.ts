import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, request } from "./client";

/** A 200 response whose body is still streaming: `fetch` has resolved, `json()` has not. */
function streamingResponse(signal: AbortSignal | null | undefined): Response {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"items":['));
      signal?.addEventListener("abort", () => controller.error(new DOMException("Aborted", "AbortError")));
    },
  });
  return new Response(body, { status: 200, headers: { "content-type": "application/json" } });
}

describe("request", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("rejects with an AbortError when the request is cancelled while its body is read", async () => {
    vi.stubGlobal("fetch", vi.fn((_url: string, init?: RequestInit) => Promise.resolve(streamingResponse(init?.signal))));
    const controller = new AbortController();

    const result = request("/v1/keys", { signal: controller.signal });
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
    controller.abort();

    await expect(result).rejects.toMatchObject({ name: "AbortError" });
  });

  it("still turns a body that is not JSON into an error for a failed response", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response("Bad gateway", { status: 502 }))));

    await expect(request("/v1/keys")).rejects.toMatchObject({ name: "ApiError", status: 502, code: "unknown" });
  });
});

function respondWith(status: number, body: unknown) {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));
}

async function caught(): Promise<ApiError> {
  const error = await request("/v1/keys").catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
}

describe("request errors", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps the field reasons", async () => {
    respondWith(400, { error: { code: "validation_failed", message: "", fields: { name: "required" } } });
    expect((await caught()).fields).toEqual({ name: "required" });
  });

  it("has no field reasons when the body leaves them out or sends null", async () => {
    respondWith(403, { error: { code: "forbidden", message: "" } });
    expect((await caught()).fields).toEqual({});
    respondWith(400, { error: { code: "validation_failed", message: "", fields: null } });
    expect((await caught()).fields).toEqual({});
  });
});
