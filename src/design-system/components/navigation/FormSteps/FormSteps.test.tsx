import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";

import { expectNoAxeViolations } from "../../../../test/axe";
import FormSteps, { type FormStepsProps } from "./FormSteps";

const STEPS = [
  { id: "details", label: "Details" },
  { id: "members", label: "Members" },
  { id: "review", label: "Review", note: "Optional" },
];

describe("FormSteps", () => {
  it("is a named list of the steps, the one on marked, those before it done", async () => {
    render(<FormSteps steps={STEPS} active={1} ariaLabel="Steps" doneLabel="done" testId="probe" />);
    const list = screen.getByRole("list", { name: "Steps" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent("Details (done)");
    expect(items[1]).toHaveAttribute("aria-current", "step");
    expect(items[1]).not.toHaveTextContent("(done)");
    expect(items[2]).not.toHaveAttribute("aria-current");
    expect(items[2]).toHaveTextContent("Optional");
    await expectNoAxeViolations();
  });

  it("marks a step that went wrong", () => {
    render(<FormSteps steps={[STEPS[0], { ...STEPS[1], error: true }]} active={1} ariaLabel="Steps" doneLabel="done" testId="probe" />);
    expect(screen.getByTestId("probe-step-members").querySelector(".Mui-error")).not.toBeNull();
  });

  it("requires the list's name and the word for a step done", () => {
    // @ts-expect-error — a list of steps with no name is one nobody can tell apart
    const unnamed: FormStepsProps = { steps: STEPS, active: 0, doneLabel: "done", testId: "x" };
    // @ts-expect-error — without the word, a step done sounds like one to come
    const unsaid: FormStepsProps = { steps: STEPS, active: 0, ariaLabel: "Steps", testId: "x" };
    expect([unnamed.testId, unsaid.testId]).toEqual(["x", "x"]);
  });
});
