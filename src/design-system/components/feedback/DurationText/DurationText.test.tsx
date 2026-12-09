import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";

import { expectNoAxeViolations } from "../../../../test/axe";
import DurationText from "./DurationText";
import { formatDuration } from "./formatDuration";

describe("formatDuration", () => {
  it.each([
    [0, "0s"],
    [999, "0s"],
    [45_000, "45s"],
    [252_000, "4m 12s"],
    [3_780_000, "1h 03m"],
    [86_400_000, "1d"],
    [187_200_000, "2d 4h"],
    [-1, "0s"],
    [-90_000, "0s"],
    [Number.NaN, "0s"],
  ])("formats %i ms as %s in English", (ms, expected) => {
    expect(formatDuration(ms, "en")).toBe(expected);
  });

  it("words the units in the language it is given", () => {
    const hebrew = formatDuration(252_000, "he");
    expect(hebrew).toMatch(/^4\s?\S+ 12\s?\S+$/);
    expect(hebrew).toMatch(/[֐-׿]/);
    expect(hebrew).not.toContain("m");
  });
});

describe("DurationText", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows a finished span as a time element in its language", async () => {
    render(<DurationText start={1_000} end={253_000} locale="en" testId="probe" />);
    const el = screen.getByTestId("probe");
    expect(el.tagName).toBe("TIME");
    expect(el).toHaveTextContent("4m 12s");
    expect(el).toHaveAttribute("dateTime", "PT252S");
    expect(el).toHaveAttribute("lang", "en");
    expect(el).toHaveAttribute("dir", "auto");
    expect(vi.getTimerCount()).toBe(0);
    vi.useRealTimers();
    await expectNoAxeViolations(el.parentElement!);
  });

  it("words a Hebrew span in Hebrew", () => {
    render(<DurationText start={0} end={45_000} locale="he" testId="probe" />);
    expect(screen.getByTestId("probe").textContent).toBe(formatDuration(45_000, "he"));
    expect(screen.getByTestId("probe")).toHaveAttribute("lang", "he");
  });

  it("shows a given now as is, without ticking", () => {
    render(<DurationText start={0} end={null} now={45_000} locale="en" testId="probe" />);
    expect(screen.getByTestId("probe")).toHaveTextContent("45s");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("counts up every second while running, and stops on unmount", () => {
    vi.setSystemTime(10_000);
    const { unmount } = render(<DurationText start={0} end={null} locale="en" testId="probe" />);
    expect(screen.getByTestId("probe")).toHaveTextContent("10s");
    expect(vi.getTimerCount()).toBe(1);

    act(() => {
      vi.advanceTimersByTime(2_000);
    });
    expect(screen.getByTestId("probe")).toHaveTextContent("12s");

    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("requires the language its units are worded in", () => {
    // @ts-expect-error: the units are words, so the language is the caller's
    render(<DurationText start={0} end={1_000} testId="probe" />);
  });
});
