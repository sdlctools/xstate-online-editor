import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";

import { expectNoAxeViolations } from "../../../../test/axe";
import StackedChart from "./StackedChart";

const AXIS = ["2026-11-01", "2026-11-02", "2026-11-03"];
const SERIES = [
  { id: "a", label: "North", values: [1, 0, 2], slot: 0 },
  { id: "b", label: "South", values: [3, 1, 0], slot: 1 },
];

describe("StackedChart", () => {
  it("is an image named by its label, with a legend a screen reader reads and the largest total", async () => {
    render(<StackedChart axis={AXIS} series={SERIES} label="Orders per day" axisLabel="Day" description="Two regions." testId="c" />);
    const img = screen.getByRole("img", { name: "Orders per day" });
    expect(img).toHaveAccessibleDescription("Two regions.");
    const legend = screen.getByTestId("c-legend");
    expect(legend).not.toHaveAttribute("aria-hidden");
    expect(within(legend).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["North", "South"]);
    expect(screen.getByTestId("c-max")).toHaveTextContent("4");
    expect(screen.getByTestId("c-series-b")).toBeInTheDocument();
    await expectNoAxeViolations(screen.getByTestId("c"));
  });

  it("gives every figure to a screen reader in a data table: a row per slot, a column per series", async () => {
    render(<StackedChart axis={AXIS} series={SERIES} markers={[{ index: 2, title: "v0.1.0" }]} label="Orders per day" axisLabel="Day" formatValue={(v) => `${v} u`} testId="c" />);
    const table = screen.getByRole("table", { name: "Orders per day" });
    expect(within(table).getAllByRole("columnheader").map((th) => th.textContent)).toEqual(["Day", "North", "South"]);
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(4);
    expect(within(rows[1]).getByRole("rowheader")).toHaveTextContent("2026-11-01");
    expect(within(rows[1]).getAllByRole("cell").map((td) => td.textContent)).toEqual(["1 u", "3 u"]);
    expect(within(rows[3]).getByRole("rowheader")).toHaveTextContent("2026-11-03 · v0.1.0");
    await expectNoAxeViolations(table);
  });

  it("lists every series' value at a slot in its tooltip, and colours through style", () => {
    render(<StackedChart axis={AXIS} series={SERIES} variant="bars" label="Orders" axisLabel="Day" testId="c" />);
    const slots = screen.getAllByTestId("c-slot");
    expect(slots).toHaveLength(3);
    expect(slots[0]).toHaveTextContent("2026-11-01");
    expect(slots[0].textContent).toContain("North: 1");
    expect(slots[0].textContent).toContain("South: 3");
    expect(slots[1].textContent).not.toContain("North");
    const bars = screen.getByTestId("c-series-a");
    expect(bars).not.toHaveAttribute("fill");
    expect(bars.getAttribute("style")).toContain("fill");
  });

  it("draws markers, and nothing — no table either — for an empty axis", () => {
    const { rerender } = render(<StackedChart axis={AXIS} series={SERIES} markers={[{ index: 2, title: "v0.1.0" }]} label="C" axisLabel="Day" testId="c" />);
    expect(screen.getByTestId("c-marker")).toHaveTextContent("v0.1.0");
    rerender(<StackedChart axis={[]} series={[]} label="C" axisLabel="Day" testId="c" />);
    expect(screen.queryByTestId("c-slot")).toBeNull();
    expect(screen.queryByTestId("c-max")).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("requires its name and its axis' heading", () => {
    // @ts-expect-error: the chart is named
    render(<StackedChart axis={AXIS} series={SERIES} axisLabel="Day" testId="a" />);
    // @ts-expect-error: the data table's first column is headed
    render(<StackedChart axis={AXIS} series={SERIES} label="C" testId="b" />);
  });
});
