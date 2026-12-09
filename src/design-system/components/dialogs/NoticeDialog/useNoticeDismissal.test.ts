import { afterEach, describe, expect, it, vi } from "vitest";

import { dismissNotice, forgetNoticeDismissals, isNoticeDismissed, subscribeToNotice } from "./useNoticeDismissal";

const KEY = "probe.notice";
const NOW = new Date("2026-10-15T12:00:00Z").getTime();
const DAY_MS = 24 * 60 * 60 * 1000;

afterEach(() => {
  forgetNoticeDismissals();
});

describe("a notice's dismissal", () => {
  it("starts undismissed, and keeps the time of the dismissal in localStorage under its key", () => {
    expect(isNoticeDismissed(KEY, 30, NOW)).toBe(false);
    dismissNotice(KEY, NOW);
    expect(localStorage.getItem(KEY)).toBe(String(NOW));
    expect(isNoticeDismissed(KEY, 30, NOW)).toBe(true);
    expect(isNoticeDismissed("another.notice", 30, NOW)).toBe(false);
  });

  it("holds for its days, then lapses — and a new dismissal starts a new span", () => {
    dismissNotice(KEY, NOW);
    expect(isNoticeDismissed(KEY, 30, NOW + 30 * DAY_MS - 1)).toBe(true);
    expect(isNoticeDismissed(KEY, 30, NOW + 30 * DAY_MS)).toBe(false);
    expect(isNoticeDismissed(KEY, 7, NOW + 7 * DAY_MS)).toBe(false);
    dismissNotice(KEY, NOW + 30 * DAY_MS);
    expect(isNoticeDismissed(KEY, 30, NOW + 60 * DAY_MS - 1)).toBe(true);
  });

  it("reads the clock when no time is given", () => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
    try {
      dismissNotice(KEY);
      expect(localStorage.getItem(KEY)).toBe(String(NOW));
      vi.setSystemTime(NOW + DAY_MS);
      expect(isNoticeDismissed(KEY, 2)).toBe(true);
      vi.setSystemTime(NOW + 2 * DAY_MS);
      expect(isNoticeDismissed(KEY, 2)).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([
    ["an unreadable value", "soon"],
    ["a negative number", "-5"],
    ["a fraction", "1.5"],
    ["an empty value", ""],
    ["a future time", String(NOW + DAY_MS)],
  ])("does not count %s as a dismissal", (_, value) => {
    localStorage.setItem(KEY, value);
    expect(isNoticeDismissed(KEY, 30, NOW)).toBe(false);
  });

  it("tells its key's subscribers, until they unsubscribe, and no other key's", () => {
    const listener = vi.fn();
    const other = vi.fn();
    const unsubscribe = subscribeToNotice(KEY, listener);
    const unsubscribeOther = subscribeToNotice("another.notice", other);
    dismissNotice(KEY, NOW);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(other).not.toHaveBeenCalled();
    unsubscribe();
    unsubscribeOther();
    dismissNotice(KEY, NOW);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("wakes its subscribers when another tab dismisses it or clears the storage, and on no other key", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeToNotice(KEY, listener);
    window.dispatchEvent(new StorageEvent("storage", { key: "app.theme" }));
    expect(listener).not.toHaveBeenCalled();
    window.dispatchEvent(new StorageEvent("storage", { key: KEY, newValue: String(NOW) }));
    window.dispatchEvent(new StorageEvent("storage", { key: null }));
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
    window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("holds the dismissal in memory where localStorage refuses it, for the page's life", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    dismissNotice(KEY, NOW);
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(isNoticeDismissed(KEY, 30, NOW)).toBe(true);
    forgetNoticeDismissals();
    expect(isNoticeDismissed(KEY, 30, NOW)).toBe(false);
  });
});
