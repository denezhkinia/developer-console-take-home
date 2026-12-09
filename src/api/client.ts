import { getDemoUserId } from "@/lib/demo-user";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(code);
    this.name = "ApiError";
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH";
  /** Query string parameters. Empty, null and undefined values are left out. */
  query?: Record<string, string | null | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Thrown by `fetch` when the request's signal is aborted. */
function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { accept: "application/json", ...options.headers };
  const demoUser = getDemoUserId();
  if (demoUser) headers.authorization = `Bearer demo.${demoUser}`;
  if (options.body !== undefined) headers["content-type"] = "application/json";

  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(options.query ?? {})) {
    if (value) query.set(name, value);
  }
  const url = query.size > 0 ? `/api${path}?${query}` : `/api${path}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiError(0, "network");
  }

  // A body that is not JSON becomes `null`, but a cancelled request stays cancelled.
  const payload: unknown = await response.json().catch((error: unknown) => {
    if (isAbortError(error)) throw error;
    return null;
  });
  if (!response.ok) {
    const error = (payload as { error?: { code?: string; fields?: Record<string, string> } } | null)?.error;
    // `?? {}`: a default parameter doesn't replace `"fields": null`.
    throw new ApiError(response.status, error?.code ?? "unknown", error?.fields ?? {});
  }
  return payload as T;
}
