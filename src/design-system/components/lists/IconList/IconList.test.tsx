import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";

import { expectNoAxeViolations } from "../../../../test/axe";
import IconList from "./IconList";

const ITEMS = [
  { id: "shell", label: "A header, a sidebar and a footer" },
  { id: "languages", label: "English and Hebrew" },
  { id: "themes", label: "Three themes", icon: <StarRoundedIcon data-testid="own-icon" /> },
];

describe("IconList", () => {
  it("is a named list, a line an item, the icons hidden from a screen reader", async () => {
    render(<IconList items={ITEMS} icon={<CheckCircleOutlineRoundedIcon />} tone="success" ariaLabel="What is included" testId="probe" />);
    const list = screen.getByRole("list", { name: "What is included" });
    expect(within(list).getAllByRole("listitem").map((item) => item.textContent)).toEqual(ITEMS.map((item) => item.label));
    expect(screen.getByTestId("probe-languages")).toHaveTextContent("English and Hebrew");
    expect(screen.getByTestId("probe-shell").querySelector("[aria-hidden='true'] svg")).not.toBeNull();
    await expectNoAxeViolations();
  });

  it("puts a line's description under its words, read with it", async () => {
    render(
      <IconList
        items={[{ id: "fast", label: "Fast to start", description: "The shell and the tests are in place." }]}
        ariaLabel="Why"
        testId="probe"
      />,
    );
    const item = within(screen.getByRole("list", { name: "Why" })).getByRole("listitem");
    expect(within(item).getByText("Fast to start")).toBeInTheDocument();
    expect(within(item).getByText("The shell and the tests are in place.")).toBeInTheDocument();
    expect(item).toHaveTextContent("Fast to startThe shell and the tests are in place.");
    await expectNoAxeViolations();
  });

  it("takes a line's own icon over the list's", () => {
    render(<IconList items={ITEMS} icon={<CheckCircleOutlineRoundedIcon data-testid="list-icon" />} ariaLabel="Features" testId="probe" />);
    expect(within(screen.getByTestId("probe-themes")).getByTestId("own-icon")).toBeInTheDocument();
    expect(within(screen.getByTestId("probe-themes")).queryByTestId("list-icon")).toBeNull();
    expect(screen.getAllByTestId("list-icon")).toHaveLength(2);
  });

  it("must be named", () => {
    // @ts-expect-error — a list of lines is named by the heading over it.
    render(<IconList items={ITEMS} testId="probe" />);
  });
});
