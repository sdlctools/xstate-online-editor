import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { expectNoAxeViolations } from "../../../../test/axe";
import Panel from "./Panel";

describe("Panel", () => {
  it("is an outlined paper whose title is a heading over its contents", async () => {
    render(
      <Panel title="Size" testId="probe">
        <button>Use another image</button>
      </Panel>,
    );
    const panel = screen.getByTestId("probe");
    expect(panel).toHaveClass("MuiPaper-outlined");
    expect(screen.getByRole("heading", { level: 2, name: "Size" })).toBe(screen.getByTestId("probe-title"));
    expect(panel.firstElementChild).toBe(screen.getByTestId("probe-title"));
    expect(screen.getByRole("button", { name: "Use another image" })).toBeInTheDocument();
    expect(panel).not.toHaveAttribute("role");
    await expectNoAxeViolations();
  });

  it("takes another heading level", () => {
    render(
      <Panel title="Details" headingLevel={3} testId="probe">
        <p>Body</p>
      </Panel>,
    );
    expect(screen.getByRole("heading", { level: 3, name: "Details" })).toBe(screen.getByTestId("probe-title"));
  });

  it("is its contents alone with no title", () => {
    render(
      <Panel testId="probe">
        <p>Facts</p>
      </Panel>,
    );
    expect(screen.queryByTestId("probe-title")).toBeNull();
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.getByTestId("probe").firstElementChild).toHaveTextContent("Facts");
  });

  it("compact: its title is a box's label, not a heading", () => {
    render(
      <Panel density="compact" title="Zoom" headingLevel={3} testId="probe">
        <input aria-label="Zoom" />
      </Panel>,
    );
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.getByTestId("probe-title")).toHaveTextContent("Zoom");
  });

  it("comfortable: its title is still the h2", () => {
    render(
      <Panel density="comfortable" title="Saving" testId="probe">
        <p>Body</p>
      </Panel>,
    );
    expect(screen.getByRole("heading", { level: 2, name: "Saving" })).toBeInTheDocument();
  });

  it("named, it is a group the name says, and its short title is not read", async () => {
    render(
      <Panel density="compact" title="Position (px)" ariaLabel="The selection's top-left corner" testId="probe">
        <input aria-label="x" />
      </Panel>,
    );
    expect(screen.getByRole("group", { name: "The selection's top-left corner" })).toBe(screen.getByTestId("probe"));
    expect(screen.getByTestId("probe-title")).toHaveAttribute("aria-hidden", "true");
    await expectNoAxeViolations();
  });
});
