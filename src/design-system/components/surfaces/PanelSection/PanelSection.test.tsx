import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { expectNoAxeViolations } from "../../../../test/axe";
import Panel from "../Panel/Panel";
import PanelSection from "./PanelSection";

describe("PanelSection", () => {
  it("heads its contents with an h2 in a panel with no title", async () => {
    render(
      <Panel testId="panel">
        <p>How the files you save are made.</p>
        <PanelSection title="Colour profile" testId="probe">
          <p>No profile yet.</p>
          <button>Upload a profile</button>
        </PanelSection>
      </Panel>,
    );
    const heading = screen.getByRole("heading", { level: 2, name: "Colour profile" });
    expect(heading).toBe(screen.getByTestId("probe-title"));
    expect(screen.getByTestId("probe")).toContainElement(screen.getByRole("button", { name: "Upload a profile" }));
    await expectNoAxeViolations();
  });

  it("is an h3 under a titled panel's h2, when asked", async () => {
    render(
      <Panel title="Facts" testId="panel">
        <PanelSection title="After the cut" level={3} testId="probe">
          <p>Angle 51.66°</p>
        </PanelSection>
      </Panel>,
    );
    expect(screen.getByRole("heading", { level: 2, name: "Facts" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "After the cut" })).toBeInTheDocument();
    await expectNoAxeViolations();
  });

  it("must be titled", () => {
    render(
      // @ts-expect-error — a part of a panel is headed by its title.
      <PanelSection testId="probe">
        <p>Body</p>
      </PanelSection>,
    );
    expect(screen.getByTestId("probe")).toHaveTextContent("Body");
  });
});
