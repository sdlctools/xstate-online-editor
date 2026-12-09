import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import ToggleIconAction from "./ToggleIconAction";

describe("ToggleIconAction", () => {
  it("is quiet and unpressed while there is nothing to do", () => {
    render(
      <ToggleIconAction label="Save" active={false} onClick={() => {}} testId="probe">
        <svg />
      </ToggleIconAction>,
    );
    expect(screen.getByTestId("probe")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("probe").className).not.toMatch(/colorPrimary/);
  });

  it("lights up and is pressed while active, and acts on a click", () => {
    const onClick = vi.fn();
    render(
      <ToggleIconAction label="Save" active onClick={onClick} testId="probe">
        <svg />
      </ToggleIconAction>,
    );
    expect(screen.getByTestId("probe")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("probe").className).toMatch(/colorPrimary/);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("lights up while active, and says pressed as it is told — or nothing, for a dialog", () => {
    const { rerender } = render(
      <ToggleIconAction label="Save" onClick={() => {}} active pressed={false} testId="probe">
        <svg />
      </ToggleIconAction>,
    );
    expect(screen.getByTestId("probe")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("probe").className).toMatch(/colorPrimary/);
    rerender(
      <ToggleIconAction label="Save" onClick={() => {}} active pressed={null} testId="probe">
        <svg />
      </ToggleIconAction>,
    );
    expect(screen.getByTestId("probe")).not.toHaveAttribute("aria-pressed");
    expect(screen.getByTestId("probe").className).toMatch(/colorPrimary/);
  });

  it("shows its words beside the icon, pressed while active, the icon swapped", () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <ToggleIconAction label="Favorites" showLabel active={false} onClick={onClick} activeIcon={<span data-testid="on">★</span>} testId="probe">
        <span data-testid="off">☆</span>
      </ToggleIconAction>,
    );
    const button = screen.getByRole("button", { name: /Favorites/ });
    expect(button).toHaveTextContent("Favorites");
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("off")).toBeInTheDocument();
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    rerender(
      <ToggleIconAction label="Favorites" showLabel active onClick={onClick} activeIcon={<span data-testid="on">★</span>} testId="probe">
        <span data-testid="off">☆</span>
      </ToggleIconAction>,
    );
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("on")).toBeInTheDocument();
    expect(screen.queryByTestId("off")).toBeNull();
  });
});
