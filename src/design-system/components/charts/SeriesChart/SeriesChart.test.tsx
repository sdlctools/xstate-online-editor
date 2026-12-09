import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";

import { expectNoAxeViolations } from "../../../../test/axe";
import { buildTheme, seriesColor } from "../../../theme";
import { defaultTheme } from "../../../themes";
import SeriesChart from "./SeriesChart";

describe("SeriesChart", () => {
  it("is an image named by its label and described in words, read left to right", async () => {
    render(<SeriesChart values={[10, 20, 30]} label="Queue length" description="Grew from 10 to 30." testId="c" />);
    const chart = screen.getByRole("img", { name: "Queue length" });
    expect(chart).toHaveAccessibleDescription("Grew from 10 to 30.");
    expect(chart).toHaveAttribute("dir", "ltr");
    await expectNoAxeViolations(chart.parentElement!);
  });

  it("marks the end with its figure, and a point's figure as its tooltip", () => {
    render(
      <SeriesChart
        values={[1_000, 2_000, 3_500]}
        label="Queue"
        endLabel="At the end"
        formatValue={(v) => `${v / 1000}K`}
        pointTitle={(i, v) => `Step ${i + 1}: ${v}`}
        testId="c"
      />,
    );
    expect(screen.getByTestId("c-end-label")).toHaveTextContent("At the end · 3.5K");
    expect(screen.getAllByTestId("c-point")).toHaveLength(3);
    expect(screen.getAllByTestId("c-point")[1]).toHaveTextContent("Step 2: 2000");
    expect(screen.queryByTestId("c-peak")).toBeNull();
  });

  it("marks an earlier peak, only when asked", () => {
    const { rerender } = render(<SeriesChart values={[5, 90, 40]} label="Queue" peakLabel="Peak" testId="c" />);
    expect(screen.getByTestId("c-peak")).toBeInTheDocument();
    expect(screen.getByTestId("c")).toHaveTextContent("Peak · 90");
    rerender(<SeriesChart values={[5, 90, 40]} label="Queue" testId="c" />);
    expect(screen.queryByTestId("c-peak")).toBeNull();
  });

  it("isolates a tag's words from its figure, so a Hebrew word and a formatter's direction marks keep their order", () => {
    render(<SeriesChart values={[5, 90, 40]} label="תור" peakLabel="השיא" endLabel="היום" formatValue={(v) => `\u200f${v}K`} testId="c" />);
    const end = screen.getByTestId("c-end-label");
    expect([...end.querySelectorAll("bdi")].map((part) => part.textContent)).toEqual(["היום", "\u200f40K"]);
    expect(screen.getByTestId("c").querySelectorAll("bdi")).toHaveLength(4);
  });

  it("draws nothing for no values, and one value in the middle", () => {
    const { rerender } = render(<SeriesChart values={[]} label="Queue" testId="c" />);
    expect(screen.queryByTestId("c-line")).toBeNull();
    expect(screen.queryByTestId("c-end")).toBeNull();
    rerender(<SeriesChart values={[7]} label="Queue" testId="c" />);
    expect(screen.getByTestId("c-line")).toHaveAttribute("d", "M500.00,15.00");
  });

  it("draws in a series slot's colour through style, not a presentation attribute", () => {
    const theme = buildTheme(defaultTheme, "light", "ltr");
    render(
      <ThemeProvider theme={theme}>
        <SeriesChart values={[1, 2]} slot={2} label="Queue" testId="c" />
      </ThemeProvider>,
    );
    const line = screen.getByTestId("c-line");
    expect(line).not.toHaveAttribute("stroke");
    expect(line.getAttribute("style")).toContain("stroke");
    expect(seriesColor(theme, 2)).not.toBe(theme.palette.primary.main);
  });

  it("needs a label", () => {
    // @ts-expect-error: a chart is named.
    render(<SeriesChart values={[1]} testId="c" />);
  });
});
