import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import EmptyState from "./EmptyState";

describe("EmptyState", () => {
  it("says the list is empty, with its action", () => {
    render(
      <EmptyState action={<button>New report</button>} icon={<svg data-testid="icon" />} testId="probe">
        No saved reports yet.
      </EmptyState>,
    );
    expect(screen.getByTestId("probe")).toHaveTextContent("No saved reports yet.");
    expect(screen.getByRole("button", { name: "New report" })).toBeInTheDocument();
    expect(screen.getByTestId("icon").parentElement).toHaveAttribute("aria-hidden", "true");
  });

  it("is only its words when given nothing else", () => {
    render(<EmptyState testId="probe">Nothing.</EmptyState>);
    expect(screen.getByTestId("probe").children).toHaveLength(1);
  });

  it("is a polite notice in the middle of the pane with tone=\"notice\" and fill", () => {
    render(
      <EmptyState tone="notice" fill action={<button>Add a setting</button>} testId="probe">
        No setting yet.
      </EmptyState>,
    );
    expect(screen.getByRole("status")).toHaveTextContent("No setting yet.");
    expect(screen.getByRole("button", { name: "Add a setting" })).toBeInTheDocument();
    expect(getComputedStyle(screen.getByTestId("probe")).height).toBe("100%");
  });
});
