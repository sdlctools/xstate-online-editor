import { describe, expect, it } from "vitest";
import { createTheme } from "@mui/material/styles";

import { defaultTheme } from "../themes/default";
import { themes } from "../themes/registry";
import { SERIES_KEYS } from "../themes/series";
import { buildTheme } from "./buildTheme";
import { paletteVar, seriesColor } from "./paletteVar";

const app = buildTheme(defaultTheme, "both", "ltr");
const light = buildTheme(defaultTheme, "light", "ltr");
const dark = buildTheme(defaultTheme, "dark", "ltr");

describe("paletteVar", () => {
  it("is the scheme's CSS variable under the app's two-scheme theme", () => {
    expect(paletteVar(app, "text.secondary")).toMatch(/^var\(--mui-palette-text-secondary/);
    expect(paletteVar(app, "divider")).toMatch(/^var\(--mui-palette-divider/);
  });

  it("is the colour itself under a one-scheme theme", () => {
    expect(paletteVar(light, "text.secondary")).toBe(defaultTheme.light.text?.secondary);
    expect(paletteVar(dark, "text.secondary")).toBe(defaultTheme.dark.text?.secondary);
  });

  it("gives an unknown path back as itself", () => {
    expect(paletteVar(app, "no.such.colour")).toBe("no.such.colour");
    expect(paletteVar(app, "text")).toBe("text");
  });
});

describe("seriesColor", () => {
  it("is a slot's CSS variable under the app's theme", () => {
    expect(seriesColor(app, 0)).toMatch(/^var\(--mui-palette-series-s1/);
    expect(seriesColor(app, 7)).toMatch(/^var\(--mui-palette-series-s8/);
  });

  it("is the scheme's own colour under a one-scheme theme", () => {
    expect(seriesColor(light, 2)).toBe(defaultTheme.light.series.s3);
    expect(seriesColor(dark, 2)).toBe(defaultTheme.dark.series.s3);
  });

  it("repeats past eight slots, and wraps a negative one", () => {
    expect(seriesColor(light, 8)).toBe(seriesColor(light, 0));
    expect(seriesColor(light, 13)).toBe(seriesColor(light, 5));
    expect(seriesColor(light, -1)).toBe(seriesColor(light, 7));
  });

  it("falls back to the primary colour in a theme without series", () => {
    const bare = createTheme();
    expect(seriesColor(bare, 0)).toBe(bare.palette.primary.main);
  });

  it.each(themes.map((definition) => [definition.id, definition] as const))("%s has eight distinct colours per scheme", (_id, definition) => {
    for (const scheme of [definition.light, definition.dark]) {
      expect(Object.keys(scheme.series)).toEqual([...SERIES_KEYS]);
      expect(new Set(Object.values(scheme.series).map((colour) => colour.toLowerCase())).size).toBe(SERIES_KEYS.length);
    }
  });
});
