import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { expectNoAxeViolations } from "../../../../test/axe";
import SegmentedToggle, { type SegmentedToggleProps } from "./SegmentedToggle";

type Unit = "in" | "mm";

const OPTIONS = [
  { value: "in", label: "inches" },
  { value: "mm", label: "millimetres" },
] as const;

describe("SegmentedToggle", () => {
  it("is a named group, the one on pressed, and reports another pressed", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn<(value: Unit) => void>();
    render(<SegmentedToggle<Unit> options={OPTIONS} value="mm" onChange={onChange} ariaLabel="Units" testId="probe" />);
    expect(screen.getByRole("group", { name: "Units" })).toBe(screen.getByTestId("probe"));
    expect(screen.getByRole("button", { name: "millimetres" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "inches" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("probe-in")).toBe(screen.getByRole("button", { name: "inches" }));
    await user.click(screen.getByRole("button", { name: "inches" }));
    expect(onChange).toHaveBeenCalledWith("in");
    await expectNoAxeViolations();
  });

  it("keeps one on: pressing it again changes nothing", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SegmentedToggle options={OPTIONS} value="mm" onChange={onChange} ariaLabel="Units" testId="probe" />);
    await user.click(screen.getByRole("button", { name: "millimetres" }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("is worked from the keyboard: Tab to a button, Space presses it", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SegmentedToggle options={OPTIONS} value="mm" onChange={onChange} ariaLabel="Units" testId="probe" />);
    await user.tab();
    expect(screen.getByRole("button", { name: "inches" })).toHaveFocus();
    await user.keyboard(" ");
    expect(onChange).toHaveBeenCalledWith("in");
  });

  it("is described by its help caption, when given one", async () => {
    render(<SegmentedToggle options={OPTIONS} value="mm" onChange={() => {}} ariaLabel="Units" help="What the boxes are measured in." testId="probe" />);
    expect(screen.getByRole("group", { name: "Units" })).toHaveAccessibleDescription("What the boxes are measured in.");
    expect(screen.getByTestId("probe-help")).toHaveTextContent("What the boxes are measured in.");
    await expectNoAxeViolations();
  });

  it("has no caption, nor a description, without help", () => {
    render(<SegmentedToggle options={OPTIONS} value="mm" onChange={() => {}} ariaLabel="Units" testId="probe" />);
    expect(screen.queryByTestId("probe-help")).toBeNull();
    expect(screen.getByRole("group", { name: "Units" })).not.toHaveAttribute("aria-describedby");
  });

  it("stretches over its row with fullWidth, and turns off with disabled", () => {
    render(<SegmentedToggle options={OPTIONS} value="mm" onChange={() => {}} ariaLabel="Units" fullWidth disabled testId="probe" />);
    const group = screen.getByRole("group", { name: "Units" });
    expect(group).toHaveClass("MuiToggleButtonGroup-fullWidth");
    for (const button of within(group).getAllByRole("button")) expect(button).toBeDisabled();
  });

  it("requires the group's name, and holds the value to the options' type", () => {
    // @ts-expect-error — a group with no name is unnamed to a screen reader
    const unnamed: SegmentedToggleProps<Unit> = { options: OPTIONS, value: "mm", onChange: () => {}, testId: "probe" };
    // @ts-expect-error — "cm" is not one of the options' values
    const stray: SegmentedToggleProps<Unit> = { options: OPTIONS, value: "cm", onChange: () => {}, ariaLabel: "Units", testId: "probe" };
    expect([unnamed.value, stray.value]).toEqual(["mm", "cm"]);
  });
});
