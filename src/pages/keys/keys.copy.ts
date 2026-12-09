import { brand } from "@/brands";

// With spend limits the dialog edits more than the name.
const editVerb = brand.features.spendLimits ? "Edit" : "Rename";

export const keysCopy = {
  title: "API keys",
  description: "Keys let your services call the API on behalf of this organization.",
  create: "Create key",
  searchLabel: "Search keys",
  searchPlaceholder: "Search by name",
  loading: "Loading keys",
  retry: "Try again",
  loadMore: "Load more",
  empty: {
    title: "No API keys yet",
    description: "Create a key to start sending requests.",
  },
  noMatches: (query: string) => `No keys match “${query}”`,
  noMatchesHint: "Check the spelling or clear the search.",
  columns: {
    name: "Name",
    key: "Key",
    createdBy: "Created by",
    created: "Created",
    lastUsed: "Last used",
    spent: "Spent this month",
    status: "Status",
    actions: "Actions",
  },
  status: {
    active: "Active",
    revoked: "Revoked",
  },
  neverUsed: "Never",
  spend: {
    ofLimit: (limit: string) => `of ${limit}`,
    noLimit: "· No limit",
    limitReached: "Limit reached",
  },
  edit: editVerb,
  revoke: "Revoke",
  editLabel: (name: string) => `${editVerb} ${name}`,
  revokeLabel: (name: string) => `Revoke ${name}`,
  limitField: {
    label: "Monthly spend limit (USD)",
    placeholder: "No limit",
  },
  createDialog: {
    title: "Create API key",
    description: "Give the key a name that tells you where it is used.",
    nameLabel: "Name",
    namePlaceholder: "checkout-service",
    limitHint: "Optional. The limit resets on the 1st of each month at 00:00 UTC.",
    limitNotSet: (reason: string) => `The key was created without a spend limit. ${reason} You can set it later with Edit.`,
    limitUnconfirmed:
      "The key was created, but its spend limit could not be confirmed. Check it in the keys table and set it with Edit if it's missing.",
    cancel: "Cancel",
    submit: "Create key",
    submitting: "Creating…",
    createdTitle: "Key created",
    createdDescription: "Copy the key now. For security reasons you won't be able to see it again.",
    secretLabel: "Your new API key",
    copy: "Copy",
    copied: "Copied",
    done: "Done",
  },
  editDialog: {
    title: `${editVerb} key`,
    nameLabel: "Name",
    removeLimit: "Remove limit",
    limitHint: (spent: string) =>
      `Spent this month: ${spent}. The limit resets on the 1st of each month at 00:00 UTC.`,
    cancel: "Cancel",
    submit: "Save",
    submitting: "Saving…",
  },
  revokeDialog: {
    title: (name: string) => `Revoke ${name}?`,
    description: "Requests made with this key will start failing immediately. This can't be undone.",
    cancel: "Cancel",
    submit: "Revoke key",
    submitting: "Revoking…",
  },
};
