import { ApiError } from "@/api/client";
import { MAX_SPEND_LIMIT_NANO, MIN_SPEND_LIMIT_NANO } from "@/api/spend-limit-bounds";
import type { ApiKey } from "@/api/types";
import { parseUsdToNano } from "@/lib/money";

type KeySpend = Pick<ApiKey, "monthly_limit_nano" | "spent_this_month_nano">;

/** Active key at or over its limit: the backend rejects its requests. */
export function isLimitReached(key: KeySpend & Pick<ApiKey, "status">): boolean {
  if (key.status !== "active" || key.monthly_limit_nano === null) return false;
  return BigInt(key.spent_this_month_nano) >= BigInt(key.monthly_limit_nano);
}

export type InvalidLimitReason = "invalid_format" | "too_small" | "too_large" | "below_spend";

/** What the limit field asks for, compared with the key's current limit. */
export type LimitChange =
  | { kind: "unchanged" }
  | { kind: "changed"; nano: string | null }
  | { kind: "invalid"; reason: InvalidLimitReason };

/** Empty input = no limit. The current limit is "unchanged" and not re-validated. */
export function readLimitChange(input: string, key: KeySpend): LimitChange {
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
  if (value < MIN_SPEND_LIMIT_NANO) return { kind: "invalid", reason: "too_small" };
  if (value > MAX_SPEND_LIMIT_NANO) return { kind: "invalid", reason: "too_large" };
  if (value < BigInt(key.spent_this_month_nano)) return { kind: "invalid", reason: "below_spend" };
  return { kind: "changed", nano };
}

/** Field reason for a refused request that changed the limit; some arrive as an error code. */
export function limitErrorReason(error: unknown): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  if (error.fields.monthly_limit_nano) return error.fields.monthly_limit_nano;
  if (error.code === "limit_below_spend") return "below_spend";
  // Editing is gated on keys_update, so a refusal here is about the limit:
  // the backend lets fewer members change it than the contract says.
  if (error.code === "forbidden") return "forbidden";
  return undefined;
}
