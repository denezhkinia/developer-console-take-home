import { ApiError } from "@/api/client";
import { MAX_SPEND_LIMIT_NANO, MIN_SPEND_LIMIT_NANO } from "@/api/spend-limit-bounds";
import { formatNanoUsd } from "@/lib/money";

// Text for every error code the console can show. Customers never see a raw
// code or the server's `message`.
const MESSAGES: Record<string, string> = {
  unauthenticated: "Your session has ended. Sign in again.",
  forbidden: "You don't have permission to do this.",
  feature_not_enabled: "This feature isn't available for your organization.",
  validation_failed: "Check the highlighted fields.",
  key_not_found: "This key no longer exists. Reload the page.",
  key_name_taken: "An active key with this name already exists.",
  key_revoked: "This key is revoked and can't be changed.",
  // Not in the contract, but the backend sends it.
  limit_below_spend: "This key has already spent more than that this month. Set a higher limit.",
  network: "Can't reach the server. Check your connection.",
};

const FALLBACK = "Something went wrong. Try again.";

// Reasons any field can get.
const FIELD_MESSAGES: Record<string, string> = {
  required: "Enter a value.",
  too_long: "Use 40 characters or fewer.",
};

// Field-specific text, takes precedence over FIELD_MESSAGES.
const FIELD_MESSAGES_BY_FIELD: Record<string, Record<string, string>> = {
  monthly_limit_nano: {
    invalid_format: "Enter an amount in USD, like 250 or 250.50.",
    too_small: `Enter at least ${formatNanoUsd(MIN_SPEND_LIMIT_NANO.toString())}.`,
    too_large: `Enter at most ${formatNanoUsd(MAX_SPEND_LIMIT_NANO.toString())}.`,
    below_spend: "Enter at least what this key has spent this month.",
    forbidden: "You don't have permission to change the spend limit.",
  },
};

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return MESSAGES[error.code] ?? FALLBACK;
  return FALLBACK;
}

export function fieldMessage(field: string, reason: string | undefined): string | undefined {
  if (!reason) return undefined;
  return FIELD_MESSAGES_BY_FIELD[field]?.[reason] ?? FIELD_MESSAGES[reason] ?? "This value is not valid.";
}
