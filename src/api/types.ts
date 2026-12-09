// Hand-written from contract/openapi.yaml (v1.4; ApiKey and UpdateKeyRequest v1.7).

export interface UserRef {
  id: string;
  name: string;
  email?: string;
}

/** What the current member may do. The backend enforces the same rules. */
export interface Permissions {
  keys_create: boolean;
  /** Rename a key and change its spend limit. */
  keys_update: boolean;
  keys_revoke: boolean;
  members_invite: boolean;
  billing_view: boolean;
}

export interface Session {
  user: UserRef;
  organization: { id: string; name: string };
  /** Role id, defined by the provider. Never branch on it: use `permissions`. */
  role: string;
  /** Human-readable role name, ready to show. */
  role_label: string;
  permissions: Permissions;
}

export interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  status: "active" | "revoked";
  created_at: string;
  last_used_at: string | null;
  created_by: UserRef;
  /** Limit for the current calendar month (UTC), nano-USD; null = no limit. */
  monthly_limit_nano: string | null;
  /** Spend since the start of the calendar month (UTC), nano-USD. */
  spent_this_month_nano: string;
}

/** Send only the fields that change. */
export interface UpdateKeyRequest {
  name?: string;
  /** Nano-USD in whole cents, 1.00–100,000.00 USD; null removes the limit. */
  monthly_limit_nano?: string | null;
}

export interface ApiKeyWithSecret extends ApiKey {
  secret: string;
}

export interface ApiKeyList {
  items: ApiKey[];
  next_cursor: string | null;
}

export interface UsageRow {
  date: string;
  model: string;
  requests: number;
  input_tokens: number;
  output_tokens: number;
  cost_nano: string;
}

export interface UsageReport {
  items: UsageRow[];
  total_cost_nano: string;
}

export interface Member {
  id: string;
  name: string;
  email: string;
  role: string;
  role_label: string;
  joined_at: string;
}

export interface Purchase {
  id: string;
  created_at: string;
  amount_nano: string;
  status: "succeeded" | "refunded" | "failed";
}

export interface Billing {
  balance_nano: string;
  purchases: Purchase[];
}

export interface DemoUser {
  id: string;
  name: string;
  role_label: string;
}
