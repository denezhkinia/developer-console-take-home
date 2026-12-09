import { PlusIcon, SearchIcon } from "lucide-react";
import { useState } from "react";
import type { ApiKey } from "@/api/types";
import { PageHeader } from "@/components/page-header";
import { EmptyState, ErrorState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TableSkeleton } from "@/components/ui/skeleton";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useSession } from "@/hooks/use-session";
import { CreateKeyDialog } from "./create-key-dialog";
import { EditKeyDialog } from "./edit-key-dialog";
import { keysCopy } from "./keys.copy";
import { KeysTable } from "./keys-table";
import { RevokeKeyDialog } from "./revoke-key-dialog";
import { useKeys } from "./use-keys";

/** How long typing must pause before the search is sent. */
const SEARCH_DELAY_MS = 250;

export function KeysPage() {
  const { permissions } = useSession();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, SEARCH_DELAY_MS);
  const { state, reload, loadMore, replaceKey } = useKeys(debouncedSearch);
  /** The list on screen is for an older search; the one for `search` is on its way. */
  const listIsStale = state.status === "ready" && (state.refreshing || state.search !== search);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ApiKey | null>(null);
  const [revoking, setRevoking] = useState<ApiKey | null>(null);

  const canCreate = permissions.keys_create;

  return (
    <>
      <PageHeader
        title={keysCopy.title}
        description={keysCopy.description}
        action={
          canCreate ? (
            <Button onClick={() => setCreating(true)}>
              <PlusIcon aria-hidden="true" />
              {keysCopy.create}
            </Button>
          ) : null
        }
      />

      <div className="relative mb-4 max-w-sm">
        <SearchIcon
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          className="pl-9"
          aria-label={keysCopy.searchLabel}
          placeholder={keysCopy.searchPlaceholder}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      {state.status === "loading" ? <TableSkeleton label={keysCopy.loading} /> : null}

      {state.status === "error" ? (
        <ErrorState message={state.message} retryLabel={keysCopy.retry} onRetry={reload} />
      ) : null}

      {state.status === "ready" && state.items.length === 0 ? (
        state.search ? (
          <EmptyState title={keysCopy.noMatches(state.search)} description={keysCopy.noMatchesHint} />
        ) : (
          <EmptyState title={keysCopy.empty.title} description={keysCopy.empty.description} />
        )
      ) : null}

      {state.status === "ready" && state.items.length > 0 ? (
        <>
          <div aria-busy={listIsStale} className={listIsStale ? "opacity-60 transition-opacity" : undefined}>
            <KeysTable
              keys={state.items}
              canEdit={permissions.keys_update}
              canRevoke={permissions.keys_revoke}
              onEdit={setEditing}
              onRevoke={setRevoking}
            />
          </div>
          {state.nextCursor ? (
            <div className="mt-4 flex justify-center">
              <Button variant="outline" disabled={state.loadingMore || listIsStale} onClick={() => void loadMore()}>
                {keysCopy.loadMore}
              </Button>
            </div>
          ) : null}
        </>
      ) : null}

      {/* Re-checked here too: a dialog must not outlive the permission that opened it. */}
      {creating && permissions.keys_create ? (
        <CreateKeyDialog
          canSetLimit={permissions.keys_update}
          onClose={() => setCreating(false)}
          onCreated={reload}
        />
      ) : null}
      {editing && permissions.keys_update ? (
        <EditKeyDialog key={editing.id} apiKey={editing} onClose={() => setEditing(null)} onSaved={replaceKey} />
      ) : null}
      {revoking && permissions.keys_revoke ? (
        <RevokeKeyDialog key={revoking.id} apiKey={revoking} onClose={() => setRevoking(null)} onRevoked={replaceKey} />
      ) : null}
    </>
  );
}
