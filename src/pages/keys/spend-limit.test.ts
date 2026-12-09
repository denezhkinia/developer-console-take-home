import { describe, expect, it } from "vitest";
import { ApiError } from "@/api/client";
import { isLimitReached, limitErrorReason, readLimitChange } from "./spend-limit";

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

describe("readLimitChange", () => {
  const notebooks = { spent_this_month_nano: (310n * USD).toString(), monthly_limit_nano: (500n * USD).toString() };
  const unlimited = { spent_this_month_nano: (96n * USD).toString(), monthly_limit_nano: null };

  it("treats the current limit, however it is written, as unchanged", () => {
    expect(readLimitChange("500.00", notebooks)).toEqual({ kind: "unchanged" });
    expect(readLimitChange("$500", notebooks)).toEqual({ kind: "unchanged" });
    expect(readLimitChange("  ", unlimited)).toEqual({ kind: "unchanged" });
  });

  it("does not re-check an unchanged limit the key has already spent past", () => {
    const over = { spent_this_month_nano: (520n * USD).toString(), monthly_limit_nano: (500n * USD).toString() };
    expect(readLimitChange("500.00", over)).toEqual({ kind: "unchanged" });
  });

  it("sets, changes and removes a limit", () => {
    expect(readLimitChange("250.50", unlimited)).toEqual({ kind: "changed", nano: "250500000000" });
    expect(readLimitChange("1,000", notebooks)).toEqual({ kind: "changed", nano: (1000n * USD).toString() });
    expect(readLimitChange("", notebooks)).toEqual({ kind: "changed", nano: null });
  });

  it("accepts a limit equal to the spend", () => {
    expect(readLimitChange("310", notebooks)).toEqual({ kind: "changed", nano: (310n * USD).toString() });
  });

  it("rejects what the backend would reject", () => {
    expect(readLimitChange("12.345", unlimited)).toEqual({ kind: "invalid", reason: "invalid_format" });
    expect(readLimitChange("0.99", unlimited)).toEqual({ kind: "invalid", reason: "too_small" });
    expect(readLimitChange("100000.01", unlimited)).toEqual({ kind: "invalid", reason: "too_large" });
    expect(readLimitChange("309.99", notebooks)).toEqual({ kind: "invalid", reason: "below_spend" });
  });
});

describe("limitErrorReason", () => {
  it("reads the field reason, or the error codes that refuse a limit", () => {
    expect(limitErrorReason(new ApiError(400, "validation_failed", { monthly_limit_nano: "too_large" }))).toBe("too_large");
    expect(limitErrorReason(new ApiError(422, "limit_below_spend"))).toBe("below_spend");
    expect(limitErrorReason(new ApiError(403, "forbidden"))).toBe("forbidden");
  });

  it("has no reason for other errors", () => {
    expect(limitErrorReason(new ApiError(0, "network"))).toBeUndefined();
    expect(limitErrorReason(new Error("boom"))).toBeUndefined();
  });
});
