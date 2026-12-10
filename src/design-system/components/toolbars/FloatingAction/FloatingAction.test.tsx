import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AddRoundedIcon from "@mui/icons-material/AddRounded";

import { expectNoAxeViolations } from "../../../../test/axe";
import FloatingAction, { FLOATING_ACTION_GAP_PX, SHELL_FOOTER_HEIGHT_VAR, type FloatingActionProps } from "./FloatingAction";

describe("FloatingAction", () => {
  it("is a primary button named by its words, fixed over the page above the shell's footer", async () => {
    const onClick = vi.fn();
    render(<FloatingAction label="New project" icon={<AddRoundedIcon />} onClick={onClick} testId="probe" />);
    const button = screen.getByRole("button", { name: "New project" });
    const style = getComputedStyle(button);
    expect(style.position).toBe("fixed");
    // Above the footer's height when the shell publishes one, above the foot (0) when it does not.
    expect(style.insetBlockEnd).toBe(`${FLOATING_ACTION_GAP_PX}px`);
    document.documentElement.style.setProperty(SHELL_FOOTER_HEIGHT_VAR, "40px");
    expect(getComputedStyle(button).insetBlockEnd).toBe(`${40 + FLOATING_ACTION_GAP_PX}px`);
    document.documentElement.style.removeProperty(SHELL_FOOTER_HEIGHT_VAR);
    expect(button).toHaveClass("MuiFab-primary");
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    await expectNoAxeViolations();
  });

  it("takes its own distance from the window's foot, and the secondary colour", () => {
    render(<FloatingAction label="New project" icon={<AddRoundedIcon />} offset={16} color="secondary" testId="probe" />);
    const button = screen.getByRole("button", { name: "New project" });
    expect(getComputedStyle(button).insetBlockEnd).toBe("16px");
    expect(button).toHaveClass("MuiFab-secondary");
  });

  it("is a link when it goes somewhere, and can sit in the flow", () => {
    render(<FloatingAction label="New project" icon={<AddRoundedIcon />} link={{ href: "/projects/new" }} placement="inline" testId="probe" />);
    const link = screen.getByRole("link", { name: "New project" });
    expect(link).toHaveAttribute("href", "/projects/new");
    expect(getComputedStyle(link).position).not.toBe("fixed");
  });

  it("requires its words", () => {
    // @ts-expect-error — an extended button with no words is an icon nobody can name
    const unnamed: FloatingActionProps = { icon: <AddRoundedIcon />, testId: "x" };
    expect(unnamed.testId).toBe("x");
  });
});
