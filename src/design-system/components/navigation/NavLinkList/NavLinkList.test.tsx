import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AssessmentRoundedIcon from "@mui/icons-material/AssessmentRounded";

import { expectNoAxeViolations } from "../../../../test/axe";
import NavLinkList, { type NavLinkListProps } from "./NavLinkList";

describe("NavLinkList", () => {
  it("is a list named by its heading, each row a link named by its title and caption", async () => {
    render(
      <NavLinkList
        heading="Reports"
        items={[
          { id: "monthly", icon: <AssessmentRoundedIcon />, title: "Monthly", caption: "totals by month", link: { href: "#monthly" }, current: true },
          { id: "yearly", icon: <AssessmentRoundedIcon />, title: "Yearly", caption: "totals by year", link: { href: "#yearly" } },
        ]}
        testId="probe"
      />,
    );
    const list = screen.getByRole("list", { name: "Reports" });
    expect(screen.getByRole("heading", { level: 2, name: "Reports" })).toBeInTheDocument();
    const monthly = within(list).getByRole("link", { name: "Monthly totals by month" });
    expect(monthly).toHaveAttribute("href", "#monthly");
    expect(monthly).toHaveAttribute("aria-current", "page");
    expect(within(list).getByRole("link", { name: "Yearly totals by year" })).not.toHaveAttribute("aria-current");
    await expectNoAxeViolations();
  });

  it("takes its heading's level", () => {
    render(<NavLinkList heading="Reports" headingLevel={3} items={[{ id: "a", title: "Monthly", link: { href: "#a" } }]} testId="probe" />);
    expect(screen.getByRole("heading", { level: 3, name: "Reports" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
  });

  it("is a button row when it acts rather than links, and a disabled row is off", async () => {
    const onClick = vi.fn();
    render(
      <NavLinkList
        heading="Reports"
        items={[
          { id: "export", icon: <AssessmentRoundedIcon />, title: "Export", onClick },
          { id: "archive", icon: <AssessmentRoundedIcon />, title: "Archive", onClick, disabled: true },
        ]}
        testId="probe"
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Export" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Archive" })).toHaveAttribute("aria-disabled", "true");
  });

  it("frames each row, marks the current one beyond its fill, shows a badge before the chevron, and can keep its heading for the ear alone", async () => {
    render(
      <NavLinkList
        heading="Apps"
        hideHeading
        framed
        items={[
          { id: "integrations", icon: <AssessmentRoundedIcon />, title: "Integrations", caption: "Third-party services", badge: "github", link: { href: "#i" } },
          { id: "static", icon: <AssessmentRoundedIcon />, title: "Static apps", caption: "Plain pages", badge: 1, link: { href: "#s" }, current: true },
        ]}
        testId="probe"
      />,
    );
    const list = screen.getByRole("list", { name: "Apps" });
    expect(screen.getByRole("heading", { name: "Apps" })).toBeInTheDocument();
    expect(within(list).getByRole("link", { name: /Static apps Plain pages 1/ })).toHaveAttribute("aria-current", "page");
    expect(screen.getByTestId("probe-item-integrations")).toHaveTextContent("github");
    // The current row carries the visible marker (a primary outline, a thick start edge); the others none.
    const rows = within(list).getAllByRole("listitem");
    expect(rows[1]).toHaveAttribute("data-current");
    expect(rows[0]).not.toHaveAttribute("data-current");
    await expectNoAxeViolations();
  });

  it("requires its heading", () => {
    // @ts-expect-error — an unnamed list of places is a list nobody can tell apart
    const unnamed: NavLinkListProps = { items: [], testId: "x" };
    expect(unnamed.testId).toBe("x");
  });
});
