import type { ApiKey } from "@/api/types";

type KeySpend = Pick<ApiKey, "status" | "monthly_limit_nano" | "spent_this_month_nano">;

/** Active key at or over its limit: the backend rejects its requests. */
export function isLimitReached(key: KeySpend): boolean {
  if (key.status !== "active" || key.monthly_limit_nano === null) return false;
  return BigInt(key.spent_this_month_nano) >= BigInt(key.monthly_limit_nano);
}
