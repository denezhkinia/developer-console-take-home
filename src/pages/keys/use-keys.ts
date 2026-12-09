import { useCallback, useEffect, useState } from "react";
import { listKeys } from "@/api/keys";
import type { ApiKey } from "@/api/types";
import { errorMessage } from "@/lib/error-messages";

/** A loaded keys list, page by page. */
export interface ReadyKeys {
  status: "ready";
  /** The search these items match. */
  search: string;
  items: ApiKey[];
  nextCursor: string | null;
  loadingMore: boolean;
  /** Aborted once a newer list replaces this one. */
  signal: AbortSignal;
}

export type KeysState = { status: "loading" } | { status: "error"; message: string } | ReadyKeys;

/**
 * The keys list for `search`, page by page. Responses arrive in any order:
 * only those for the current list reach the state, the others are cancelled.
 */
export function useKeys(search: string) {
  const [state, setState] = useState<KeysState>({ status: "loading" });
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    listKeys({ search, signal })
      .then((page) => {
        if (signal.aborted) return;
        setState({ status: "ready", search, items: page.items, nextCursor: page.next_cursor, loadingMore: false, signal });
      })
      .catch((error: unknown) => {
        if (signal.aborted) return;
        setState({ status: "error", message: errorMessage(error) });
      });
    return () => controller.abort();
  }, [search, reloadCount]);

  const reload = useCallback(() => {
    setState({ status: "loading" });
    setReloadCount((count) => count + 1);
  }, []);

  const loadMore = useCallback(async () => {
    if (state.status !== "ready" || !state.nextCursor || state.loadingMore || state.signal.aborted) return;
    const { signal } = state;
    const updateList = (update: (list: ReadyKeys) => KeysState) =>
      setState((current) => (current.status === "ready" && current.signal === signal ? update(current) : current));

    updateList((list) => ({ ...list, loadingMore: true }));
    try {
      const page = await listKeys({ search: state.search, cursor: state.nextCursor, signal });
      if (signal.aborted) return;
      updateList((list) => ({
        ...list,
        items: [...list.items, ...page.items],
        nextCursor: page.next_cursor,
        loadingMore: false,
      }));
    } catch (error) {
      if (signal.aborted) return;
      updateList(() => ({ status: "error", message: errorMessage(error) }));
    }
  }, [state]);

  /** Puts a changed key back into the list without loading the list again. */
  const replaceKey = useCallback((key: ApiKey) => {
    setState((current) =>
      current.status === "ready"
        ? { ...current, items: current.items.map((item) => (item.id === key.id ? key : item)) }
        : current,
    );
  }, []);

  return { state, reload, loadMore, replaceKey };
}
