import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { expectNoAxeViolations } from "../../../../test/axe";
import WorkspaceColumns from "./WorkspaceColumns";

const childIds = (element: HTMLElement) => Array.from(element.children).map((child) => child.getAttribute("data-testid"));

describe("WorkspaceColumns", () => {
  it("puts the start before the main column and the end after it, each in its own column", async () => {
    render(
      <WorkspaceColumns start={<button type="button">A setting</button>} main={<div>The preview</div>} end={<button type="button">Save</button>} testId="probe" />,
    );
    const columns = screen.getByTestId("probe");
    expect(columns).toHaveAttribute("data-layout", "three");
    // In the document the start comes first: the order a keyboard and a screen reader go by.
    expect(childIds(columns)).toEqual(["probe-start", "probe-main", "probe-end"]);
    expect(within(screen.getByTestId("probe-start")).getByRole("button", { name: "A setting" })).toBeInTheDocument();
    expect(within(screen.getByTestId("probe-main")).getByText("The preview")).toBeInTheDocument();
    expect(within(screen.getByTestId("probe-end")).getByRole("button", { name: "Save" })).toBeInTheDocument();
    // Unnamed, a column is no landmark.
    expect(screen.queryByRole("region")).toBeNull();
    await expectNoAxeViolations(columns);
  });

  it("in two columns, puts the start above the end in one column beside the main one", () => {
    render(
      <WorkspaceColumns layout="two" start={<button type="button">A setting</button>} main={<div>The preview</div>} end={<button type="button">Save</button>} testId="probe" />,
    );
    const columns = screen.getByTestId("probe");
    expect(columns).toHaveAttribute("data-layout", "two");
    expect(childIds(columns)).toEqual(["probe-side", "probe-main"]);
    const side = screen.getByTestId("probe-side");
    expect(childIds(side)).toEqual(["probe-start", "probe-end"]);
    expect(within(side).getByRole("button", { name: "A setting" })).toBeInTheDocument();
    expect(within(side).getByRole("button", { name: "Save" })).toBeInTheDocument();
  });

  it("in two columns, may have no end", () => {
    render(<WorkspaceColumns layout="two" start={<p>Settings</p>} main={<div>The preview</div>} testId="probe" />);
    expect(childIds(screen.getByTestId("probe-side"))).toEqual(["probe-start"]);
  });

  it("names its columns as regions, the scrolling ones a tab stop the keyboard can scroll", async () => {
    const user = userEvent.setup();
    render(
      <WorkspaceColumns
        start={<p>Settings</p>}
        main={<div>The preview</div>}
        end={<p>Result</p>}
        labels={{ start: "Settings", main: "Preview", end: "Result" }}
        testId="probe"
      />,
    );
    const start = screen.getByRole("region", { name: "Settings" });
    expect(start).toBe(screen.getByTestId("probe-start"));
    expect(screen.getByRole("region", { name: "Preview" })).not.toHaveAttribute("tabindex");
    await user.tab();
    expect(start).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("region", { name: "Result" })).toHaveFocus();
    await expectNoAxeViolations(screen.getByTestId("probe"));
  });

  it("in two columns, the side column is the scrolling region", () => {
    render(
      <WorkspaceColumns layout="two" start={<p>Settings</p>} main={<div>The preview</div>} labels={{ side: "Settings and result" }} testId="probe" />,
    );
    expect(screen.getByRole("region", { name: "Settings and result" })).toHaveAttribute("tabindex", "0");
  });

  it("must have an end in three columns", () => {
    // @ts-expect-error — three columns need all three.
    render(<WorkspaceColumns start={<p>Settings</p>} main={<div>The preview</div>} testId="probe" />);
  });
});
