import { useId } from "react";
import { useTheme } from "@mui/material/styles";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

import { visuallyHidden } from "../../a11y";
import { paletteVar, seriesColor } from "../../../theme";

export type StackedSeries = {
  /** Stable id: the legend's key and the part's test id. */
  id: string;
  /** The legend's words, and its column's heading in the data table (a short key: the legend has little room). */
  label: string;
  /** One value per slot of `axis`. */
  values: readonly number[];
  /** The series slot (`palette.series`): the same thing in two charts keeps its colour. */
  slot: number;
};

export type StackedMarker = {
  /** The slot it stands on (an index into `axis`). */
  index: number;
  /** Its tooltip, and its words beside the slot in the data table ("v0.9.4"). */
  title: string;
};

export type StackedChartProps = {
  /** The x axis, left to right: one label per slot (a day "2026-11-10", a month "2026-11"). */
  axis: readonly string[];
  series: readonly StackedSeries[];
  /** `area`: stacked areas (a flow over time); `bars`: a stacked column per slot (counts). Default `area`. */
  variant?: "area" | "bars";
  /** Points along the axis (a release), drawn as ticks over the plot. */
  markers?: readonly StackedMarker[];
  /** The chart's accessible name, and its data table's caption. */
  label: string;
  /** The heading of the data table's first column — what the axis counts in ("Day"). */
  axisLabel: string;
  /** What it shows in words, read with the name. */
  description?: string;
  /** A value as text (the axis, the tooltips, the table). Default: the number in the page's digits. */
  formatValue?: (value: number) => string;
  /** The plot's height in px. Default 220. */
  height?: number;
  testId: string;
};

const W = 1000;
const H = 100;

/**
 * **Several series stacked over one axis** — areas (a flow over time) or a
 * column per slot (counts), each series in its slot's colour, with a legend,
 * the stack's largest total at the top, the first and last axis labels under
 * it and, optionally, markers along the axis. A slot's tooltip lists every
 * series' value there. Drawn left to right in every language.
 *
 * To a screen reader: an image named by `label` and described by
 * `description`, the legend as a list of the series' names, and **every
 * figure in a data table** (out of sight, `visuallyHidden`): a row per axis
 * slot (with its markers), a column per series — what the drawing shows, in
 * numbers. Colours go in `style` (a `var()` in an SVG presentation attribute
 * does not resolve everywhere). Domain-free.
 */
function StackedChart({
  axis,
  series,
  variant = "area",
  markers = [],
  label,
  axisLabel,
  description,
  formatValue = (v) => v.toLocaleString(),
  height = 220,
  testId,
}: StackedChartProps) {
  const theme = useTheme();
  const descriptionId = useId();
  const n = axis.length;
  const totals = axis.map((_, i) => series.reduce((sum, s) => sum + (s.values[i] ?? 0), 0));
  const max = Math.max(0, ...totals);
  const yOf = (v: number) => (max === 0 ? H : H - (v / max) * (H * 0.95));
  const slotW = n === 0 ? 0 : W / n;
  const xOf = (i: number) => (variant === "bars" ? i * slotW + slotW / 2 : n <= 1 ? W / 2 : (i / (n - 1)) * W);
  const markerStroke = paletteVar(theme, "text.secondary");

  // Running bottoms, series by series.
  const bottoms = axis.map(() => 0);
  const layers = series.map((s) => {
    const lows = [...bottoms];
    const highs = axis.map((_, i) => lows[i] + (s.values[i] ?? 0));
    highs.forEach((h, i) => (bottoms[i] = h));
    return { s, lows, highs };
  });

  const markersAt = (i: number) => markers.filter((m) => m.index === i).map((m) => m.title);

  return (
    <Box data-testid={testId} sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
      <Box component="ul" data-testid={`${testId}-legend`} sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, m: 0, p: 0, listStyle: "none" }}>
        {series.map((s) => (
          <Box component="li" key={s.id} data-testid={`${testId}-legend-${s.id}`} sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
            <Box aria-hidden="true" sx={{ width: 12, height: 3, borderRadius: 1, bgcolor: seriesColor(theme, s.slot) }} />
            <Typography variant="caption" dir="auto">
              {s.label}
            </Typography>
          </Box>
        ))}
      </Box>
      <Box
        role="img"
        aria-label={label}
        aria-describedby={description === undefined ? undefined : descriptionId}
        dir="ltr"
        sx={{ position: "relative", height, borderBottom: 1, borderColor: "divider" }}
      >
        {max > 0 && (
          <Typography
            variant="caption"
            aria-hidden="true"
            data-testid={`${testId}-max`}
            sx={{ position: "absolute", insetInlineStart: 0, top: -2, color: "text.secondary", fontVariantNumeric: "tabular-nums" }}
          >
            {formatValue(max)}
          </Typography>
        )}
        {n > 0 && (
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" width="100%" height="100%" aria-hidden="true" focusable="false">
            {layers.map(({ s, lows, highs }) => {
              const color = seriesColor(theme, s.slot);
              if (variant === "bars") {
                return (
                  <g key={s.id} data-testid={`${testId}-series-${s.id}`} style={{ fill: color }}>
                    {axis.map((slot, i) =>
                      (s.values[i] ?? 0) > 0 ? (
                        <rect key={slot} x={i * slotW + slotW * 0.1} width={slotW * 0.8} y={yOf(highs[i])} height={yOf(lows[i]) - yOf(highs[i])} />
                      ) : null,
                    )}
                  </g>
                );
              }
              const top = highs.map((v, i) => `${i === 0 ? "M" : "L"}${xOf(i).toFixed(2)},${yOf(v).toFixed(2)}`).join(" ");
              const back = lows
                .map((v, i) => `L${xOf(i).toFixed(2)},${yOf(v).toFixed(2)}`)
                .reverse()
                .join(" ");
              return (
                <path
                  key={s.id}
                  data-testid={`${testId}-series-${s.id}`}
                  d={`${top} ${back} Z`}
                  vectorEffect="non-scaling-stroke"
                  style={{ fill: color, fillOpacity: 0.75, stroke: color, strokeWidth: 1 }}
                />
              );
            })}
            {markers.map((m) => (
              <line
                key={`${m.index}-${m.title}`}
                data-testid={`${testId}-marker`}
                x1={xOf(m.index)}
                x2={xOf(m.index)}
                y1={0}
                y2={H}
                strokeDasharray="2 2"
                vectorEffect="non-scaling-stroke"
                style={{ stroke: markerStroke }}
              >
                <title>{m.title}</title>
              </line>
            ))}
            {axis.map((slot, i) => (
              <rect
                key={slot}
                data-testid={`${testId}-slot`}
                x={variant === "bars" ? i * slotW : xOf(i) - W / Math.max(n, 1) / 2}
                width={variant === "bars" ? slotW : W / Math.max(n, 1)}
                y={0}
                height={H}
                style={{ fill: "transparent" }}
              >
                <title>{[slot, ...series.filter((s) => (s.values[i] ?? 0) > 0).map((s) => `${s.label}: ${formatValue(s.values[i])}`)].join("\n")}</title>
              </rect>
            ))}
          </svg>
        )}
      </Box>
      {n > 0 && (
        <Box aria-hidden="true" dir="ltr" sx={{ display: "flex", justifyContent: "space-between", color: "text.secondary" }}>
          <Typography variant="caption">{axis[0]}</Typography>
          {n > 1 && <Typography variant="caption">{axis[n - 1]}</Typography>}
        </Box>
      )}
      {description !== undefined && (
        <Typography id={descriptionId} variant="caption" sx={{ color: "text.secondary" }}>
          {description}
        </Typography>
      )}
      {n > 0 && series.length > 0 && (
        <Box component="table" data-testid={`${testId}-table`} sx={visuallyHidden}>
          <caption>{label}</caption>
          <thead>
            <tr>
              <th scope="col">{axisLabel}</th>
              {series.map((s) => (
                <th key={s.id} scope="col">
                  {s.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {axis.map((slot, i) => (
              <tr key={slot}>
                <th scope="row">{[slot, ...markersAt(i)].join(" · ")}</th>
                {series.map((s) => (
                  <td key={s.id}>{formatValue(s.values[i] ?? 0)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </Box>
      )}
    </Box>
  );
}

export default StackedChart;
