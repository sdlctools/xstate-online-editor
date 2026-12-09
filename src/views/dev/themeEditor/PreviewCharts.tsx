import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";

import { SeriesChart, ShareBars, StackedChart } from "../../../design-system/components/charts";
import { SERIES_KEYS } from "../../../design-system/themes";
import { SERIES_HUES } from "./sections";

/** A labelled group of the sample. */
function Sample({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box sx={{ display: "grid", gap: 1 }}>
      <Typography variant="overline" color="text.secondary" sx={{ lineHeight: 1.5 }}>
        {title}
      </Typography>
      {children}
    </Box>
  );
}

const REGIONS = ["North", "South", "East", "West", "Coast", "Hills", "Valley", "מרכז"];
const DAYS = Array.from({ length: 20 }, (_, i) => `2026-11-${String(i + 1).padStart(2, "0")}`);
const wave = (phase: number, scale: number) => DAYS.map((_, i) => Math.max(1, Math.round(scale * (1.2 + Math.sin(i / 3 + phase)))));
/** Eight series, one per slot — every colour of the scheme drawn together. */
const STACKED = REGIONS.map((label, slot) => ({ id: `r${slot}`, label, values: wave(slot, 6 + slot * 2), slot }));
const SHARES = [31, 18, 14, 11, 9, 8, 5, 4];
const SHARE_ITEMS = REGIONS.map((label, slot) => ({ id: `r${slot}`, label, value: SHARES[slot] * 10, percent: SHARES[slot], slot }));
const GROWTH = Array.from({ length: 60 }, (_, i) => (i < 40 ? 200 + i * 24 : 900 - (i - 40) * 12));
const STEADY = Array.from({ length: 30 }, (_, i) => 300 + i * 31);

/**
 * **The charts sample** — what the eight series colours are drawn as, all
 * of them at once on the page and on a paper: a swatch per slot, the
 * shares of eight items, eight series stacked, and two lines in their own
 * slots. The section's scheme is the preview's, so the light colours are
 * seen on the light page and the dark ones on the dark.
 */
export function ChartsPreview() {
  return (
    <Box sx={{ display: "grid", gap: 3 }}>
      <Sample title="The eight slots">
        <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none", display: "grid", gap: 1, gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))" }}>
          {SERIES_KEYS.map((key, index) => (
            <Box component="li" key={key} sx={{ display: "flex", alignItems: "center", gap: 1 }} data-testid={`theme-editor-swatch-${key}`}>
              <Box aria-hidden="true" sx={{ width: 24, height: 24, borderRadius: 1, bgcolor: `series.${key}`, flexShrink: 0 }} />
              <Typography variant="body2">
                <span dir="ltr">{key}</span> · {SERIES_HUES[index]}
              </Typography>
            </Box>
          ))}
        </Box>
      </Sample>

      <Sample title="Shares, on the page">
        <ShareBars label="Orders by region" items={SHARE_ITEMS} testId="theme-editor-sample-shares" />
      </Sample>

      <Sample title="Eight series stacked, on a paper">
        <Paper variant="outlined" sx={{ p: 2 }}>
          <StackedChart axis={DAYS} series={STACKED} variant="bars" label="Orders per day, by region" axisLabel="Day" height={160} testId="theme-editor-sample-stacked" />
        </Paper>
      </Sample>

      <Sample title="Lines in their own slots">
        <SeriesChart values={STEADY} label="Sign-ups, day by day" endLabel="Today" slot={0} height={120} testId="theme-editor-sample-line-1" />
        <SeriesChart values={GROWTH} label="Queue length, step by step" peakLabel="Peak" endLabel="At the end" slot={4} height={120} testId="theme-editor-sample-line-5" />
      </Sample>
    </Box>
  );
}
