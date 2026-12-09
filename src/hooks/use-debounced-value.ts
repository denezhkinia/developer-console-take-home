import { useEffect, useState } from "react";

/** `value`, but only once it has stayed the same for `ms`. */
export function useDebouncedValue<T>(value: T, ms: number): T {
  // Wrapped, so React stores a function value instead of calling it as an initializer or updater.
  const [debounced, setDebounced] = useState<T>(() => value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(() => value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);

  return debounced;
}
