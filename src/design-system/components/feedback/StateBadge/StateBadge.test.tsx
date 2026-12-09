import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { expectNoAxeViolations } from "../../../../test/axe";
import StateBadge from "./StateBadge";
import { STATE_ICON, STATE_PALETTE } from "./states";

describe("StateBadge", () => {
  it("names one palette key and one icon per state, every key one the contrast test measures at 3:1", () => {
    expect(STATE_PALETTE).toEqual({
      done: "success.main",
      running: "info.main",
      failed: "error.main",
      waiting: "warning.main",
      cancelled: "controlBorder",
      idle: "text.secondary",
    });
    expect(Object.values(STATE_PALETTE)).not.toContain("text.disabled");
    expect(Object.keys(STATE_ICON).sort()).toEqual(["cancelled", "done", "failed", "idle", "running", "waiting"]);
    expect(new Set(Object.values(STATE_ICON)).size).toBe(6);
  });

  it("shows icon and word in a chip by default, with its state on the root", async () => {
    render(<StateBadge state="running" label="Running" testId="probe" />);
    const badge = screen.getByTestId("probe");
    expect(badge).toHaveAttribute("data-state", "running");
    expect(badge).toHaveTextContent("Running");
    expect(badge).toHaveClass("MuiChip-sizeSmall");
    await expectNoAxeViolations(badge);
  });

  it("shows icon and word with no outline as text", async () => {
    render(<StateBadge state="done" label="הושלם" variant="text" testId="probe" />);
    const badge = screen.getByTestId("probe");
    expect(badge).toHaveAttribute("data-state", "done");
    expect(badge).toHaveTextContent("הושלם");
    expect(badge.className).not.toContain("MuiChip");
    await expectNoAxeViolations(badge);
  });

  it("is an image named by its label as icon, with no hover needed", async () => {
    render(<StateBadge state="failed" label="Failed" variant="icon" testId="probe" />);
    const badge = screen.getByRole("img", { name: "Failed" });
    expect(badge).toBe(screen.getByTestId("probe"));
    expect(badge).toHaveAttribute("data-state", "failed");
    await expectNoAxeViolations(badge.parentElement!);
  });

  it("takes the medium size", () => {
    render(<StateBadge state="idle" label="Idle" size="medium" testId="probe" />);
    expect(screen.getByTestId("probe")).toHaveClass("MuiChip-sizeMedium");
  });

  it("requires its word", () => {
    // @ts-expect-error: a state is named by its word
    render(<StateBadge state="idle" variant="icon" testId="probe" />);
    expect(screen.getByTestId("probe")).toBeInTheDocument();
  });
});
