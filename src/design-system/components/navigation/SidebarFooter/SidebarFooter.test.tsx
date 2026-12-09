import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { expectNoAxeViolations } from "../../../../test/axe";
import SidebarFooter, { type SidebarFooterProps } from "./SidebarFooter";

describe("SidebarFooter", () => {
  it("shows its line, and its links in a named navigation", async () => {
    const onCookies = vi.fn();
    render(
      <SidebarFooter
        title="Acme © 2026"
        linksLabel="Legal"
        links={[
          { id: "cookies", label: "Cookies", onClick: onCookies },
          { id: "credits", label: "Credits", link: { href: "#credits" } },
        ]}
        testId="probe"
      />,
    );
    expect(screen.getByTestId("probe")).toHaveTextContent("Acme © 2026");
    const nav = screen.getByRole("navigation", { name: "Legal" });
    // A link that opens a dialog is a button; one that goes somewhere, a link.
    await userEvent.click(within(nav).getByRole("button", { name: "Cookies" }));
    expect(onCookies).toHaveBeenCalledTimes(1);
    expect(within(nav).getByRole("link", { name: "Credits" })).toHaveAttribute("href", "#credits");
    expect(screen.getByTestId("probe-link-credits")).toBeInTheDocument();
    await expectNoAxeViolations();
  });

  it("requires the links' name", () => {
    // @ts-expect-error — a second navigation landmark with no name cannot be told from the first
    const unnamed: SidebarFooterProps = { title: "Acme", links: [], testId: "x" };
    expect(unnamed.testId).toBe("x");
  });
});
