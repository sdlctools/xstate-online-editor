import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { expectNoAxeViolations } from "../../../../test/axe";
import NoticeDialog, { type NoticeDialogProps } from "./NoticeDialog";
import { dismissNotice, forgetNoticeDismissals, useNoticeDismissal } from "./useNoticeDismissal";

const ITEMS = [
  { id: "local", icon: "💾", title: "Your data stays in this browser", text: "Nothing is sent anywhere." },
  { id: "export", icon: "📦", title: "Export it now and then", text: "So a cleared browser loses nothing." },
  { id: "changes", icon: "🚧", title: "Things may change or break" },
];

const mount = (props: Partial<NoticeDialogProps> = {}) => {
  const onDismiss = vi.fn();
  render(
    <NoticeDialog
      open
      onDismiss={onDismiss}
      title="This app is still in development"
      badge="Early beta"
      intro="Use it with caution."
      items={ITEMS}
      dismissLabel="Got it"
      testId="probe"
      {...props}
    />,
  );
  return { onDismiss };
};

afterEach(() => {
  forgetNoticeDismissals();
});

describe("NoticeDialog", () => {
  it("is a dialog named by its title, with its badge, its intro and its list", async () => {
    mount();
    const dialog = screen.getByRole("dialog", { name: "This app is still in development" });
    expect(screen.getByTestId("probe-badge")).toHaveTextContent("Early beta");
    expect(screen.getByTestId("probe-intro")).toHaveTextContent("Use it with caution.");
    const items = within(dialog).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(screen.getByTestId("probe-item-export")).toHaveTextContent("Export it now and then");
    for (const item of items) expect(item.querySelector('[aria-hidden="true"]')).toHaveTextContent(/^\p{Extended_Pictographic}/u);
    await expectNoAxeViolations(dialog);
  });

  it("shows an image before the title as decoration — the title alone names the dialog", () => {
    mount({ image: <img src="data:image/png;base64," alt="" width={48} height={48} /> });
    expect(screen.getByTestId("probe-image")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("dialog", { name: "This app is still in development" })).toBeInTheDocument();
  });

  it("leaves out the parts it is not given", () => {
    mount({ badge: undefined, intro: undefined, items: undefined, children: <p>Back at noon.</p> });
    expect(screen.queryByTestId("probe-badge")).toBeNull();
    expect(screen.queryByTestId("probe-intro")).toBeNull();
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.getByText("Back at noon.")).toBeInTheDocument();
  });

  it("renders nothing while closed", () => {
    mount({ open: false });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("is dismissed by its button and by Escape", async () => {
    const user = userEvent.setup();
    const { onDismiss } = mount();
    await user.click(screen.getByRole("button", { name: "Got it" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    await user.keyboard("{Escape}");
    expect(onDismiss).toHaveBeenCalledTimes(2);
  });

  it("reads in Hebrew", () => {
    mount({ title: "האפליקציה עדיין בפיתוח", badge: "בטא מוקדמת", items: [{ id: "a", title: "הנתונים נשמרים בדפדפן" }], dismissLabel: "הבנתי" });
    expect(screen.getByRole("dialog", { name: "האפליקציה עדיין בפיתוח" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "הבנתי" })).toBe(screen.getByTestId("probe-dismiss"));
  });

  it("requires its title and its button's words", () => {
    // @ts-expect-error — a dialog with no title is unnamed
    const untitled: NoticeDialogProps = { open: true, onDismiss: () => {}, dismissLabel: "Got it", testId: "probe" };
    // @ts-expect-error — a button with no words has no name
    const unlabelled: NoticeDialogProps = { open: true, onDismiss: () => {}, title: "Notice", testId: "probe" };
    expect([untitled.testId, unlabelled.testId]).toEqual(["probe", "probe"]);
  });
});

describe("useNoticeDismissal", () => {
  it("is undismissed at first, dismissed once dismissed, under its own key", () => {
    const { result } = renderHook(() => useNoticeDismissal("probe.notice", 30));
    const other = renderHook(() => useNoticeDismissal("another.notice", 30));
    expect(result.current.dismissed).toBe(false);
    act(() => result.current.dismiss());
    expect(result.current.dismissed).toBe(true);
    expect(other.result.current.dismissed).toBe(false);
    expect(localStorage.getItem("probe.notice")).toMatch(/^\d+$/);
  });

  it("closes the notice it opens, and follows a dismissal from elsewhere (another tab)", async () => {
    const user = userEvent.setup();
    function Host() {
      const { dismissed, dismiss } = useNoticeDismissal("probe.notice", 30);
      return <NoticeDialog open={!dismissed} onDismiss={dismiss} title="Notice" dismissLabel="Got it" testId="probe" />;
    }
    const { unmount } = render(<Host />);
    await user.click(screen.getByRole("button", { name: "Got it" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    unmount();

    localStorage.clear();
    render(<Host />);
    expect(screen.getByRole("dialog", { name: "Notice" })).toBeInTheDocument();
    act(() => {
      localStorage.setItem("probe.notice", String(Date.now()));
      window.dispatchEvent(new StorageEvent("storage", { key: "probe.notice" }));
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("opens again once its days have passed", () => {
    dismissNotice("probe.notice", Date.now() - 8 * 24 * 60 * 60 * 1000);
    expect(renderHook(() => useNoticeDismissal("probe.notice", 7)).result.current.dismissed).toBe(false);
    expect(renderHook(() => useNoticeDismissal("probe.notice", 30)).result.current.dismissed).toBe(true);
  });
});
