import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { expectNoAxeViolations } from "../../../../test/axe";
import SplitMenuButton from "./SplitMenuButton";

const OPTIONS = [
  { id: "login", label: "Log in" },
  { id: "register", label: "Register" },
];

const renderButton = (props: Partial<Parameters<typeof SplitMenuButton>[0]> = {}) => {
  const onClick = vi.fn();
  const onSelect = vi.fn();
  render(
    <SplitMenuButton label="Log in" onClick={onClick} menuLabel="Sign-in options" options={OPTIONS} onSelect={onSelect} testId="probe" {...props} />,
  );
  return { onClick, onSelect };
};

describe("SplitMenuButton", () => {
  it("presses the main button", async () => {
    const { onClick, onSelect } = renderButton();
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("opens the arrow's menu, named, and reports the entry picked", async () => {
    const { onSelect, onClick } = renderButton();
    const arrow = screen.getByRole("button", { name: "Sign-in options" });
    expect(arrow).toHaveAttribute("aria-haspopup", "menu");
    expect(arrow).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(arrow);
    expect(arrow).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("menu")).toHaveAttribute("id", arrow.getAttribute("aria-controls"));
    await userEvent.click(screen.getByRole("menuitem", { name: "Register" }));
    expect(onSelect).toHaveBeenCalledWith("register");
    expect(onClick).not.toHaveBeenCalled();
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("is a choice when the host marks the entry in force", async () => {
    renderButton({ options: OPTIONS.map((option) => ({ ...option, selected: option.id === "register" })) });
    await userEvent.click(screen.getByRole("button", { name: "Sign-in options" }));
    expect(screen.getByRole("menuitemradio", { name: "Register" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("menuitemradio", { name: "Log in" })).toHaveAttribute("aria-checked", "false");
    await expectNoAxeViolations();
  });

  it("closes the menu with Escape, leaving nothing picked", async () => {
    const { onSelect } = renderButton();
    await userEvent.click(screen.getByRole("button", { name: "Sign-in options" }));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("keeps a disabled entry off, and a disabled group whole", async () => {
    renderButton({ options: [...OPTIONS, { id: "sso", label: "Single sign-on", disabled: true }] });
    await userEvent.click(screen.getByRole("button", { name: "Sign-in options" }));
    expect(screen.getByRole("menuitem", { name: "Single sign-on" })).toHaveAttribute("aria-disabled", "true");
  });

  it("disables both buttons", () => {
    renderButton({ disabled: true });
    expect(screen.getByTestId("probe-main")).toBeDisabled();
    expect(screen.getByTestId("probe-arrow")).toBeDisabled();
  });

  it("opens the menu from the main button too when it has no action of its own — a unit picker", async () => {
    const onSelect = vi.fn();
    render(
      <SplitMenuButton
        label="mm"
        menuLabel="Units"
        options={[
          { id: "in", label: "inches", selected: false },
          { id: "mm", label: "millimetres", selected: true },
        ]}
        onSelect={onSelect}
        testId="probe"
      />,
    );
    const main = screen.getByRole("button", { name: "Units mm" });
    expect(main).toHaveAttribute("aria-haspopup", "menu");
    // The arrow is drawn only: one control, one tab stop.
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByTestId("probe-arrow")).toHaveAttribute("tabindex", "-1");
    await userEvent.click(main);
    expect(main).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(screen.getByRole("menuitemradio", { name: "inches" }));
    expect(onSelect).toHaveBeenCalledWith("in");
    await userEvent.click(screen.getByTestId("probe-arrow"));
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });

  it("requires the arrow's name", () => {
    // @ts-expect-error — an arrow with no name is a button nobody can tell apart
    const props: Parameters<typeof SplitMenuButton>[0] = { label: "Log in", options: OPTIONS, onSelect: () => {}, testId: "x" };
    expect(props.testId).toBe("x");
  });
});
