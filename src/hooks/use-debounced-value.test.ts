// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDebouncedValue } from "./use-debounced-value";

/** The debounce delay under test. */
const DELAY_MS = 250;

describe("useDebouncedValue", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function render(initial: string) {
    return renderHook(({ value }) => useDebouncedValue(value, DELAY_MS), { initialProps: { value: initial } });
  }

  it("returns the first value straight away", () => {
    const { result } = render("ingest");

    expect(result.current).toBe("ingest");
  });

  it("returns a new value once it has stayed the same for the delay", () => {
    const { result, rerender } = render("");

    rerender({ value: "ingest" });
    act(() => vi.advanceTimersByTime(DELAY_MS - 1));
    expect(result.current).toBe("");

    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe("ingest");
  });

  it("starts the wait again on every change, so only the last value comes through", () => {
    const { result, rerender } = render("");

    rerender({ value: "i" });
    act(() => vi.advanceTimersByTime(DELAY_MS - 50));
    rerender({ value: "in" });
    act(() => vi.advanceTimersByTime(DELAY_MS - 50));
    rerender({ value: "ing" });
    act(() => vi.advanceTimersByTime(DELAY_MS - 1));
    expect(result.current).toBe("");

    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe("ing");
  });

  it("waits for the new delay when the delay changes", () => {
    const { result, rerender } = renderHook(({ value, ms }) => useDebouncedValue(value, ms), {
      initialProps: { value: "", ms: DELAY_MS },
    });

    rerender({ value: "ingest", ms: DELAY_MS * 2 });
    act(() => vi.advanceTimersByTime(DELAY_MS * 2 - 1));
    expect(result.current).toBe("");

    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe("ingest");
  });

  it("returns a function value as is, without calling it", () => {
    const first = vi.fn(() => "first");
    const second = vi.fn(() => "second");
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, DELAY_MS), {
      initialProps: { value: first },
    });
    expect(result.current).toBe(first);

    rerender({ value: second });
    act(() => vi.advanceTimersByTime(DELAY_MS));

    expect(result.current).toBe(second);
    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();
  });

  it("leaves no timer behind after unmount", () => {
    const { rerender, unmount } = render("");

    rerender({ value: "ingest" });
    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });
});
