import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { expectNoAxeViolations } from "../../../../test/axe";
import Checklist, { type ChecklistStep } from "./Checklist";

const STEPS: readonly ChecklistStep[] = [
  { id: "account", title: "Create the account", state: "done", stateLabel: "Done" },
  { id: "import", title: "Import the data", state: "running", stateLabel: "Running", detail: "Reading the rows." },
  { id: "invite", title: "Invite the team", state: "idle", stateLabel: "To do", action: { label: "Invite people", link: { href: "#invite" } } },
  { id: "skip", title: "Pick a theme", state: "cancelled", stateLabel: "Skipped" },
];

const summary = (finished: number, total: number) => `${finished} of ${total} done`;

describe("Checklist", () => {
  it("sums up, then lists the steps in order with their state, detail and action", async () => {
    render(<Checklist steps={STEPS} summary={summary} ariaLabel="Setup steps" testId="probe" />);
    expect(screen.getByRole("status")).toHaveTextContent("1 of 4 done");
    const list = screen.getByRole("list", { name: "Setup steps" });
    expect(list.tagName).toBe("OL");
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(4);
    expect(within(items[0]).getByRole("heading", { level: 3, name: "Create the account" })).toBeInTheDocument();
    expect(screen.getByTestId("probe-import-state")).toHaveAttribute("data-state", "running");
    expect(screen.getByTestId("probe-import-state")).toHaveTextContent("Running");
    expect(within(items[1]).getByText("Reading the rows.")).toBeInTheDocument();
    expect(within(items[2]).getByRole("link", { name: "Invite people" })).toHaveAttribute("href", "#invite");
    expect(within(items[0]).queryByRole("link")).toBeNull();
    await expectNoAxeViolations(screen.getByTestId("probe"));
  });

  it("counts what the host calls finished, and runs a button action", async () => {
    const onRetry = vi.fn();
    render(
      <Checklist
        steps={[...STEPS, { id: "mail", title: "Connect the mailbox", state: "failed", stateLabel: "Failed", action: { label: "Try again", onClick: onRetry } }]}
        summary={summary}
        isFinished={(step) => step.state === "done" || step.state === "cancelled"}
        ariaLabel="Setup steps"
        headingLevel={4}
        testId="probe"
      />,
    );
    expect(screen.getByRole("status")).toHaveTextContent("2 of 5 done");
    expect(screen.getByRole("heading", { level: 4, name: "Connect the mailbox" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("folds the steps once every one is finished, and opens them from the keyboard", async () => {
    const user = userEvent.setup();
    const done = STEPS.map((step) => ({ ...step, state: "done" as const, stateLabel: "Done", action: undefined }));
    render(
      <Checklist
        steps={done}
        summary={() => "All set"}
        foldWhenFinished={{ showLabel: "Show the steps", hideLabel: "Hide the steps" }}
        ariaLabel="Setup steps"
        testId="probe"
      />,
    );
    expect(screen.getByRole("status")).toHaveTextContent("All set");
    expect(screen.queryByRole("list")).toBeNull();
    const toggle = screen.getByRole("button", { name: "Show the steps" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    toggle.focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("list", { name: "Setup steps" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hide the steps" })).toHaveAttribute("aria-expanded", "true");
    await expectNoAxeViolations(screen.getByTestId("probe"));
  });

  it("never folds without foldWhenFinished, nor while a step is left", () => {
    const { rerender } = render(
      <Checklist steps={STEPS.slice(0, 1)} summary={summary} ariaLabel="Setup steps" testId="probe" />,
    );
    expect(screen.getByRole("list")).toBeInTheDocument();
    rerender(
      <Checklist steps={STEPS} summary={summary} foldWhenFinished={{ showLabel: "Show", hideLabel: "Hide" }} ariaLabel="Setup steps" testId="probe" />,
    );
    expect(screen.getByRole("list")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show" })).toBeNull();
  });

  it("requires the list's name and an action's words", () => {
    // @ts-expect-error — the list is always named.
    render(<Checklist steps={[]} summary={summary} testId="probe-unnamed" />);
    const step: ChecklistStep = {
      id: "a",
      title: "A",
      state: "idle",
      stateLabel: "To do",
      // @ts-expect-error — an action is named by its words.
      action: { onClick: () => {} },
    };
    expect(step.id).toBe("a");
  });
});
