import type { ApiKey } from "@/api/types";
import { parseUsdToNano } from "@/lib/money";

type KeySpend = Pick<ApiKey, "status" | "monthly_limit_nano" | "spent_this_month_nano">;

/** Active key at or over its limit: the backend rejects its requests. */
export function isLimitReached(key: KeySpend): boolean {
  if (key.status !== "active" || key.monthly_limit_nano === null) return false;
  return BigInt(key.spent_this_month_nano) >= BigInt(key.monthly_limit_nano);
}

// Bounds from the contract.
const MIN_LIMIT_NANO = 1_000_000_000n; // 1.00 USD
const MAX_LIMIT_NANO = 100_000_000_000_000n; // 100,000.00 USD

export type LimitInputReason = "invalid_format" | "too_small" | "too_large" | "below_spend";

export type LimitInput =
  | { kind: "unchanged" }
  | { kind: "changed"; nano: string | null }
  | { kind: "invalid"; reason: LimitInputReason };

/** Empty input = no limit. The current limit is "unchanged" and not re-validated. */
export function readLimitInput(input: string, key: Pick<ApiKey, "monthly_limit_nano" | "spent_this_month_nano">): LimitInput {
  let nano: string | null = null;
  if (input.trim() !== "") {
    nano = parseUsdToNano(input);
    if (nano === null) return { kind: "invalid", reason: "invalid_format" };
  }

  const current = key.monthly_limit_nano;
  if (nano === current || (nano !== null && current !== null && BigInt(nano) === BigInt(current))) {
    return { kind: "unchanged" };
  }
  if (nano === null) return { kind: "changed", nano };

  const value = BigInt(nano);
  if (value < MIN_LIMIT_NANO) return { kind: "invalid", reason: "too_small" };
  if (value > MAX_LIMIT_NANO) return { kind: "invalid", reason: "too_large" };
  if (value < BigInt(key.spent_this_month_nano)) return { kind: "invalid", reason: "below_spend" };
  return { kind: "changed", nano };
}
