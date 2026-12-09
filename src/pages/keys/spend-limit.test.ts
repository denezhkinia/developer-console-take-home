import { describe, expect, it } from "vitest";
import { isLimitReached } from "./spend-limit";

const USD = 1_000_000_000n;
const key = (spent: bigint, limit: bigint | null, status: "active" | "revoked" = "active") => ({
  status,
  spent_this_month_nano: (spent * USD).toString(),
  monthly_limit_nano: limit === null ? null : (limit * USD).toString(),
});

describe("isLimitReached", () => {
  it("is reached when the spend equals or passes the limit", () => {
    expect(isLimitReached(key(500n, 500n))).toBe(true);
    expect(isLimitReached(key(501n, 500n))).toBe(true);
    expect(isLimitReached(key(499n, 500n))).toBe(false);
  });

  it("is never reached without a limit or on a revoked key", () => {
    expect(isLimitReached(key(10_000n, null))).toBe(false);
    expect(isLimitReached(key(600n, 500n, "revoked"))).toBe(false);
  });
});
