import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createTheme, ThemeProvider } from "@mui/material/styles";

import { expectNoAxeViolations } from "../../../../test/axe";
import SplitPanes, { type SplitPanesProps } from "./SplitPanes";

const renderPanes = (props: Partial<SplitPanesProps> = {}, direction: "ltr" | "rtl" = "ltr") =>
  render(
    <ThemeProvider theme={createTheme({ direction })}>
      <div dir={direction}>
        <SplitPanes
          start={<p>Start pane</p>}
          middle={<p>Middle pane</p>}
          end={<p>End pane</p>}
          startSeparatorLabel="Resize start pane"
          endSeparatorLabel="Resize end pane"
          testId="probe"
          {...props}
        />
      </div>
    </ThemeProvider>,
  );

/** jsdom lays nothing out: every element reports this width, the container included. */
const containerOf = (width: number) => vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(width);

describe("SplitPanes", () => {
  it("renders three panes split by named vertical separators", async () => {
    renderPanes();
    expect(screen.getByText("Start pane")).toBeInTheDocument();
    expect(screen.getByText("Middle pane")).toBeInTheDocument();
    expect(screen.getByText("End pane")).toBeInTheDocument();
    const startSep = screen.getByRole("separator", { name: "Resize start pane" });
    expect(startSep).toHaveAttribute("aria-orientation", "vertical");
    expect(startSep).toHaveAttribute("aria-valuenow", "280");
    expect(startSep).toHaveAttribute("aria-valuemin", "160");
    // Nothing measured and no maxWidth: no bound to report.
    expect(startSep).not.toHaveAttribute("aria-valuemax");
    expect(screen.getByRole("separator", { name: "Resize end pane" })).toHaveAttribute("aria-valuenow", "380");
    await expectNoAxeViolations(screen.getByTestId("probe"));
  });

  it("renders two panes without an end", () => {
    renderPanes({ end: undefined });
    expect(screen.queryByRole("separator", { name: "Resize end pane" })).toBeNull();
    expect(screen.queryByText("End pane")).toBeNull();
  });

  it("renders middle | end without a start pane", () => {
    renderPanes({ start: undefined, startSeparatorLabel: undefined });
    expect(screen.queryByTestId("probe-start")).toBeNull();
    expect(screen.queryByRole("separator", { name: "Resize start pane" })).toBeNull();
    expect(screen.getByText("Middle pane")).toBeInTheDocument();
    expect(screen.getByRole("separator", { name: "Resize end pane" })).toHaveAttribute("aria-valuenow", "380");
  });

  it("holds the end pane at a fixed width with no separator, and gives its own width back once unset", () => {
    const { rerender } = renderPanes({ start: undefined, startSeparatorLabel: undefined, endFixedWidth: 56 });
    expect(screen.queryByRole("separator", { name: "Resize end pane" })).toBeNull();
    expect(screen.getByTestId("probe-end")).toHaveStyle({ width: "56px" });
    rerender(
      <ThemeProvider theme={createTheme({ direction: "ltr" })}>
        <div dir="ltr">
          <SplitPanes middle={<p>Middle pane</p>} end={<p>End pane</p>} endSeparatorLabel="Resize end pane" testId="probe" />
        </div>
      </ThemeProvider>,
    );
    expect(screen.getByRole("separator", { name: "Resize end pane" })).toHaveAttribute("aria-valuenow", "380");
  });

  it("moves the start separator by keyboard in LTR (16 px, 64 px with Shift)", async () => {
    const user = userEvent.setup();
    renderPanes();
    const sep = screen.getByRole("separator", { name: "Resize start pane" });
    sep.focus();
    await user.keyboard("{ArrowRight}");
    expect(sep).toHaveAttribute("aria-valuenow", "296");
    await user.keyboard("{Shift>}{ArrowRight}{/Shift}");
    expect(sep).toHaveAttribute("aria-valuenow", "360");
    await user.keyboard("{ArrowLeft}");
    expect(sep).toHaveAttribute("aria-valuenow", "344");
  });

  it("moves the end separator by keyboard in LTR (right narrows the end pane)", async () => {
    const user = userEvent.setup();
    renderPanes();
    const sep = screen.getByRole("separator", { name: "Resize end pane" });
    sep.focus();
    await user.keyboard("{ArrowRight}");
    expect(sep).toHaveAttribute("aria-valuenow", "364");
    await user.keyboard("{ArrowLeft}");
    expect(sep).toHaveAttribute("aria-valuenow", "380");
  });

  it("follows the visual side in RTL: ArrowLeft widens the start pane", async () => {
    const user = userEvent.setup();
    renderPanes({}, "rtl");
    const startSep = screen.getByRole("separator", { name: "Resize start pane" });
    startSep.focus();
    await user.keyboard("{ArrowLeft}");
    expect(startSep).toHaveAttribute("aria-valuenow", "296");
    await user.keyboard("{ArrowRight}");
    expect(startSep).toHaveAttribute("aria-valuenow", "280");

    const endSep = screen.getByRole("separator", { name: "Resize end pane" });
    endSep.focus();
    await user.keyboard("{ArrowRight}");
    expect(endSep).toHaveAttribute("aria-valuenow", "396");
  });

  it("holds the minimum width", async () => {
    const user = userEvent.setup();
    renderPanes({ startWidth: 176 });
    const sep = screen.getByRole("separator", { name: "Resize start pane" });
    sep.focus();
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(sep).toHaveAttribute("aria-valuenow", "160");
  });

  it("is bounded by the container: aria-valuemax, and no key or drag passes it", async () => {
    containerOf(1000);
    const user = userEvent.setup();
    renderPanes();
    // 1000 less two 8 px separators, a 160 px middle and the 380 px end pane.
    const sep = screen.getByRole("separator", { name: "Resize start pane" });
    expect(sep).toHaveAttribute("aria-valuemax", "444");
    expect(screen.getByRole("separator", { name: "Resize end pane" })).toHaveAttribute("aria-valuemax", "544");
    sep.focus();
    await user.keyboard("{Shift>}{ArrowRight}{ArrowRight}{ArrowRight}{/Shift}");
    expect(sep).toHaveAttribute("aria-valuenow", "444");
    fireEvent.pointerDown(sep, { clientX: 300, pointerId: 1 });
    fireEvent.pointerMove(sep, { clientX: 900, pointerId: 1 });
    expect(sep).toHaveAttribute("aria-valuenow", "444");
  });

  it("shows a stored width too wide for the container at the most it can take", () => {
    containerOf(600);
    localStorage.setItem("probe-wide", JSON.stringify({ start: 900, end: 380 }));
    renderPanes({ end: undefined, storageKey: "probe-wide" });
    // 600 less one separator and the middle's minimum.
    expect(screen.getByRole("separator", { name: "Resize start pane" })).toHaveAttribute("aria-valuenow", "432");
  });

  it("caps a side pane at maxWidth", async () => {
    const user = userEvent.setup();
    renderPanes({ maxWidth: 300 });
    const sep = screen.getByRole("separator", { name: "Resize start pane" });
    expect(sep).toHaveAttribute("aria-valuemax", "300");
    sep.focus();
    await user.keyboard("{Shift>}{ArrowRight}{/Shift}");
    expect(sep).toHaveAttribute("aria-valuenow", "300");
  });

  it("goes to the narrowest with Home and the widest with End", async () => {
    containerOf(1000);
    const user = userEvent.setup();
    renderPanes();
    const sep = screen.getByRole("separator", { name: "Resize start pane" });
    sep.focus();
    await user.keyboard("{Home}");
    expect(sep).toHaveAttribute("aria-valuenow", "160");
    await user.keyboard("{End}");
    expect(sep).toHaveAttribute("aria-valuenow", "444");
  });

  it("moves a separator by pointer drag, and stops at pointerup", () => {
    renderPanes();
    const sep = screen.getByRole("separator", { name: "Resize start pane" });
    fireEvent.pointerDown(sep, { clientX: 300, pointerId: 1 });
    fireEvent.pointerMove(sep, { clientX: 340, pointerId: 1 });
    expect(sep).toHaveAttribute("aria-valuenow", "320");
    fireEvent.pointerUp(sep, { pointerId: 1 });
    fireEvent.pointerMove(sep, { clientX: 500, pointerId: 1 });
    expect(sep).toHaveAttribute("aria-valuenow", "320");
  });

  it("stops the drag when the browser cancels the pointer", () => {
    renderPanes();
    const sep = screen.getByRole("separator", { name: "Resize start pane" });
    fireEvent.pointerDown(sep, { clientX: 300, pointerId: 1 });
    fireEvent.pointerMove(sep, { clientX: 320, pointerId: 1 });
    fireEvent.pointerCancel(sep, { pointerId: 1 });
    fireEvent.pointerMove(sep, { clientX: 500, pointerId: 1 });
    expect(sep).toHaveAttribute("aria-valuenow", "300");
  });

  it("stores widths under storageKey and reads them back", async () => {
    const user = userEvent.setup();
    const first = renderPanes({ storageKey: "probe-panes" });
    const sep = screen.getByRole("separator", { name: "Resize start pane" });
    sep.focus();
    await user.keyboard("{ArrowRight}");
    expect(JSON.parse(localStorage.getItem("probe-panes") ?? "{}")).toEqual({ start: 296, end: 380 });
    first.unmount();

    renderPanes({ storageKey: "probe-panes" });
    expect(screen.getByRole("separator", { name: "Resize start pane" })).toHaveAttribute("aria-valuenow", "296");
  });

  it("requires the separators' names", () => {
    // @ts-expect-error — a separator is never nameless.
    render(<SplitPanes start={null} middle={null} endSeparatorLabel="End" testId="probe-unnamed" />);
    expect(screen.getByTestId("probe-unnamed")).toBeInTheDocument();
  });
});
