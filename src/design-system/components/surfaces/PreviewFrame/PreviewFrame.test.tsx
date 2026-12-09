import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";

import { expectNoAxeViolations } from "../../../../test/axe";
import PreviewFrame from "./PreviewFrame";

describe("PreviewFrame", () => {
  it("frames the surface, and under it a bar: what is shown, its tools, its actions at the end", async () => {
    render(
      <PreviewFrame
        ground="sunken"
        inset
        centered
        status={<span data-testid="probe-size">230 × 130 mm</span>}
        tools={<button>Reset the layout</button>}
        actions={<button>Save SVG</button>}
        testId="probe"
      >
        <img alt="The page" src="data:," />
      </PreviewFrame>,
    );
    const frame = screen.getByTestId("probe");
    expect(frame).toHaveClass("MuiPaper-outlined");
    expect(within(screen.getByTestId("probe-body")).getByRole("img", { name: "The page" })).toBeInTheDocument();
    const bar = screen.getByTestId("probe-bar");
    expect(within(bar).getByTestId("probe-size")).toHaveTextContent("230 × 130 mm");
    const buttons = within(bar).getAllByRole("button").map((button) => button.textContent);
    expect(buttons).toEqual(["Reset the layout", "Save SVG"]);
    expect(frame.lastElementChild).toBe(bar);
    await expectNoAxeViolations();
  });

  it("has no bar when it has nothing to put in one", () => {
    render(
      <PreviewFrame testId="probe">
        <p>Loading</p>
      </PreviewFrame>,
    );
    expect(screen.queryByTestId("probe-bar")).toBeNull();
    expect(screen.getByTestId("probe-body")).toHaveTextContent("Loading");
  });

  it("lays its surface in the middle when centered, and lets it fill the frame when not", () => {
    const { rerender } = render(
      <PreviewFrame centered testId="probe">
        <p>Surface</p>
      </PreviewFrame>,
    );
    expect(getComputedStyle(screen.getByTestId("probe-body")).display).toBe("grid");
    rerender(
      <PreviewFrame testId="probe">
        <p>Surface</p>
      </PreviewFrame>,
    );
    expect(getComputedStyle(screen.getByTestId("probe-body")).display).toBe("flex");
  });

  it("a bar of controls is a size container, its parts stretched to one height", () => {
    render(
      <PreviewFrame bar="controls" tools={<div>Zoom</div>} testId="probe">
        <p>Surface</p>
      </PreviewFrame>,
    );
    const bar = getComputedStyle(screen.getByTestId("probe-bar"));
    expect(bar.alignItems).toBe("stretch");
    expect(bar.containerType).toBe("inline-size");
  });
});
