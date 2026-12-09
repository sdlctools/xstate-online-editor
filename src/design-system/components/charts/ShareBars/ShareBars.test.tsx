import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { expectNoAxeViolations } from "../../../../test/axe";
import ShareBars from "./ShareBars";

const ITEMS = [
  { id: "a", label: "North", value: 266, percent: 26.7, slot: 1 },
  { id: "b", label: "צפון", value: 264, percent: 26.5 },
  { id: "c", label: "Over", value: 9, percent: 140 },
];

describe("ShareBars", () => {
  it("is a list named by its label, every figure as text", async () => {
    render(<ShareBars label="Orders by region" items={ITEMS} testId="s" />);
    const list = screen.getByRole("list", { name: "Orders by region" });
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByTestId("s-row-a")).toHaveTextContent("North266 · 27%");
    expect(screen.getByTestId("s-row-b")).toHaveTextContent("צפון");
    await expectNoAxeViolations(list.parentElement!);
  });

  it("formats values its own way and keeps a bar within its track", () => {
    render(<ShareBars label="Orders" items={ITEMS} formatValue={(v) => `${v} u`} testId="s" />);
    expect(screen.getByTestId("s-row-a")).toHaveTextContent("266 u · 27%");
    expect(screen.getByTestId("s-bar-c")).toHaveStyle({ width: "100%" });
  });

  it("isolates each figure, so a formatter's direction marks (Hebrew's Intl) stay inside it", () => {
    render(<ShareBars label="Orders" items={ITEMS} formatValue={(v) => `\u200f${v}K`} testId="s" />);
    expect(screen.getByTestId("s-row-a").querySelector("bdi")).toHaveTextContent("266K");
  });

  it("is an empty list with nothing to share", () => {
    render(<ShareBars label="Nothing" items={[]} testId="s" />);
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  it("needs a label", () => {
    // @ts-expect-error: the list is named
    render(<ShareBars items={[]} testId="s" />);
  });
});
