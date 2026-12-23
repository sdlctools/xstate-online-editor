import { useCallback, useLayoutEffect, useRef, useState } from "react";

import {
  GRAPH_CLICK_SLOP_PX,
  GRAPH_WHEEL_ZOOM,
  clampZoom,
  scaleOf,
  stepZoom,
  zoomScrollAt,
  type GraphZoomLevel,
} from "./graphZoom";

type Size = { width: number; height: number };
/** The room left around what `reveal` brings into view. */
const REVEAL_ROOM_PX = 24;
const NONE: Size = { width: 0, height: 0 };
/** An element's layout size, its borders and scrollbars included. */
const sizeOf = (el: HTMLElement): Size => ({ width: el.offsetWidth, height: el.offsetHeight });
const keepIfSame = (next: Size) => (current: Size) => (current.width === next.width && current.height === next.height ? current : next);

/**
 * Measure an element now and as it resizes (a `ResizeObserver`, where there is one), through a callback ref: `read`
 * takes the size wanted from it. The ref's cleanup (React 19) stops the observer.
 */
const measuredBy = (read: (el: HTMLElement) => Size, set: (update: (current: Size) => Size) => void) => (el: HTMLElement) => {
  const measure = () => set(keepIfSame(read(el)));
  measure();
  if (typeof ResizeObserver === "undefined") return () => {};
  const observer = new ResizeObserver(measure);
  observer.observe(el);
  return () => observer.disconnect();
};

/**
 * **The Graph tab's zoom viewport, as behaviour**: the scroll container and the scaled content inside it (bound by the
 * callback refs `bindViewport` and `bindContent`), measured as they resize; the scale (`k`) the level stands for
 * there; and every way of changing it — the toolbar's actions, Ctrl/⌘ + wheel about the pointer, `+` / `-` / `0`
 * from the keyboard — and a mouse drag that pans. The arithmetic is `graphZoom.ts`'s; `GraphTab.tsx` draws the toolbar
 * and the viewport, which needs nothing but its ref: every listener of its own is native, bound with it.
 *
 * - **The wheel**: Ctrl/⌘ + wheel zooms about the pointer (the scroll moved so the point under it stays put, applied
 *   once the new size is laid out); a plain wheel, and `shift` + wheel, scroll as the browser does. A native listener,
 *   not React's `onWheel`: only a non-passive listener may `preventDefault`, which keeps the browser from zooming the
 *   page.
 * - **A drag pans** (a mouse's; a touch scrolls the viewport natively): only once the pointer has travelled
 *   `GRAPH_CLICK_SLOP_PX`, so a press on an event's label still clicks it — the Map's rule; the click at the end of a
 *   drag is swallowed before it reaches a label.
 * - **`"fit"`** follows the sizes: the diagram and the pane are measured (layout sizes, which the transform does not
 *   change), and the scale recomputed as either changes. Any other zoom leaves it.
 */
export function useGraphZoom(level: GraphZoomLevel, onLevel: (next: GraphZoomLevel) => void) {
  const [contentSize, setContentSize] = useState<Size>(NONE);
  const [paneSize, setPaneSize] = useState<Size>(NONE);
  /** The pane's width whether or not a scrollbar takes some of it. */
  const [paneWidth, setPaneWidth] = useState(0);
  const viewport = useRef<HTMLDivElement | null>(null);
  const content = useRef<HTMLDivElement | null>(null);
  const k = scaleOf(level, contentSize, paneSize);

  /*
    A scroll to apply once the scale it was computed for is laid out — the point under the pointer (or the pane's
    middle) kept still. Chained from one wheel event to the next before React renders, so a fast wheel zooms from where
    the last one left off.
  */
  const pending = useRef<{ left: number; top: number; k: number } | null>(null);
  /** What the last render saw, for the handlers (the wheel's listener outlives renders). */
  const latest = useRef({ k, level, onLevel });
  useLayoutEffect(() => {
    latest.current = { k, level, onLevel };
    const target = pending.current;
    const box = viewport.current;
    if (target === null || box === null || target.k !== k) return;
    pending.current = null;
    box.scrollLeft = target.left;
    box.scrollTop = target.top;
  });

  /** Zoom to `next`, keeping the viewport's point `px`, `py` still (its middle when not given). */
  const zoomTo = useCallback((next: number, px?: number, py?: number) => {
    const box = viewport.current;
    const { k: now, level: at, onLevel: set } = latest.current;
    const from = pending.current ?? { left: box?.scrollLeft ?? 0, top: box?.scrollTop ?? 0, k: now };
    const to = clampZoom(next);
    if (to === from.k && at !== "fit") return;
    const x = px ?? (box?.clientWidth ?? 0) / 2;
    const y = py ?? (box?.clientHeight ?? 0) / 2;
    pending.current = { ...zoomScrollAt(from, from.k, to, x, y), k: to };
    set(to);
  }, []);
  const stepBy = useCallback((direction: 1 | -1) => zoomTo(stepZoom(pending.current?.k ?? latest.current.k, direction)), [zoomTo]);

  const zoomIn = () => stepBy(1);
  const zoomOut = () => stepBy(-1);
  const reset = () => zoomTo(1);
  /** Fit, a toggle as the statechart's fit switch was: on, the whole diagram follows the pane; off, its own size. */
  const toggleFit = () => {
    if (level === "fit") {
      zoomTo(1);
      return;
    }
    pending.current = null;
    onLevel("fit");
    viewport.current?.scrollTo?.(0, 0);
  };

  /*
    Scroll the viewport — it alone, not the page — as little as brings `el` (in the diagram) into view, with some room.
    In two steps: the diagram may just have been laid out anew (a view that wraps), so it is measured first, and the
    scroll made once the box around it has that size.
  */
  const [revealed, setRevealed] = useState<{ el: HTMLElement } | null>(null);
  const reveal = useCallback((el: HTMLElement) => {
    if (content.current !== null) setContentSize(keepIfSame(sizeOf(content.current)));
    setRevealed({ el });
  }, []);
  useLayoutEffect(() => {
    const box = viewport.current;
    if (box === null || revealed === null) return;
    const pane = box.getBoundingClientRect();
    const at = revealed.el.getBoundingClientRect();
    const by = (start: number, end: number, from: number, size: number) =>
      start < from || end - start > size ? start - from : end > from + size ? end - from - size : 0;
    box.scrollLeft += by(at.left - REVEAL_ROOM_PX, at.right + REVEAL_ROOM_PX, pane.left, box.clientWidth);
    box.scrollTop += by(at.top - REVEAL_ROOM_PX, at.bottom + REVEAL_ROOM_PX, pane.top, box.clientHeight);
  }, [revealed]);

  const bindContent = useCallback(
    (el: HTMLDivElement | null) => {
      content.current = el;
      return el === null ? undefined : measuredBy(sizeOf, setContentSize)(el);
    },
    [],
  );

  const [dragging, setDragging] = useState(false);
  /*
    The viewport's own listeners, native and bound with it (its callback ref; React 19 runs the cleanup it returns):
    what they read goes through refs, so they never go stale between renders.
  */
  const bindViewport = useCallback(
    (el: HTMLDivElement | null) => {
      if (el === null) return;
      viewport.current = el;
      // The client area: the pane less its scrollbars.
      const stopMeasuring = measuredBy((e) => {
        setPaneWidth(e.offsetWidth);
        return { width: e.clientWidth, height: e.clientHeight };
      }, setPaneSize)(el);

      const onWheel = (event: WheelEvent) => {
        if (!event.ctrlKey && !event.metaKey) return;
        event.preventDefault();
        const rect = el.getBoundingClientRect();
        zoomTo((pending.current?.k ?? latest.current.k) * Math.exp(-event.deltaY * GRAPH_WHEEL_ZOOM), event.clientX - rect.left, event.clientY - rect.top);
      };

      const onKeyDown = (event: KeyboardEvent) => {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        const act = { "+": () => stepBy(1), "=": () => stepBy(1), "-": () => stepBy(-1), _: () => stepBy(-1), "0": () => zoomTo(1) }[event.key];
        if (act === undefined) return;
        event.preventDefault();
        act();
      };

      /*
        A drag pans: where the pointer went down and the scroll it started from. It becomes a drag — the pointer
        captured — once it has travelled the slop; until then a release is a click.
      */
      let drag: { x: number; y: number; left: number; top: number } | null = null;
      let moved = false;
      const onPointerDown = (event: PointerEvent) => {
        moved = false;
        if (event.button !== 0 || event.pointerType !== "mouse") return;
        // A press on the viewport's own scrollbars is theirs: outside its client area.
        const rect = el.getBoundingClientRect();
        if (el.clientWidth > 0 && event.clientX - rect.left - el.clientLeft >= el.clientWidth) return;
        if (el.clientHeight > 0 && event.clientY - rect.top - el.clientTop >= el.clientHeight) return;
        drag = { x: event.clientX, y: event.clientY, left: el.scrollLeft, top: el.scrollTop };
      };
      const onPointerMove = (event: PointerEvent) => {
        if (drag === null) return;
        if (!moved) {
          if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < GRAPH_CLICK_SLOP_PX) return;
          moved = true;
          el.setPointerCapture?.(event.pointerId);
          setDragging(true);
        }
        el.scrollLeft = drag.left - (event.clientX - drag.x);
        el.scrollTop = drag.top - (event.clientY - drag.y);
      };
      const endDrag = () => {
        drag = null;
        setDragging(false);
      };
      /** The click that ends a drag reaches no label. */
      const onClick = (event: MouseEvent) => {
        if (!moved) return;
        moved = false;
        event.stopPropagation();
        event.preventDefault();
      };

      const listeners: [string, EventListener, AddEventListenerOptions | boolean][] = [
        ["wheel", onWheel as EventListener, { passive: false }],
        ["keydown", onKeyDown as EventListener, false],
        ["pointerdown", onPointerDown as EventListener, false],
        ["pointermove", onPointerMove as EventListener, false],
        ["pointerup", endDrag, false],
        ["pointercancel", endDrag, false],
        ["click", onClick as EventListener, true],
      ];
      for (const [type, listener, options] of listeners) el.addEventListener(type, listener, options);
      return () => {
        stopMeasuring();
        for (const [type, listener, options] of listeners) el.removeEventListener(type, listener, options);
        if (viewport.current === el) viewport.current = null;
      };
    },
    [zoomTo, stepBy],
  );

  return {
    bindViewport,
    bindContent,
    contentSize,
    paneWidth,
    k,
    zoomIn,
    zoomOut,
    reset,
    toggleFit,
    reveal,
    dragging,
  };
}
