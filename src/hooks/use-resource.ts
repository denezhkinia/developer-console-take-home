import { useCallback, useEffect, useState } from "react";
import { errorMessage } from "@/lib/error-messages";

export type Resource<T> =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: T };

/**
 * Loads something once when the component mounts. `reload` loads it again.
 * `load` gets a signal that is aborted when a newer load starts or the component
 * unmounts; a cancelled load never reaches the state.
 */
export function useResource<T>(load: (signal: AbortSignal) => Promise<T>): Resource<T> & { reload: () => void } {
  const [state, setState] = useState<Resource<T>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    load(signal)
      .then((data) => {
        if (!signal.aborted) setState({ status: "ready", data });
      })
      .catch((error: unknown) => {
        if (!signal.aborted) setState({ status: "error", message: errorMessage(error) });
      });
    return () => controller.abort();
    // `load` is a module-level function in every caller.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const reload = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((value) => value + 1);
  }, []);

  return { ...state, reload };
}
