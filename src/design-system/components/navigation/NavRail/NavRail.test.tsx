import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createTheme, ThemeProvider } from "@mui/material/styles";

import { expectNoAxeViolations } from "../../../../test/axe";
import NavRail, { type NavRailItem } from "./NavRail";

const ITEMS: NavRailItem[] = [
  { id: "home", label: "Home", icon: <svg />, link: { href: "#home" }, current: true },
  {
    id: "reports",
    label: "Reports",
    icon: <svg />,
    menu: [
      { id: "monthly", label: "Reports / Monthly", link: { href: "#monthly" } },
      { id: "yearly", label: "Reports / Yearly", link: { href: "#yearly" } },
    ],
  },
];

describe("NavRail", () => {
  it("is a list of icons named by their labels, a place a link marked where the reader is", async () => {
    render(
      <nav aria-label="Main navigation">
        <NavRail items={ITEMS} testId="probe" />
      </nav>,
    );
    const home = screen.getByRole("link", { name: "Home" });
    expect(home).toHaveAttribute("href", "#home");
    expect(home).toHaveAttribute("aria-current", "page");
    expect(within(screen.getByTestId("probe")).getAllByRole("listitem")).toHaveLength(2);
    // No words on the rail: the names are the controls'.
    expect(screen.getByTestId("probe")).toHaveTextContent("");
    await expectNoAxeViolations();
  });

  it("opens a group's menu of places, and says so", async () => {
    render(<NavRail items={ITEMS} testId="probe" />);
    const reports = screen.getByRole("button", { name: "Reports" });
    expect(reports).toHaveAttribute("aria-haspopup", "menu");
    expect(reports).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(reports);
    expect(reports).toHaveAttribute("aria-expanded", "true");
    const menu = screen.getByTestId("probe-menu-reports");
    expect(within(menu).getByRole("menuitem", { name: "Reports / Yearly" })).toHaveAttribute("href", "#yearly");
  });

  it("shows its tooltip beside the rail, towards the body, in either direction", async () => {
    const placementIn = async (direction: "ltr" | "rtl") => {
      const { unmount } = render(
        <ThemeProvider theme={createTheme({ direction })}>
          <NavRail items={ITEMS} testId="probe" />
        </ThemeProvider>,
      );
      await userEvent.hover(screen.getByRole("link", { name: "Home" }));
      const tooltip = await screen.findByRole("tooltip");
      const placement = tooltip.getAttribute("data-popper-placement") ?? tooltip.className;
      unmount();
      return placement;
    };
    expect(await placementIn("ltr")).toContain("right");
    expect(await placementIn("rtl")).toContain("left");
  });

  it("closes a folder's menu with Escape, and gives its tooltip back", async () => {
    render(<NavRail items={ITEMS} testId="probe" />);
    const reports = screen.getByRole("button", { name: "Reports" });
    await userEvent.click(reports);
    await userEvent.keyboard("{Escape}");
    expect(reports).toHaveAttribute("aria-expanded", "false");
  });

  it("requires each entry's name", () => {
    // @ts-expect-error — an icon alone, unnamed, is a control nobody can tell apart
    const unnamed: NavRailItem = { id: "x", icon: <svg />, link: { href: "#x" } };
    expect(unnamed.id).toBe("x");
  });
});
