import { describe, expect, it } from "vitest";
import { ApiError } from "@/api/client";
import { errorMessage, fieldMessage } from "./error-messages";

describe("errorMessage", () => {
  it("maps a known code to text", () => {
    expect(errorMessage(new ApiError(409, "key_name_taken"))).toBe("An active key with this name already exists.");
  });

  it("never shows an unknown code", () => {
    expect(errorMessage(new ApiError(500, "internal"))).toBe("Something went wrong. Try again.");
    expect(errorMessage(new Error("boom"))).toBe("Something went wrong. Try again.");
  });
});

describe("fieldMessage", () => {
  it("maps field reasons", () => {
    expect(fieldMessage("name", "too_long")).toBe("Use 40 characters or fewer.");
    expect(fieldMessage("name", undefined)).toBeUndefined();
  });

  it("uses field-specific text where a reason means something else per field", () => {
    expect(fieldMessage("monthly_limit_nano", "too_small")).toBe("Enter at least $1.00.");
    expect(fieldMessage("monthly_limit_nano", "too_large")).toBe("Enter at most $100,000.00.");
    expect(fieldMessage("name", "invalid_format")).toBe("This value is not valid.");
  });
});
