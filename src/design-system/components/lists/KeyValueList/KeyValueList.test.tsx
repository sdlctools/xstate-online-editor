import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CachedIcon from "@mui/icons-material/Cached";

import { IconAction } from "../../toolbars";
import { expectNoAxeViolations } from "../../../../test/axe";

import KeyValueList from "./KeyValueList";

describe("KeyValueList", () => {
  it("is a description list: each name a term, each value its definition, pinned as asked", () => {
    render(
      <KeyValueList
        rows={[
          { id: "date", label: "Date", value: "2021.12.03", dir: "ltr" },
          { id: "note", label: "Note", value: "Sharp" },
        ]}
        testId="probe"
      />,
    );
    const list = screen.getByTestId("probe");
    expect(list.tagName).toBe("DL");
    expect(within(list).getAllByRole("term").map((term) => term.textContent)).toEqual(["Date", "Note"]);
    expect(within(list).getAllByRole("definition").map((value) => value.textContent)).toEqual(["2021.12.03", "Sharp"]);
    expect(screen.getByTestId("probe-date")).toHaveAttribute("dir", "ltr");
    expect(screen.getByTestId("probe-note")).not.toHaveAttribute("dir");
  });

  it("gives a name a line under it and a small action beside it, both within its term", async () => {
    const onRefresh = vi.fn();
    render(
      <KeyValueList
        rows={[
          { id: "name", label: "Name", caption: "Website title", value: "אתר הדגמה", dir: "auto" },
          {
            id: "preview",
            label: "Preview url",
            value: "example.com",
            action: (
              <IconAction label="Refresh the preview" onClick={onRefresh} testId="probe-refresh">
                <CachedIcon />
              </IconAction>
            ),
          },
        ]}
        testId="probe"
      />,
    );
    const terms = within(screen.getByTestId("probe")).getAllByRole("term");
    expect(terms[0]).toHaveTextContent("NameWebsite title");
    expect(within(terms[1]).getByRole("button", { name: "Refresh the preview" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Refresh the preview" }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("probe-name")).toHaveAttribute("dir", "auto");
    await expectNoAxeViolations();
  });

  it("dense: the rows close together and the values on one line", () => {
    const rows = [{ id: "size", label: "Size", value: "150 × 80 mm", dir: "ltr" as const }];
    const { rerender } = render(<KeyValueList rows={rows} testId="probe" />);
    expect(getComputedStyle(screen.getByTestId("probe-size")).whiteSpace).not.toBe("nowrap");
    rerender(<KeyValueList dense rows={rows} testId="probe" />);
    expect(getComputedStyle(screen.getByTestId("probe-size")).whiteSpace).toBe("nowrap");
    expect(getComputedStyle(screen.getByTestId("probe")).rowGap).toBe("0px");
  });
});
