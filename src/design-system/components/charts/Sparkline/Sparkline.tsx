import { useId } from "react";
import { useTheme } from "@mui/material/styles";
import Box from "@mui/material/Box";

import { paletteVar } from "../../../theme";
import { trendDirection, type TrendDirection } from "./trendDirection";

/** The line's colour, by what the trend means: `good` (success), `bad` (error), `neutral` (primary). */
export type SparklineTone = "good" | "bad" | "neutral";

export type SparklineProps = {
  /** The values in order, left to right. */
  values: readonly number[];
  /** The image's accessible name ("Commits per day, 12 Oct to 10 Nov"). */
  label: string;
  /**
   * The words for the line's direction, read with the name as its description
   * ("Rising") — the shape a sighted reader sees, which a colour alone would
   * not say. Required: the design system has no words of its own.
   */
  directionLabels: Record<TrendDirection, string>;
  /** The direction to say, when the caller knows it better (a change against the window before). Absent: the last value against the first. */
  direction?: TrendDirection;
  /** The line's colour. Default `neutral`. It never carries the meaning alone: the direction is said in words. */
  tone?: SparklineTone;
  /** Height in px. Default 48. */
  height?: number;
  testId: string;
};

const W = 300;
const H = 40;
const TONE = { good: "success.main", bad: "error.main", neutral: "primary.main" } as const;

/**
 * **A trend in a line** — a small line over a faint area, no axes and no
 * figures: the shape of the last weeks beside a headline number. Zero sits at
 * the bottom; the line stretches to its box's width. An image to a screen
 * reader, named by `label` and described by its direction in the caller's
 * words (`directionLabels`: rise, fall or flat). Drawn left to right in every
 * language. The colours are CSS variables in `style` (a `var()` in an SVG
 * presentation attribute does not resolve everywhere). The root is a block
 * `span`, so a tile that is a button may hold one.
 */
function Sparkline({ values, label, directionLabels, direction, tone = "neutral", height = 48, testId }: SparklineProps) {
  const theme = useTheme();
  const descriptionId = useId();
  const color = paletteVar(theme, TONE[tone]);
  const said = direction ?? trendDirection(values);
  const n = values.length;
  const max = Math.max(0, ...values);
  const xOf = (i: number) => (n <= 1 ? W / 2 : (i / (n - 1)) * W);
  const yOf = (v: number) => (max === 0 ? H - 1 : H - 1 - (Math.max(0, v) / max) * (H - 4));
  const line = values.map((v, i) => `${i === 0 ? "M" : "L"}${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}`).join(" ");
  const area = n < 2 ? "" : `${line} L${xOf(n - 1).toFixed(1)},${H} L${xOf(0).toFixed(1)},${H} Z`;
  return (
    <Box
      component="span"
      data-testid={testId}
      data-direction={said}
      role="img"
      aria-label={label}
      aria-describedby={said === undefined ? undefined : descriptionId}
      dir="ltr"
      sx={{ display: "block", width: "100%", height }}
    >
      {said !== undefined && (
        <span id={descriptionId} hidden>
          {directionLabels[said]}
        </span>
      )}
      {n > 0 && (
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" width="100%" height="100%" aria-hidden="true" focusable="false">
          {area !== "" && <path d={area} style={{ fill: color, fillOpacity: 0.12, stroke: "none" }} />}
          <path
            data-testid={`${testId}-line`}
            d={line}
            vectorEffect="non-scaling-stroke"
            style={{ fill: "none", stroke: color, strokeWidth: 1.5 }}
          />
        </svg>
      )}
    </Box>
  );
}

export default Sparkline;
