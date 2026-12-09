import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ThemeProvider, hexToRgb } from "@mui/material/styles";

import { expectNoAxeViolations } from "../../../../test/axe";
import { buildTheme } from "../../../theme";
import { defaultTheme } from "../../../themes";
import Sparkline, { type SparklineProps } from "./Sparkline";
import { directionOfChange, trendDirection } from "./trendDirection";

const DIRECTIONS = { rise: "Rising", fall: "Falling", flat: "Flat" };

describe("trendDirection", () => {
  it.each([
    [[1, 3, 2], "rise"],
    [[5, 9, 1], "fall"],
    [[4, 8, 4], "flat"],
    [[7], "flat"],
  ] as const)("reads %j as %s", (values, expected) => {
    expect(trendDirection(values)).toBe(expected);
  });

  it("has nothing to say of no values, and reads a change by its sign", () => {
    expect(trendDirection([])).toBeUndefined();
    expect([12, -3, 0].map(directionOfChange)).toEqual(["rise", "fall", "flat"]);
  });
});

describe("Sparkline", () => {
  it("is an image named by its label and described by its direction in words, read left to right", async () => {
    render(<Sparkline values={[1, 3, 2]} label="Commits per day" directionLabels={DIRECTIONS} testId="s" />);
    const img = screen.getByRole("img", { name: "Commits per day" });
    expect(img).toHaveAccessibleDescription("Rising");
    expect(img).toHaveAttribute("dir", "ltr");
    expect(screen.getByTestId("s-line").getAttribute("d")).toMatch(/^M0\.0,/);
    await expectNoAxeViolations(img.parentElement!);
  });

  it("says falling and flat, and the caller's direction over its own reading", () => {
    const { rerender } = render(<Sparkline values={[9, 3]} label="A" directionLabels={DIRECTIONS} testId="s" />);
    expect(screen.getByRole("img")).toHaveAccessibleDescription("Falling");
    rerender(<Sparkline values={[0, 0]} label="A" directionLabels={DIRECTIONS} testId="s" />);
    expect(screen.getByRole("img")).toHaveAccessibleDescription("Flat");
    rerender(<Sparkline values={[9, 3]} direction="rise" label="A" directionLabels={DIRECTIONS} testId="s" />);
    expect(screen.getByRole("img")).toHaveAccessibleDescription("Rising");
  });

  it("draws nothing and says no direction for no values, and a flat line at the bottom for zeros", () => {
    const { rerender } = render(<Sparkline values={[]} label="None" directionLabels={DIRECTIONS} testId="s" />);
    expect(screen.queryByTestId("s-line")).toBeNull();
    expect(screen.getByRole("img", { name: "None" })).not.toHaveAttribute("aria-describedby");
    rerender(<Sparkline values={[0, 0]} label="Zeros" directionLabels={DIRECTIONS} testId="s" />);
    expect(screen.getByTestId("s-line")).toHaveAttribute("d", "M0.0,39.0 L300.0,39.0");
  });

  it("colours its line by tone through style, the palette's colour (a variable under the app's theme)", () => {
    const theme = buildTheme(defaultTheme, "light", "ltr");
    render(
      <ThemeProvider theme={theme}>
        <Sparkline values={[1, 2]} tone="bad" label="A" directionLabels={DIRECTIONS} testId="s" />
      </ThemeProvider>,
    );
    const line = screen.getByTestId("s-line");
    expect(line).not.toHaveAttribute("stroke");
    expect(line.style.stroke).toBe(hexToRgb(theme.palette.error.main));
  });

  it("requires its name and its direction's words", () => {
    // @ts-expect-error: the image is named
    const unnamed: SparklineProps = { values: [1], directionLabels: DIRECTIONS, testId: "a" };
    // @ts-expect-error: the direction is said in the caller's words
    const wordless: SparklineProps = { values: [1], label: "A", testId: "b" };
    expect([unnamed, wordless]).toHaveLength(2);
  });
});
