import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Link as RouterLink } from "react-router";
import { createTheme, ThemeProvider } from "@mui/material/styles";

import IconAction from "./IconAction";

describe("IconAction", () => {
  it("is a button named by its tooltip's words", () => {
    const onClick = vi.fn();
    render(
      <IconAction label="Download" onClick={onClick} testId="probe">
        <svg />
      </IconAction>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Download" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("probe")).not.toHaveAttribute("aria-pressed");
  });

  it("sits in a span, so a disabled one still has something to hover", () => {
    render(
      <IconAction label="Download" disabled testId="probe">
        <svg />
      </IconAction>,
    );
    expect(screen.getByTestId("probe")).toBeDisabled();
    expect(screen.getByTestId("probe").parentElement?.tagName).toBe("SPAN");
  });

  it("is a toggle when pressed is given: aria-pressed, and primary while pressed", () => {
    const { rerender } = render(
      <IconAction label="Show moves" pressed={false} testId="probe">
        <svg />
      </IconAction>,
    );
    expect(screen.getByTestId("probe")).toHaveAttribute("aria-pressed", "false");
    rerender(
      <IconAction label="Show moves" pressed testId="probe">
        <svg />
      </IconAction>,
    );
    expect(screen.getByTestId("probe")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("probe").className).toMatch(/colorPrimary/);
  });

  it("is a real link when given one", () => {
    render(
      <MemoryRouter>
        <IconAction label="Report" link={{ component: RouterLink, to: "/jobs/x" }} testId="probe">
          <svg />
        </IconAction>
      </MemoryRouter>,
    );
    expect(screen.getByRole("link", { name: "Report" })).toHaveAttribute("href", "/jobs/x");
  });

  it("says it opens a menu, and whether it is open", () => {
    const { rerender } = render(
      <IconAction label="Orders" popupOpen={false} testId="probe">
        <svg />
      </IconAction>,
    );
    expect(screen.getByTestId("probe")).toHaveAttribute("aria-haspopup", "menu");
    expect(screen.getByTestId("probe")).toHaveAttribute("aria-expanded", "false");
    rerender(
      <IconAction label="Orders" popupOpen testId="probe">
        <svg />
      </IconAction>,
    );
    expect(screen.getByTestId("probe")).toHaveAttribute("aria-expanded", "true");
  });
  it("says what it opens: a menu by default, a dialog when asked", () => {
    const { rerender } = render(
      <IconAction label="More" popupOpen={false} testId="probe">
        <svg />
      </IconAction>,
    );
    expect(screen.getByTestId("probe")).toHaveAttribute("aria-haspopup", "menu");
    rerender(
      <IconAction label="Sync settings" popupOpen popupKind="dialog" testId="probe">
        <svg />
      </IconAction>,
    );
    expect(screen.getByTestId("probe")).toHaveAttribute("aria-haspopup", "dialog");
    expect(screen.getByTestId("probe")).toHaveAttribute("aria-expanded", "true");
  });
  it("says whether the region it discloses is open, opening no popup", () => {
    const { rerender } = render(
      <IconAction label="Show filters" expanded={false} testId="probe">
        <svg />
      </IconAction>,
    );
    expect(screen.getByTestId("probe")).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByTestId("probe")).not.toHaveAttribute("aria-haspopup");
    rerender(
      <IconAction label="Hide filters" expanded testId="probe">
        <svg />
      </IconAction>,
    );
    expect(screen.getByTestId("probe")).toHaveAttribute("aria-expanded", "true");
  });

  it("shows its tooltip at the side asked, by the text's direction", async () => {
    const placementOf = async (direction: "ltr" | "rtl", tooltipPlacement: "start" | "end" | "top") => {
      const { unmount } = render(
        <ThemeProvider theme={createTheme({ direction })}>
          <IconAction label="Expand the navigation" tooltipPlacement={tooltipPlacement} testId="probe">
            <svg />
          </IconAction>
        </ThemeProvider>,
      );
      fireEvent.mouseOver(screen.getByTestId("probe"));
      const tooltip = await screen.findByRole("tooltip");
      const placement = tooltip.getAttribute("data-popper-placement") ?? tooltip.className;
      unmount();
      return placement;
    };
    expect(await placementOf("ltr", "end")).toContain("right");
    expect(await placementOf("rtl", "end")).toContain("left");
    expect(await placementOf("ltr", "start")).toContain("left");
    expect(await placementOf("ltr", "top")).toContain("top");
  });

  it("is named once, on the button: the span around it carries no name", () => {
    render(
      <IconAction label="Download" testId="probe">
        <svg />
      </IconAction>,
    );
    expect(screen.getByTestId("probe")).toHaveAttribute("aria-label", "Download");
    expect(screen.getByTestId("probe").parentElement).not.toHaveAttribute("aria-label");
  });
  it("shows its tooltip on a Tab to it, not when a closing menu or dialog gives the focus back", async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Before</button>
        <div role="menu">
          <button type="button" role="menuitem">
            New folder
          </button>
        </div>
        <IconAction label="Project actions" popupOpen={false} testId="probe">
          <svg />
        </IconAction>
      </>,
    );
    // Focus handed back from inside the menu: no tooltip.
    await user.click(screen.getByRole("menuitem", { name: "New folder" }));
    await user.tab();
    expect(screen.getByTestId("probe")).toHaveFocus();
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
    expect(screen.queryByRole("tooltip")).toBeNull();
    // From nowhere (the dialog's field removed with it): none either.
    act(() => screen.getByTestId("probe").blur());
    await user.keyboard("{Shift}");
    act(() => screen.getByTestId("probe").focus());
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
    expect(screen.queryByRole("tooltip")).toBeNull();
    // Hovering it still shows it.
    fireEvent.mouseOver(screen.getByTestId("probe"));
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Project actions");
  });

  it("shows its tooltip when a Tab brings the focus from a neighbour", async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Before</button>
        <IconAction label="Project actions" testId="probe">
          <svg />
        </IconAction>
      </>,
    );
    await user.click(screen.getByRole("button", { name: "Before" }));
    await user.tab();
    expect(screen.getByTestId("probe")).toHaveFocus();
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Project actions");
  });
});
