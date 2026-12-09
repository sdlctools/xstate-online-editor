import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@mui/material/styles";

import { expectNoAxeViolations } from "../../../../test/axe";
import { buildTheme } from "../../../theme";
import { defaultTheme } from "../../../themes";
import ToastStack, { TOAST_DURATION_MS, type ToastItem } from "./ToastStack";
import { withLeaving } from "./toastList";

const item = (key: string, extra: Partial<ToastItem> = {}): ToastItem => ({ key, content: <span>{`toast ${key}`}</span>, ...extra });

const stack = (items: ToastItem[], onDismiss: (key: string) => void = () => {}) => (
  <ToastStack items={items} onDismiss={onDismiss} closeLabel="Close" label="Notifications" testId="probe" />
);

describe("withLeaving", () => {
  const drawn = (keys: string[], leaving: string[] = []) => keys.map((key) => ({ item: item(key), leaving: leaving.includes(key) }));
  const keysOf = (list: { item: ToastItem; leaving: boolean }[]) => list.map(({ item: { key }, leaving }) => (leaving ? `-${key}` : key));

  it("keeps a toast that left where it was, before the one that followed it", () => {
    expect(keysOf(withLeaving(drawn(["a", "b", "c"]), [item("a"), item("c")]))).toEqual(["a", "-b", "c"]);
    expect(keysOf(withLeaving(drawn(["a", "b"]), [item("b"), item("c")]))).toEqual(["-a", "b", "c"]);
    expect(keysOf(withLeaving(drawn(["a", "b"]), []))).toEqual(["-a", "-b"]);
  });

  it("shows a leaving toast again when its key comes back", () => {
    expect(keysOf(withLeaving(drawn(["a", "b"], ["a"]), [item("a"), item("b")]))).toEqual(["a", "b"]);
  });
});

describe("ToastStack", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("draws every toast, oldest first, in a named live region", async () => {
    render(stack([item("a"), item("b")]));
    const region = screen.getByRole("region", { name: "Notifications" });
    expect(region).toHaveAttribute("aria-live", "polite");
    expect(screen.getByTestId("probe-a")).toHaveTextContent("toast a");
    expect(region.textContent?.indexOf("toast a")).toBeLessThan(region.textContent?.indexOf("toast b") ?? -1);
    await expectNoAxeViolations(region);
  });

  it("shows the severity by an icon as well as the edge, named when given words", async () => {
    render(stack([item("a", { severity: "error", severityLabel: "Error" }), item("b", { severity: "success" })]));
    expect(screen.getByTestId("probe-a")).toHaveAttribute("data-severity", "error");
    expect(screen.getByRole("img", { name: "Error" })).toBe(screen.getByTestId("probe-a-icon"));
    expect(screen.getByTestId("probe-b-icon")).toHaveAttribute("aria-hidden", "true");
    await expectNoAxeViolations(screen.getByRole("region"));
  });

  it("draws only the newest `max`", () => {
    render(<ToastStack items={[item("a"), item("b"), item("c")]} max={2} onDismiss={() => {}} closeLabel="Close" label="Notifications" testId="probe" />);
    expect(screen.queryByTestId("probe-a")).toBeNull();
    expect(screen.getByTestId("probe-b")).toBeInTheDocument();
    expect(screen.getByTestId("probe-c")).toBeInTheDocument();
  });

  it("dismisses by its close button, from the keyboard too", async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(stack([item("a")], onDismiss));
    await user.click(screen.getByRole("button", { name: "Close" }));
    screen.getByRole("button", { name: "Close" }).focus();
    await user.keyboard("{Enter}");
    expect(onDismiss).toHaveBeenNthCalledWith(1, "a");
    expect(onDismiss).toHaveBeenNthCalledWith(2, "a");
  });

  it("lets a dismissed toast fold away, hidden and inert meanwhile, then removes it", async () => {
    const { rerender } = render(stack([item("a"), item("b")]));
    rerender(stack([item("b")]));
    const slot = screen.getByTestId("probe-a-slot");
    expect(slot).toHaveAttribute("aria-hidden", "true");
    expect(slot).toHaveAttribute("inert");
    expect(screen.getAllByRole("button", { name: "Close" })).toHaveLength(1);
    await waitFor(() => expect(screen.queryByTestId("probe-a")).toBeNull());
    expect(screen.getByTestId("probe-b")).toBeInTheDocument();
  });

  it("removes it at once under reduced motion (the theme's durations are 0)", async () => {
    vi.useFakeTimers();
    const theme = buildTheme(defaultTheme, "light", "ltr", { reducedMotion: true });
    const { rerender } = render(<ThemeProvider theme={theme}>{stack([item("a")])}</ThemeProvider>);
    rerender(<ThemeProvider theme={theme}>{stack([])}</ThemeProvider>);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.queryByTestId("probe-a")).toBeNull();
  });

  it("dismisses by its timer, 30 s by default, held while the pointer is on it", () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(stack([item("a")], onDismiss));
    act(() => {
      vi.advanceTimersByTime(TOAST_DURATION_MS - 10_000);
    });
    fireEvent.mouseEnter(screen.getByTestId("probe-a"));
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(onDismiss).not.toHaveBeenCalled();
    fireEvent.mouseLeave(screen.getByTestId("probe-a"));
    act(() => {
      vi.advanceTimersByTime(9_000);
    });
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1_100);
    });
    expect(onDismiss).toHaveBeenCalledWith("a");
  });

  it("holds its timer while the focus is in it", () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(stack([item("a", { duration: 1_000 })], onDismiss));
    act(() => {
      screen.getByRole("button", { name: "Close" }).focus();
    });
    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("stays until dismissed with a null duration", () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(stack([item("a", { duration: null })], onDismiss));
    act(() => {
      vi.advanceTimersByTime(10 * TOAST_DURATION_MS);
    });
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("requires its names", () => {
    // @ts-expect-error: the region and the close button are named
    render(<ToastStack items={[]} onDismiss={() => {}} testId="probe" />);
  });
});
