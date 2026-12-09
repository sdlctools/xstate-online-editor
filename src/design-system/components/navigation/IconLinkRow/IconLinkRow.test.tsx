import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import GitHubIcon from "@mui/icons-material/GitHub";

import { expectNoAxeViolations } from "../../../../test/axe";
import IconLinkRow, { type IconLinkRowItem, type IconLinkRowProps } from "./IconLinkRow";

describe("IconLinkRow", () => {
  it("is a named navigation of links, each named for where it goes", async () => {
    render(
      <IconLinkRow
        ariaLabel="Elsewhere"
        items={[
          { id: "code", icon: <GitHubIcon />, label: "Source code", link: { href: "#code", target: "_blank", rel: "noopener noreferrer" } },
          { id: "docs", icon: <GitHubIcon />, label: "Documentation", link: { href: "#docs" } },
        ]}
        testId="probe"
      />,
    );
    const nav = screen.getByRole("navigation", { name: "Elsewhere" });
    const code = within(nav).getByRole("link", { name: "Source code" });
    expect(code).toHaveAttribute("href", "#code");
    expect(code).toHaveAttribute("target", "_blank");
    expect(screen.getByTestId("probe-docs")).toHaveAttribute("href", "#docs");
    expect(within(nav).getAllByRole("link")).toHaveLength(2);
    await expectNoAxeViolations();
  });

  it("requires the row's name and each link's", () => {
    // @ts-expect-error — a second navigation landmark with no name cannot be told from the first
    const unnamed: IconLinkRowProps = { items: [], testId: "x" };
    // @ts-expect-error — an icon link with no name says nothing of where it goes
    const icon: IconLinkRowItem = { id: "x", icon: <GitHubIcon />, link: { href: "#x" } };
    expect([unnamed.testId, icon.id]).toEqual(["x", "x"]);
  });
});
