import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";

/** The start pane and its separator's accessible name ("Resize the list") — or neither: `middle | end`. */
type StartPane = { start: ReactNode; startSeparatorLabel: string } | { start?: undefined; startSeparatorLabel?: undefined };

export type SplitPanesProps = StartPane & {
  /** The pane that takes the room left over. */
  middle: ReactNode;
  /** Absent, two panes: `start | middle`. */
  end?: ReactNode;
  /** The start pane's first width, in px (280). */
  startWidth?: number;
  /** The end pane's first width, in px (380). */
  endWidth?: number;
  /** No pane — the middle one included — is narrower than this, in px (160). */
  minWidth?: number;
  /**
   * A side pane is never wider than this, in px. Absent, it may grow until
   * the middle pane is at `minWidth`; either way it never passes the
   * container, which is measured.
   */
  maxWidth?: number;
  /** The end separator's accessible name, used when there is an `end`. */
  endSeparatorLabel: string;
  /** The end pane at this width, in px, with no separator (a rail); its own width comes back once unset. */
  endFixedWidth?: number;
  /** Remember the widths in `localStorage` under this key. */
  storageKey?: string;
  /** The root; `-start`, `-middle`, `-end` (the panes), `-start-separator`, `-end-separator`. */
  testId: string;
};

type Side = "start" | "end";
type Widths = Record<Side, number>;

/** A separator's thickness, in px. */
const SEPARATOR = 8;
/** An arrow key's step, and Shift's, in px. */
const STEP = 16;
const BIG_STEP = 64;

const readStored = (storageKey: string | undefined): Partial<Widths> => {
  if (storageKey === undefined) return {};
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw === null) return {};
    const parsed = JSON.parse(raw) as Partial<Widths>;
    return {
      start: typeof parsed.start === "number" ? parsed.start : undefined,
      end: typeof parsed.end === "number" ? parsed.end : undefined,
    };
  } catch {
    return {};
  }
};

/**
 * **Resizable panes**: `start | middle | end` (two panes without `end`),
 * split by separators the reader drags or moves from the keyboard — the
 * arrows (16 px, 64 px with Shift), Home (the narrowest) and End (the widest).
 * A separator is a focusable `separator` that reports its pane's width in px
 * with its bounds (`aria-valuemin`, and `aria-valuemax` once the container is
 * measured or `maxWidth` set), so a pane can never be pushed past the
 * container. Logical layout: `start` is on the right in RTL and the arrows
 * follow the side they point to. Widths persist under `storageKey`.
 */
function SplitPanes({
  start,
  middle,
  end,
  startWidth = 280,
  endWidth = 380,
  minWidth = 160,
  maxWidth,
  startSeparatorLabel,
  endSeparatorLabel,
  endFixedWidth,
  storageKey,
  testId,
}: SplitPanesProps) {
  const theme = useTheme();
  const rtl = theme.direction === "rtl";
  const hasStart = start !== undefined;
  const hasEnd = end !== undefined;
  const endFixed = hasEnd && endFixedWidth !== undefined;
  const endResizable = hasEnd && !endFixed;
  const rootRef = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  const [widths, setWidths] = useState<Widths>(() => {
    const stored = readStored(storageKey);
    return { start: Math.max(minWidth, stored.start ?? startWidth), end: Math.max(minWidth, stored.end ?? endWidth) };
  });
  const dragRef = useRef<{ side: Side; x: number; width: number; pointerId: number } | null>(null);

  // The container's width bounds the panes: measured on mount and whenever it changes.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (root === null) return;
    const measure = () => setRoom(root.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (storageKey === undefined) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(widths));
    } catch {
      // Storage unavailable (private mode, quota): the panes still work.
    }
  }, [storageKey, widths]);

  // What the side panes may take: the container less the separators and a middle at its minimum.
  const separators = ((hasStart ? 1 : 0) + (endResizable ? 1 : 0)) * SEPARATOR;
  const free = room > 0 ? room - separators - minWidth - (endFixed ? endFixedWidth : 0) : Number.POSITIVE_INFINITY;
  const cap = (value: number) => Math.min(value, maxWidth ?? Number.POSITIVE_INFINITY);
  // The start pane is served first; the end pane takes what is left of the room.
  const shownStart = hasStart ? Math.max(minWidth, Math.min(cap(widths.start), free - (endResizable ? minWidth : 0))) : 0;
  const shownEnd = Math.max(minWidth, Math.min(cap(widths.end), free - shownStart));
  const shown: Widths = { start: shownStart, end: shownEnd };
  const maxOf = (side: Side) => Math.max(minWidth, cap(side === "start" ? free - (endResizable ? shownEnd : 0) : free - shownStart));

  const set = (side: Side, value: number) => {
    const next = Math.round(Math.min(maxOf(side), Math.max(minWidth, value)));
    setWidths((prev) => ({ ...prev, [side]: next }));
  };

  // LTR: start is on the left (rightwards widens it), end on the right (rightwards narrows it); RTL flips both.
  const factor = (side: Side) => (side === "start" ? 1 : -1) * (rtl ? -1 : 1);

  const handleKeyDown = (side: Side) => (event: KeyboardEvent) => {
    if (event.key === "Home") set(side, minWidth);
    else if (event.key === "End") set(side, maxOf(side));
    else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      const delta = (event.shiftKey ? BIG_STEP : STEP) * (event.key === "ArrowRight" ? 1 : -1);
      set(side, shown[side] + factor(side) * delta);
    } else return;
    event.preventDefault();
  };

  const handlePointerDown = (side: Side) => (event: PointerEvent<HTMLDivElement>) => {
    dragRef.current = { side, x: event.clientX, width: shown[side], pointerId: event.pointerId };
    if (typeof event.currentTarget.setPointerCapture === "function") event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag === null || drag.pointerId !== event.pointerId) return;
    set(drag.side, drag.width + factor(drag.side) * (event.clientX - drag.x));
  };

  // Up, cancelled (a touch the browser took for a scroll) or the capture lost: the drag is over.
  const handlePointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (typeof event.currentTarget.hasPointerCapture === "function" && event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const bounded = room > 0 || maxWidth !== undefined;
  const separator = (side: Side, label: string) => (
    <Box
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={shown[side]}
      aria-valuemin={minWidth}
      aria-valuemax={bounded ? maxOf(side) : undefined}
      tabIndex={0}
      data-testid={`${testId}-${side}-separator`}
      onKeyDown={handleKeyDown(side)}
      onPointerDown={handlePointerDown(side)}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onLostPointerCapture={handlePointerEnd}
      sx={(t) => ({
        flex: "none",
        width: SEPARATOR,
        alignSelf: "stretch",
        cursor: "col-resize",
        touchAction: "none",
        bgcolor: "divider",
        "&:hover": { bgcolor: "action.hover" },
        "&:focus-visible": { ...t.mixins.focusRing },
      })}
    />
  );

  return (
    <Box ref={rootRef} data-testid={testId} sx={{ display: "flex", width: "100%", height: "100%", minHeight: 0, overflow: "hidden" }}>
      {hasStart && (
        <>
          <Box data-testid={`${testId}-start`} sx={{ width: shown.start, flex: "none", minWidth, overflow: "auto" }}>
            {start}
          </Box>
          {separator("start", startSeparatorLabel ?? "")}
        </>
      )}
      <Box data-testid={`${testId}-middle`} sx={{ flex: "1 1 auto", minWidth, overflow: "auto" }}>
        {middle}
      </Box>
      {hasEnd && (
        <>
          {endResizable && separator("end", endSeparatorLabel)}
          <Box
            data-testid={`${testId}-end`}
            sx={{ width: endFixed ? endFixedWidth : shown.end, flex: "none", minWidth: endFixed ? endFixedWidth : minWidth, overflow: "auto" }}
          >
            {end}
          </Box>
        </>
      )}
    </Box>
  );
}

export default SplitPanes;
