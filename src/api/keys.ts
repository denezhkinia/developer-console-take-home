import { request } from "@/api/client";
import type { ApiKey, ApiKeyList, ApiKeyWithSecret, UpdateKeyRequest } from "@/api/types";

export function listKeys(params: {
  search?: string;
  cursor?: string | null;
  signal?: AbortSignal;
}): Promise<ApiKeyList> {
  return request<ApiKeyList>("/v1/keys", {
    query: { search: params.search, cursor: params.cursor },
    signal: params.signal,
  });
}

/**
 * `idempotencyKey` identifies one attempt to create a key. Send the same value
 * when the user retries after a failed or lost request.
 */
export function createKey(name: string, idempotencyKey: string): Promise<ApiKeyWithSecret> {
  return request<ApiKeyWithSecret>("/v1/keys", {
    method: "POST",
    body: { name },
    headers: { "idempotency-key": idempotencyKey },
  });
}

export function updateKey(id: string, changes: UpdateKeyRequest): Promise<ApiKey> {
  return request<ApiKey>(`/v1/keys/${encodeURIComponent(id)}`, { method: "PATCH", body: changes });
}

export function revokeKey(id: string): Promise<ApiKey> {
  return request<ApiKey>(`/v1/keys/${encodeURIComponent(id)}/revoke`, { method: "POST" });
}
