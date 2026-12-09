/**
 * **A time scale that compresses idle gaps** — pure: a range of epoch
 * milliseconds onto a width in px, each gap given one fixed `gapWidth` and
 * the rest shared in proportion to time; nice ticks that never land in a gap;
 * the gaps themselves found from a set of busy intervals.
 */

/** A stretch of time, epoch ms. */
export type TimeInterval = { start: number; end: number };

const NICE_STEPS_MS: readonly number[] = [
  1_000, 5_000, 10_000, 15_000, 30_000, 60_000, 300_000, 600_000, 900_000, 1_800_000, 3_600_000, 10_800_000, 21_600_000,
  43_200_000, 86_400_000,
];

const clip = (iv: TimeInterval, range: TimeInterval): TimeInterval | null => {
  const start = Math.max(iv.start, range.start);
  const end = Math.min(iv.end, range.end);
  return end > start ? { start, end } : null;
};

const mergeIntervals = (intervals: readonly TimeInterval[]): TimeInterval[] => {
  const sorted = [...intervals].filter((iv) => iv.end > iv.start).sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: TimeInterval[] = [];
  for (const iv of sorted) {
    const last = merged[merged.length - 1];
    if (last !== undefined && iv.start <= last.end) {
      if (iv.end > last.end) last.end = iv.end;
    } else merged.push({ ...iv });
  }
  return merged;
};

/** Idle stretches longer than `minGapMs` where no interval is active (merged, sorted). */
export function findIdleGaps(intervals: readonly TimeInterval[], range: TimeInterval, minGapMs: number): TimeInterval[] {
  if (range.end <= range.start) return [];
  const clipped = intervals.map((iv) => clip(iv, range)).filter((iv): iv is TimeInterval => iv !== null);
  const merged = mergeIntervals(clipped);
  const gaps: TimeInterval[] = [];
  let cursor = range.start;
  for (const iv of merged) {
    if (iv.start - cursor > minGapMs) gaps.push({ start: cursor, end: iv.start });
    if (iv.end > cursor) cursor = iv.end;
  }
  if (range.end - cursor > minGapMs) gaps.push({ start: cursor, end: range.end });
  return gaps;
}

export type TimeScale = {
  range: TimeInterval;
  width: number;
  gaps: readonly TimeInterval[];
  x(t: number): number;
  invert(px: number): number;
  ticks(target?: number): number[];
};

export function createTimeScale(opts: {
  range: TimeInterval;
  width: number;
  gaps?: readonly TimeInterval[];
  gapWidth?: number;
}): TimeScale {
  const range = { ...opts.range };
  const width = Math.max(0, opts.width);
  const gapWidth = opts.gapWidth ?? 28;
  const clipped = (opts.gaps ?? []).map((g) => clip(g, range)).filter((g): g is TimeInterval => g !== null);
  const gaps = mergeIntervals(clipped);

  type Segment = { kind: "time" | "gap"; start: number; end: number; pxStart: number; pxSize: number };
  const rawSegments: { kind: "time" | "gap"; start: number; end: number }[] = [];
  let cursor = range.start;
  for (const gap of gaps) {
    if (gap.start > cursor) rawSegments.push({ kind: "time", start: cursor, end: gap.start });
    rawSegments.push({ kind: "gap", start: gap.start, end: gap.end });
    cursor = gap.end;
  }
  if (range.end > cursor) rawSegments.push({ kind: "time", start: cursor, end: range.end });
  if (rawSegments.length === 0) rawSegments.push({ kind: "time", start: range.start, end: range.end });

  const visibleDuration = rawSegments.filter((s) => s.kind === "time").reduce((sum, s) => sum + (s.end - s.start), 0);
  const timeWidth = Math.max(0, width - gaps.length * gapWidth);
  const segments: Segment[] = [];
  let px = 0;
  for (const seg of rawSegments) {
    const pxSize =
      seg.kind === "gap" ? gapWidth : visibleDuration > 0 ? ((seg.end - seg.start) / visibleDuration) * timeWidth : 0;
    segments.push({ ...seg, pxStart: px, pxSize });
    px += pxSize;
  }

  const x = (t: number): number => {
    if (segments.length === 0 || width === 0) return 0;
    const clamped = Math.min(Math.max(t, range.start), range.end);
    for (const seg of segments) {
      const isLast = seg === segments[segments.length - 1];
      if (clamped >= seg.start && (clamped < seg.end || (isLast && clamped <= seg.end))) {
        const span = seg.end - seg.start;
        return span > 0 ? seg.pxStart + ((clamped - seg.start) / span) * seg.pxSize : seg.pxStart;
      }
    }
    return width;
  };

  const invert = (pxValue: number): number => {
    if (segments.length === 0) return range.start;
    const clamped = Math.min(Math.max(pxValue, 0), width);
    for (const seg of segments) {
      const isLast = seg === segments[segments.length - 1];
      if (clamped >= seg.pxStart && (clamped < seg.pxStart + seg.pxSize || (isLast && clamped <= seg.pxStart + seg.pxSize))) {
        if (seg.pxSize <= 0) return seg.start;
        return seg.start + ((clamped - seg.pxStart) / seg.pxSize) * (seg.end - seg.start);
      }
    }
    return range.end;
  };

  const ticks = (target = 6): number[] => {
    if (visibleDuration <= 0) return [];
    const safeTarget = Math.max(1, target);
    const ideal = visibleDuration / safeTarget;
    const step = NICE_STEPS_MS.find((s) => s >= ideal) ?? NICE_STEPS_MS[NICE_STEPS_MS.length - 1];
    const out: number[] = [];
    for (const seg of segments) {
      if (seg.kind !== "time") continue;
      // Hour and day steps align to local time, not UTC: in a
      // non-whole-hour zone the local hour starts off the UTC hour.
      const off = step >= 3_600_000 ? -new Date(seg.start).getTimezoneOffset() * 60_000 : 0;
      const first = Math.ceil((seg.start + off) / step) * step - off;
      for (let t = first; t <= seg.end; t += step) {
        if (t >= range.start && t <= range.end && out[out.length - 1] !== t) out.push(t);
      }
    }
    return out;
  };

  return { range, width, gaps, x, invert, ticks };
}

type TickPrecision = "second" | "minute" | "day";

const TICK_OPTIONS: Record<TickPrecision, Intl.DateTimeFormatOptions> = {
  second: { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" },
  minute: { hour: "2-digit", minute: "2-digit", hourCycle: "h23" },
  day: { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" },
};

const tickFormats = new Map<string, Intl.DateTimeFormat>();

/**
 * **A tick's label**, in local time and `locale`'s own words and order (a
 * BCP 47 tag the screen passes: `i18n.language`): the time with seconds under
 * a minute's step (`09:05:07`), without under a day's (`09:05`), and the day
 * and short month before it at a day or more (`Nov 18, 09:05`,
 * `18 בנוב׳, 09:05`). Always 24 h, so the labels stay short. The formatters
 * are cached per language and precision.
 */
export function formatTick(t: number, stepMs: number, locale: string): string {
  const precision: TickPrecision = stepMs >= 86_400_000 ? "day" : stepMs >= 60_000 ? "minute" : "second";
  const key = `${locale}|${precision}`;
  let format = tickFormats.get(key);
  if (format === undefined) {
    format = new Intl.DateTimeFormat(locale, TICK_OPTIONS[precision]);
    tickFormats.set(key, format);
  }
  return format.format(t);
}

/**
 * **A label for SVG text, in its own direction**: under RTL it is wrapped in
 * a first-strong isolate (U+2068 … U+2069), so a Hebrew label (`18 דק׳ 0
 * שנ׳`) is ordered right to left inside the axis's left-to-right SVG while an
 * English one or a bare time stays as it is. SVG text takes no `dir="auto"`;
 * the anchors stay physical, since the isolate changes no outer direction.
 */
export const isolateLabel = (label: string, rtl: boolean): string => (rtl ? `⁨${label}⁩` : label);
