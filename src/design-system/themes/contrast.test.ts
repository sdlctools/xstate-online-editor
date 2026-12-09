import { describe, expect, it } from "vitest";

import { contrastRatio, contrastReport, formatRatio, NON_TEXT_AA, TEXT_AA, type ContrastCheck } from "./contrast";
import { defaultTheme } from "./default";
import { highContrastTheme } from "./highContrast";
import { themes } from "./registry";
import { SERIES_KEYS } from "./series";

/*
  Every registered theme, in light and dark, measured over its tokens by
  `contrast.ts`. WCAG 2.2 AA: 4.5:1 for text, 3:1 for a control's boundary,
  the focus ring and a chart's series colours. A theme that fails is fixed by
  the smallest token change.
*/

const shown = (check: ContrastCheck) => `${check.scheme} · ${check.label}: ${formatRatio(check.ratio)} (needs ${check.minimum}:1)`;

describe.each(themes.map((definition) => [definition.id, definition] as const))("%s meets WCAG 2.2 AA", (_id, definition) => {
  const report = contrastReport(definition);

  it.each(["light", "dark"] as const)("%s: text at 4.5:1; the focus ring, a control's border and the series colours at 3:1", (scheme) => {
    const failures = report.filter((check) => check.scheme === scheme && !check.pass);
    expect(failures.map(shown)).toEqual([]);
  });
});

describe("high contrast's own series colours", () => {
  it("hold a text's 4.5:1 on every background in both schemes, not only a graphic's 3:1", () => {
    const series = contrastReport(highContrastTheme).filter((check) => check.kind === "graphic");
    expect(series.length).toBeGreaterThan(0);
    expect(series.filter((check) => check.ratio < TEXT_AA).map(shown)).toEqual([]);
  });
});

describe("the contrast report", () => {
  const report = contrastReport(defaultTheme);

  it("measures the same checks in each scheme, each once", () => {
    const light = report.filter((check) => check.scheme === "light");
    const dark = report.filter((check) => check.scheme === "dark");
    expect(light.length).toBe(dark.length);
    expect(new Set(report.map((check) => `${check.id}`)).size).toBe(report.length);
    // text.primary and text.secondary on the three surfaces, the focus ring and a control's border on each.
    for (const token of ["text.primary", "focusRing", "controlBorder", ...SERIES_KEYS.map((key) => `series.${key}`)]) {
      expect(light.filter((check) => check.token === `light.${token}`)).toHaveLength(3);
    }
  });

  it("measures every series slot as a graphic, at 3:1", () => {
    const series = report.filter((check) => check.token.includes(".series."));
    expect(series).toHaveLength(SERIES_KEYS.length * 3 * 2);
    for (const check of series) expect([check.kind, check.minimum]).toEqual(["graphic", NON_TEXT_AA]);
  });

  it("measures real colours, not CSS variables", () => {
    for (const check of report) {
      expect(check.foreground).not.toMatch(/var\(/);
      expect(check.background).not.toMatch(/var\(/);
    }
  });

  it("holds text to 4.5:1 and a control or the focus ring to 3:1", () => {
    for (const check of report) expect(check.minimum).toBe(check.kind === "text" ? TEXT_AA : NON_TEXT_AA);
  });
});

describe("contrastRatio", () => {
  it("is 21:1 for black on white and 1:1 for a colour on itself", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#2563eb", "#2563eb")).toBeCloseTo(1, 5);
  });

  it("measures a translucent colour as it shows over the background", () => {
    expect(contrastRatio("rgba(0, 0, 0, 0)", "#ffffff")).toBeCloseTo(1, 5);
    expect(contrastRatio("rgba(0, 0, 0, 0.87)", "#ffffff")).toBeGreaterThan(TEXT_AA);
  });

  it("formats a ratio as WCAG writes it, rounded down", () => {
    expect(formatRatio(4.4999)).toBe("4.49:1");
    expect(formatRatio(21)).toBe("21.00:1");
  });
});
