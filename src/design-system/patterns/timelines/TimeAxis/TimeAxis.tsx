import { useTheme } from "@mui/material/styles";

import { formatDuration } from "../../../components/feedback";
import { paletteVar } from "../../../theme";
import { formatTick, isolateLabel, type TimeScale } from "./timeScale";

export type TimeAxisProps = {
  /** The scale it draws (`createTimeScale`); its width is the axis's. */
  scale: TimeScale;
  /** A vertical line at this time, drawn when it is inside the range. */
  now?: number | null;
  /** The now line's word ("Now"): drawn beside it, and the axis's accessible name. */
  nowLabel?: string;
  /** Default 28. */
  height?: number;
  /**
   * The language the ticks and the gaps' durations are worded in — a BCP 47
   * tag (`"en"`, `"he"`); a screen passes `i18n.language`. Required: the
   * design system reads no catalog.
   */
  locale: string;
  testId: string;
};

/** Fixed per-character width estimate for a tick label (10px font); jsdom cannot measure text. */
const TICK_CHAR_PX = 6;
/** Fixed per-character width estimate for the smaller gap / now labels. */
const SMALL_CHAR_PX = 5.4;

type LabelBox = { left: number; right: number };
type Anchor = "start" | "middle" | "end";
const boxOf = (x: number, anchor: Anchor, width: number): LabelBox =>
  anchor === "start" ? { left: x, right: x + width } : anchor === "end" ? { left: x - width, right: x } : { left: x - width / 2, right: x + width / 2 };
const touches = (a: LabelBox, b: LabelBox) => a.left < b.right && b.left < a.right;

/**
 * **The ruler over a timeline** — ticks and their labels, a break where the
 * scale compresses an idle gap (the gap's duration under the line) and a
 * "now" line, as SVG over a {@link TimeScale}. Time runs from the inline
 * start, so under RTL the axis is drawn mirrored. Labels are placed with a
 * fixed per-character width (jsdom measures no text): clamped inside the
 * axis, dropped when they would touch a kept neighbour or a gap break.
 * `aria-hidden` without a now label; with one, an image named by it.
 */
function TimeAxis({ scale, now = null, nowLabel, height = 28, locale, testId }: TimeAxisProps) {
  const theme = useTheme();
  const rtl = theme.direction === "rtl";
  const mx = (t: number) => (rtl ? scale.width - scale.x(t) : scale.x(t));
  const ticks = scale.ticks();
  const step = ticks.length > 1 ? Math.min(...ticks.slice(1).map((t, i) => t - ticks[i])) : 60_000;
  const tickColor = paletteVar(theme, "text.secondary");
  const dividerColor = paletteVar(theme, "divider");
  const nowColor = paletteVar(theme, "error.main");
  const showNow = now !== null && now >= scale.range.start && now <= scale.range.end;
  const labelled = showNow && nowLabel !== undefined;
  const lineY = height - 10;

  // Gap breaks in physical px, with the zone a tick label must keep out of.
  const gapZones = scale.gaps.map((gap) => {
    const a = mx(gap.start);
    const b = mx(gap.end);
    const left = Math.min(a, b);
    const right = Math.max(a, b);
    return { gap, left, right, zone: { left: left - 24, right: right + 24 }, label: formatDuration(gap.end - gap.start, locale) };
  });

  // Each tick's label placement: clamped inside the axis, then dropped when
  // it would touch a kept neighbour or the gap break's zone.
  type PlacedTick = { t: number; px: number; label: string; x: number; anchor: Anchor; box: LabelBox; kept: boolean };
  const placed: PlacedTick[] = ticks.map((t) => {
    const px = mx(t);
    const label = formatTick(t, step, locale);
    const w = label.length * TICK_CHAR_PX;
    let x = px;
    let anchor: Anchor = "middle";
    if (px - w / 2 < 0) {
      x = 0;
      anchor = "start";
    } else if (px + w / 2 > scale.width) {
      x = scale.width;
      anchor = "end";
    }
    return { t, px, label, x, anchor, box: boxOf(x, anchor, w), kept: true };
  });
  for (const tick of placed) {
    if (gapZones.some(({ zone }) => touches(tick.box, zone))) tick.kept = false;
  }
  // The first and last labels are kept first (they carry the range's
  // ends); middle labels are dropped when they would touch a kept one.
  const edgeTicks = placed.filter((tick) => tick.kept && (tick === placed[0] || tick === placed[placed.length - 1]));
  if (edgeTicks.length === 2 && touches(edgeTicks[0].box, edgeTicks[1].box)) edgeTicks[1].kept = false;
  const keptBoxes: LabelBox[] = placed.filter((tick) => tick.kept && edgeTicks.includes(tick)).map((tick) => tick.box);
  for (const tick of [...placed].sort((a, b) => a.box.left - b.box.left)) {
    if (!tick.kept || edgeTicks.includes(tick)) continue;
    if (keptBoxes.some((box) => tick.box.left < box.right + 2)) tick.kept = false;
    else keptBoxes.push(tick.box);
  }

  // The now label: centred first, then either side of its line, else hidden.
  let nowPlacement: { x: number; anchor: Anchor } | null = null;
  if (showNow && nowLabel !== undefined) {
    const px = mx(now);
    const w = nowLabel.length * SMALL_CHAR_PX;
    const obstacles: LabelBox[] = [
      ...placed.filter((tick) => tick.kept).map((tick) => tick.box),
      ...gapZones.map(({ left, right, label }) => ({ left: left + (right - left) / 2 - (label.length * SMALL_CHAR_PX) / 2, right: left + (right - left) / 2 + (label.length * SMALL_CHAR_PX) / 2 })),
    ];
    const candidates: { x: number; anchor: Anchor }[] = [
      { x: px, anchor: "middle" },
      { x: px - 4, anchor: "end" },
      { x: px + 4, anchor: "start" },
    ];
    for (const candidate of candidates) {
      const box = boxOf(candidate.x, candidate.anchor, w);
      if (box.left < 0 || box.right > scale.width) continue;
      if (obstacles.some((obstacle) => touches(box, obstacle))) continue;
      nowPlacement = candidate;
      break;
    }
  }

  return (
    <svg
      data-testid={testId}
      width={scale.width}
      height={height}
      viewBox={`0 0 ${scale.width} ${height}`}
      role={labelled ? "img" : undefined}
      aria-label={labelled ? nowLabel : undefined}
      aria-hidden={labelled ? undefined : true}
      style={{ display: "block", flexShrink: 0 }}
    >
      <line data-testid={`${testId}-line`} x1={0} x2={scale.width} y1={lineY} y2={lineY} style={{ stroke: dividerColor }} strokeWidth={1} />
      {placed.map(({ t, px, label, x, anchor, kept }) => (
        <g key={t} data-testid={`${testId}-tick-${t}`}>
          <line x1={px} x2={px} y1={lineY - 4} y2={lineY} style={{ stroke: dividerColor }} strokeWidth={1} />
          {kept && (
            <text data-testid={`${testId}-tick-label-${t}`} x={x} y={height - 16} textAnchor={anchor} fontSize={10} style={{ fill: tickColor }}>
              {isolateLabel(label, rtl)}
            </text>
          )}
        </g>
      ))}
      {gapZones.map(({ gap, left, right, label }) => {
        const centre = left + (right - left) / 2;
        return (
          <g key={`${gap.start}-${gap.end}`} data-testid={`${testId}-gap-${gap.start}`}>
            <text x={centre} y={lineY - 2} textAnchor="middle" fontSize={9} style={{ fill: tickColor }}>
              {"⋯"}
            </text>
            <text data-testid={`${testId}-gap-label-${gap.start}`} x={centre} y={height - 1} textAnchor="middle" fontSize={8} style={{ fill: tickColor }}>
              {isolateLabel(label, rtl)}
            </text>
          </g>
        );
      })}
      {showNow && (
        <g data-testid={`${testId}-now`}>
          <line x1={mx(now)} x2={mx(now)} y1={0} y2={height} style={{ stroke: nowColor }} strokeWidth={2} />
          {nowLabel !== undefined && nowPlacement !== null && (
            <text data-testid={`${testId}-now-label`} x={nowPlacement.x} y={height - 16} textAnchor={nowPlacement.anchor} fontSize={9} style={{ fill: nowColor }}>
              {isolateLabel(nowLabel, rtl)}
            </text>
          )}
        </g>
      )}
    </svg>
  );
}

export default TimeAxis;
