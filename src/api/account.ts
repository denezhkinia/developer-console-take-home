import { request } from "@/api/client";
import type { Billing, DemoUser, Member, Session, UsageReport } from "@/api/types";

export function getSession(signal?: AbortSignal): Promise<Session> {
  return request<Session>("/v1/session", { signal });
}

export function getUsage(signal?: AbortSignal): Promise<UsageReport> {
  return request<UsageReport>("/v1/usage", { signal });
}

export function listMembers(signal?: AbortSignal): Promise<{ items: Member[] }> {
  return request<{ items: Member[] }>("/v1/members", { signal });
}

export function getBilling(signal?: AbortSignal): Promise<Billing> {
  return request<Billing>("/v1/billing", { signal });
}

/** Mock-only endpoint behind the demo user switcher. */
export function listDemoUsers(signal?: AbortSignal): Promise<{ items: DemoUser[] }> {
  return request<{ items: DemoUser[] }>("/__mock/users", { signal });
}
