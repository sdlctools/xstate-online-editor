import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import AbcRoundedIcon from "@mui/icons-material/AbcRounded";
import BoltRoundedIcon from "@mui/icons-material/BoltRounded";
import FitScreenRoundedIcon from "@mui/icons-material/FitScreenRounded";
import FullscreenRoundedIcon from "@mui/icons-material/FullscreenRounded";
import MyLocationRoundedIcon from "@mui/icons-material/MyLocationRounded";
import ZoomInRoundedIcon from "@mui/icons-material/ZoomInRounded";
import ZoomOutRoundedIcon from "@mui/icons-material/ZoomOutRounded";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { SxProps, Theme } from "@mui/material/styles";
import { useTranslation } from "react-i18next";

import { FullScreenDialog } from "../../../design-system/components/dialogs";
import { ActionBar, IconAction } from "../../../design-system/components/toolbars";
import { ForceLTR, MONOSPACE_FONT_FAMILY, paletteVar } from "../../../design-system/theme";
import type { Chart } from "../playground/chartModel";
import {
  MAP_DX,
  MAP_EDGE_LABEL_CHARS,
  MAP_EDGE_LABEL_FONT,
  MAP_EDGE_LABEL_MIN_K,
  MAP_INITIAL_K,
  MAP_LABEL_CHARS,
  MAP_LABEL_FONT,
  MAP_LABEL_MIN_K,
  centerView,
  clip,
  fitView,
  mapDots,
  mapEdgePaths,
  mapLabelsIn,
  mapLayoutOf,
  mapLinkLabelsIn,
  mapLinkPaths,
  mapPathIds,
  mapPixel,
  mapSize,
  visibleRect,
  zoomViewAt,
  type MapLayout,
  type MapView,
} from "./machineMap";
import { edgeText, eventLeadingTo, linkTexts, type MachineLink, type MachineTree, type MachineTreeNode } from "./machineTree";

/**
 * **The machine map** — the chess app's tree map (`chessapp-analyze-v1/src/views/explorer/TreeMap.tsx`) drawing a
 * machine instead of a game: the tree is `machineTree.ts`'s (the main path along the top row, substates and branches
 * dropping below), the layout `machineMap.ts`'s. Everything the screen knows — the machine's chart, which states are
 * active, which were visited, what the actor can take — comes in as a prop.
 *
 * ## One viewport, in the tab and full screen
 *
 * The drawing is shown through one interactive viewport ({@link MapViewport}), rendered twice from the same memoised
 * path strings: filling the tab, and in a `FullScreenDialog` opened from it. Both behave alike:
 *
 * - the **wheel zooms about the pointer** and a **drag pans** (`zoomViewAt`, tested), with buttons to zoom, fit the
 *   whole machine and go back to the current state;
 * - they open at a readable scale (`MAP_INITIAL_K`) centred on the current state, and **follow** it: when the machine
 *   moves the marker out of view, the view re-centres on it, keeping its zoom;
 * - two toggles, each on by default and each one setting for both viewports, independent of each other: **Show the
 *   labels** writes each state's name above its dot (not below `MAP_LABEL_MIN_K`); **Show the events** writes every
 *   drawn edge's event (not below `MAP_EDGE_LABEL_MIN_K`) — a tree edge's under the line into its state
 *   (`edgeText`), a dashed arc's at its apex, above it or below as it bows (`mapLinkLabelAt`; one per pair of states,
 *   `linkTexts`). Under either scale, while its toggle is on, the hint says to zoom in. Only what is on screen is
 *   written (`mapLabelsIn` for the dots, `mapLinkLabelsIn` for the arcs), up to a cap;
 * - a written state is a **button**: when the actor can take an event that leads there from an active state
 *   (`eventLeadingTo`), it sends it; otherwise it centres the view on the state. A drag that starts on a label still
 *   pans: the pointer is captured, and the click refused, only once it has travelled a few pixels.
 *
 * ## What is drawn
 *
 * Every state is a dot: hollow when never visited, filled in the calm text colour once visited in this session's log,
 * in the primary colour while active, a final state's ring wider. The tree's lines are solid; every other transition
 * (a return, a skip ahead, a cycle) is a faint dashed arc — up when it runs forward, down when it runs back — as is the
 * line to a state nothing reaches. The events are small monospace text with a halo in the paper colour, cut at
 * `MAP_EDGE_LABEL_CHARS` (the whole one in its title); they are not buttons. The way from the root to the current state is highlighted, its dots ringed in the
 * primary colour, with a marker on each current state (one per region of a parallel state). Lines keep their width at
 * every scale (`non-scaling-stroke`); dots and labels scale with the drawing. The drawing is a diagram: it stays left
 * to right under Hebrew (`ForceLTR`).
 */

/** The drawing's look, for every `<svg>` it is drawn in: the theme's colours. */
const drawingSx = (theme: Theme) => {
  const c = (key: string) => paletteVar(theme, key);
  return {
    display: "block",
    fill: "none",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "& .map-tree": { stroke: c("text.secondary") },
    "& .map-link": { stroke: c("text.disabled") },
    "& .map-trail": { stroke: c("primary.main") },
    "& .map-ring": { stroke: c("text.secondary") },
    "& .map-plain": { stroke: c("background.paper") },
    "& .map-visited": { stroke: c("text.secondary") },
    "& .map-active": { stroke: c("primary.main") },
    "& .map-label": {
      fill: c("text.primary"),
      // A halo in the paper colour, painted under the glyphs, so a label stays legible where it crosses a line.
      stroke: c("background.paper"),
      strokeWidth: 1,
      paintOrder: "stroke",
    },
    "& .map-label-active": { fill: c("primary.main"), fontWeight: 700 },
    "& .map-label-live": { fill: c("primary.main"), textDecoration: "underline" },
    "& .map-edge-label": { fill: c("text.secondary"), stroke: c("background.paper"), strokeWidth: 0.8, paintOrder: "stroke" },
    "& .map-hit": { cursor: "pointer", outline: "none" },
    "& .map-hit:hover .map-label": { fill: c("primary.main") },
    "& .map-hit:focus-visible .map-target": { stroke: c("primary.main"), strokeWidth: 0.8 },
    "& .map-here": { fill: c("primary.main"), stroke: c("background.paper") },
  };
};

/** How far a pointer may travel and still be a click rather than a drag. */
const CLICK_SLOP_PX = 4;
/** How close to the viewport's edge the marker may come before the view follows it. */
const FOLLOW_EDGE_PX = 24;
/** How much one wheel notch zooms. */
const WHEEL_ZOOM = 0.0015;
/** How much a zoom button zooms. */
const BUTTON_ZOOM = 1.25;
/** The full-screen toolbar's height, for the view before the dialog is measured. */
const TOOLBAR_ESTIMATE_PX = 64;

type Size = { width: number; height: number };

type Drawing = {
  layout: MapLayout<MachineTreeNode>;
  /** The states on the way to the current one, and the active ones. */
  trailIds: ReadonlySet<string>;
  active: ReadonlySet<string>;
  paths: {
    tree: string;
    links: string;
    trail: string;
    trailDots: string;
    rings: string;
    finalRings: string;
    plain: string;
    visited: string;
    active: string;
  };
  /** The current states' places (each region's, under a parallel state); the first is what the view follows. */
  here: { id: string; px: number; py: number }[];
  width: number;
  height: number;
  /** The event a label sends, or `null` when it only centres. */
  eventFor: (id: string) => string | null;
  /** The dashed arcs to write an event on: one per pair of states, with its text (`linkTexts`). */
  linkLabels: readonly (MachineLink & { text: string })[];
};

/** The drawing itself — the same layers in every viewport. */
function MapLayers({ testId, drawing }: { testId: string; drawing: Drawing }) {
  const { t } = useTranslation();
  const { paths, here } = drawing;
  return (
    <>
      {/* Lines keep their width at any scale; the dots scale with the drawing. */}
      <path className="map-link" d={paths.links} strokeWidth={1} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" data-testid={`${testId}-links`} />
      <path className="map-tree" d={paths.tree} strokeWidth={1.5} vectorEffect="non-scaling-stroke" data-testid={`${testId}-lines`} />
      <path className="map-trail" d={paths.trail} strokeWidth={3} vectorEffect="non-scaling-stroke" data-testid={`${testId}-trail`} />
      {/* The way to the current state: a primary ring, under the dots it rings. */}
      <path className="map-trail" d={paths.trailDots} strokeWidth={8} />
      {/* Each dot: a ring (wider for a final state), then its status's fill over it. */}
      <path className="map-ring" d={paths.rings} strokeWidth={5.5} />
      <path className="map-ring" d={paths.finalRings} strokeWidth={7.5} />
      <path className="map-plain" d={paths.plain} strokeWidth={3.5} data-testid={`${testId}-plain`} />
      <path className="map-visited" d={paths.visited} strokeWidth={3.5} data-testid={`${testId}-visited`} />
      <path className="map-active" d={paths.active} strokeWidth={4} data-testid={`${testId}-active`} />
      {here.map((point, i) => (
        <circle
          key={point.id}
          className="map-here"
          cx={point.px}
          cy={point.py}
          r={2.5}
          strokeWidth={1}
          data-testid={i === 0 ? `${testId}-here` : `${testId}-here-${i}`}
          data-state-id={point.id}
        >
          <title>{t("machines.map.here")}</title>
        </circle>
      ))}
    </>
  );
}

/**
 * A box's size, as a `ResizeObserver` reports it — the fallback until it does, and where there is none (jsdom). A
 * hidden box reports nothing and keeps the size it had.
 */
const useBoxSize = (fallback: () => Size) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState<Size>(fallback);
  useEffect(() => {
    const box = ref.current;
    if (box === null || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width <= 0 || height <= 0) return;
      setSize((current) => (current.width === width && current.height === height ? current : { width, height }));
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  return { ref, size };
};

export type MachineMapProps = {
  testId: string;
  /** The machine's chart (what the events lead to) and its tree (`machineTreeOf`). */
  chart: Chart;
  tree: MachineTree;
  /** The active states' ids (`activeIds`: the root and every ancestor included). */
  active: ReadonlySet<string>;
  /** The states seen in this session's log. */
  visited: ReadonlySet<string>;
  /** Whether the actor takes `event` now. */
  canSend: (event: string) => boolean;
  onSend: (event: string) => void;
};

export default function MachineMap({ testId, chart, tree, active, visited, canSend, onSend }: MachineMapProps) {
  const { t } = useTranslation();
  const [fullScreen, setFullScreen] = useState(false);
  // One setting for both viewports; on by default.
  const [showLabels, setShowLabels] = useState(true);
  const [showEvents, setShowEvents] = useState(true);

  const layout = useMemo(() => mapLayoutOf(tree.root), [tree]);
  const structure = useMemo(() => {
    const roleOf = (id: string) => tree.nodes.get(id)!.role;
    const isFinal = (id: string) => tree.nodes.get(id)!.kind === "final";
    return {
      tree: mapEdgePaths(layout, (id) => roleOf(id) !== "unreached"),
      links: mapEdgePaths(layout, (id) => roleOf(id) === "unreached") + mapLinkPaths(layout, tree.links),
      rings: mapDots(layout, (id) => !isFinal(id)),
      finalRings: mapDots(layout, isFinal),
    };
  }, [layout, tree]);
  const linkLabels = useMemo(() => linkTexts(tree.links).map(({ link, text }) => ({ ...link, text })), [tree]);

  // The current states: the active ones on the map with no active state inside them.
  const parentOf = useMemo(() => new Map(chart.nodes.map((n) => [n.id, n.parent])), [chart]);
  const leaves = useMemo(() => {
    const parents = new Set([...active].map((id) => parentOf.get(id)));
    return [...active].filter((id) => layout.points.has(id) && !parents.has(id));
  }, [active, parentOf, layout]);
  const status = useMemo(() => {
    const trailIds = mapPathIds(layout, leaves);
    return {
      trailIds,
      trail: mapEdgePaths(layout, (id) => trailIds.has(id)),
      trailDots: mapDots(layout, (id) => trailIds.has(id)),
      plain: mapDots(layout, (id) => !active.has(id) && !visited.has(id)),
      visited: mapDots(layout, (id) => !active.has(id) && visited.has(id)),
      active: mapDots(layout, (id) => active.has(id)),
    };
  }, [layout, leaves, active, visited]);

  const { width, height } = mapSize(layout);
  const drawing: Drawing = {
    layout,
    trailIds: status.trailIds,
    active,
    paths: { ...structure, ...status },
    here: (leaves.length > 0 ? leaves : [layout.root.id]).map((id) => ({ id, ...mapPixel(layout.points.get(id)!) })),
    width,
    height,
    eventFor: (id) => eventLeadingTo(chart, active, id, canSend),
    linkLabels,
  };

  const summary = [
    t("machines.map.states", { count: layout.order.length }),
    t("machines.map.links", { count: tree.links.length }),
  ].join(" · ");

  const fullScreenButton = (
    <IconAction label={t("machines.map.fullScreen")} testId={`${testId}-fullscreen`} onClick={() => setFullScreen(true)}>
      <FullscreenRoundedIcon fontSize="small" />
    </IconAction>
  );

  return (
    <Box data-testid={testId} sx={{ display: "flex", flexDirection: "column", gap: 1, p: 1, height: "100%", minHeight: 0 }}>
      <Typography variant="caption" component="p" sx={{ color: "text.secondary", flexShrink: 0 }} data-testid={`${testId}-summary`}>
        {summary}
      </Typography>

      <MapViewport
        testId={testId}
        drawing={drawing}
        showLabels={showLabels}
        onShowLabelsChange={setShowLabels}
        showEvents={showEvents}
        onShowEventsChange={setShowEvents}
        onSend={onSend}
        fallbackSize={() => ({ width: 320, height: 360 })}
        extraButtons={fullScreenButton}
        sx={{ flex: 1, minHeight: 240 }}
      />

      <FullScreenDialog
        open={fullScreen}
        onClose={() => setFullScreen(false)}
        title={t("machines.map.title")}
        closeLabel={t("machines.map.close")}
        actions={
          <Typography variant="caption" sx={{ color: "text.secondary" }}>
            {summary}
          </Typography>
        }
        testId={`${testId}-dialog`}
      >
        <MapViewport
          testId={`${testId}-dialog`}
          drawing={drawing}
          showLabels={showLabels}
          onShowLabelsChange={setShowLabels}
          showEvents={showEvents}
          onShowEventsChange={setShowEvents}
          onSend={onSend}
          fallbackSize={() => ({ width: window.innerWidth, height: window.innerHeight - TOOLBAR_ESTIMATE_PX })}
          sx={{ flex: 1, minHeight: 0, px: 2, pb: 2 }}
        />
      </FullScreenDialog>
    </Box>
  );
}

/** The drawing, panned and zoomed with the mouse, under a row of controls — the tab's and the full-screen dialog's. */
function MapViewport({
  testId,
  drawing,
  showLabels,
  onShowLabelsChange,
  showEvents,
  onShowEventsChange,
  onSend,
  fallbackSize,
  extraButtons,
  sx,
}: {
  testId: string;
  drawing: Drawing;
  showLabels: boolean;
  onShowLabelsChange: (next: boolean) => void;
  showEvents: boolean;
  onShowEventsChange: (next: boolean) => void;
  onSend: (event: string) => void;
  /** The size assumed until the viewport is measured. */
  fallbackSize: () => Size;
  /** More buttons at the end of the row — the tab's full-screen one. */
  extraButtons?: ReactNode;
  sx?: SxProps<Theme>;
}) {
  const { t } = useTranslation();
  const { ref: viewport, size } = useBoxSize(fallbackSize);
  const [here] = drawing.here;

  const centred = useCallback(
    (k: number, at: Size = size): MapView => centerView(here.px, here.py, k, at.width, at.height),
    [here.px, here.py, size],
  );

  // Opens readable, on the current state.
  const [view, setView] = useState<MapView>(() => centred(MAP_INITIAL_K));
  /** Whether the reader has moved the view — until then, a new size re-centres it. */
  const [touched, setTouched] = useState(false);

  /*
    Two adjustments made during render against what changed, rather than in an effect
    (`react-hooks/set-state-in-effect`): the first real measurement re-centres an untouched view, and the machine
    moving the marker out of view brings the view after it, at the same zoom.
  */
  const [measured, setMeasured] = useState(size);
  if (measured !== size) {
    setMeasured(size);
    if (!touched) setView(centred(view.k, size));
  }
  const marker = `${here.id}@${here.px},${here.py}`;
  const [followed, setFollowed] = useState(marker);
  if (followed !== marker) {
    setFollowed(marker);
    const sx = here.px * view.k + view.x;
    const sy = here.py * view.k + view.y;
    if (sx < FOLLOW_EDGE_PX || sy < FOLLOW_EDGE_PX || sx > size.width - FOLLOW_EDGE_PX || sy > size.height - FOLLOW_EDGE_PX) {
      setView(centred(view.k));
    }
  }

  /*
    The wheel zooms about the pointer. A native listener, not React's `onWheel`: the page must not scroll or zoom
    under it, and a listener that can `preventDefault` has to be registered non-passive.
  */
  useEffect(() => {
    const box = viewport.current;
    if (box === null) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = box.getBoundingClientRect();
      const factor = Math.exp(-event.deltaY * WHEEL_ZOOM);
      setTouched(true);
      setView((current) => zoomViewAt(current, factor, event.clientX - rect.left, event.clientY - rect.top));
    };
    box.addEventListener("wheel", onWheel, { passive: false });
    return () => box.removeEventListener("wheel", onWheel);
  }, [viewport]);

  /** A button zooms about the middle of the viewport. */
  const zoomBy = (factor: number) => {
    setTouched(true);
    setView((current) => zoomViewAt(current, factor, size.width / 2, size.height / 2));
  };

  /** What is written, as the view moves: the names of the dots on screen, and the events of the edges on screen. */
  const statesReadable = view.k >= MAP_LABEL_MIN_K;
  const eventsReadable = view.k >= MAP_EDGE_LABEL_MIN_K;
  const writeStates = showLabels && statesReadable;
  const writeEvents = showEvents && eventsReadable;
  const rect = useMemo(() => visibleRect(view, size.width, size.height), [view, size]);
  const onScreen = useMemo(
    () => (writeStates || writeEvents ? mapLabelsIn(drawing.layout, rect) : []),
    [writeStates, writeEvents, drawing.layout, rect],
  );
  const labels = writeStates ? onScreen : [];
  const edgeEvents = useMemo(
    () =>
      writeEvents
        ? onScreen.flatMap(({ node, px, py }) => {
            const text = edgeText(node);
            return text === null ? [] : [{ id: node.id, text, px, py }];
          })
        : [],
    [writeEvents, onScreen],
  );
  const linkEvents = useMemo(
    () => (writeEvents ? mapLinkLabelsIn(drawing.layout, drawing.linkLabels, rect) : []),
    [writeEvents, drawing.layout, drawing.linkLabels, rect],
  );

  // The hint asks to zoom in for whatever is switched on but too small to write.
  const statesHidden = showLabels && !statesReadable;
  const eventsHidden = showEvents && !eventsReadable;
  const hint =
    statesHidden && eventsHidden
      ? t("machines.map.zoomToReadAll")
      : statesHidden
        ? t("machines.map.zoomToRead")
        : eventsHidden
          ? t("machines.map.zoomToReadEvents")
          : t("machines.map.mouseHint");

  /*
    A drag pans: where the pointer went down, and the view it started from. It only becomes a drag — the pointer
    captured — once it has travelled `CLICK_SLOP_PX`; until then a release is a click, so a label under it still
    receives one. `moved` tells that click it came at the end of a drag.
  */
  const drag = useRef<{ x: number; y: number; view: MapView } | null>(null);
  const moved = useRef(false);
  const [dragging, setDragging] = useState(false);
  const endDrag = () => {
    drag.current = null;
    setDragging(false);
  };

  /** A label's action: send the event that leads there, or centre on it. */
  const pick = (id: string, px: number, py: number) => {
    const event = drawing.eventFor(id);
    if (event !== null) onSend(event);
    else {
      setTouched(true);
      setView((current) => centerView(px, py, current.k, size.width, size.height));
    }
  };

  return (
    <Box sx={[{ display: "flex", flexDirection: "column" }, ...(Array.isArray(sx) ? sx : [sx])]}>
      <ActionBar dense ariaLabel={t("machines.map.toolbar")} testId={`${testId}-toolbar`}>
        <Typography
          variant="caption"
          sx={{ color: statesHidden || eventsHidden ? "warning.main" : "text.secondary", flexGrow: 1, minWidth: 0 }}
          data-testid={`${testId}-hint`}
        >
          {hint}
        </Typography>
        <IconAction label={t("machines.map.showLabels")} testId={`${testId}-show-labels`} pressed={showLabels} onClick={() => onShowLabelsChange(!showLabels)}>
          <AbcRoundedIcon fontSize="small" />
        </IconAction>
        <IconAction label={t("machines.map.showEvents")} testId={`${testId}-show-events`} pressed={showEvents} onClick={() => onShowEventsChange(!showEvents)}>
          <BoltRoundedIcon fontSize="small" />
        </IconAction>
        <IconAction label={t("machines.map.zoomOut")} testId={`${testId}-zoom-out`} onClick={() => zoomBy(1 / BUTTON_ZOOM)}>
          <ZoomOutRoundedIcon fontSize="small" />
        </IconAction>
        <Typography variant="caption" dir="ltr" data-testid={`${testId}-zoom`} sx={{ minWidth: "3.5em", textAlign: "center" }}>
          {`${Math.round(view.k * 100)}%`}
        </Typography>
        <IconAction label={t("machines.map.zoomIn")} testId={`${testId}-zoom-in`} onClick={() => zoomBy(BUTTON_ZOOM)}>
          <ZoomInRoundedIcon fontSize="small" />
        </IconAction>
        <IconAction
          label={t("machines.map.fit")}
          testId={`${testId}-fit`}
          onClick={() => {
            setTouched(true);
            setView(fitView(drawing.width, drawing.height, size.width, size.height));
          }}
        >
          <FitScreenRoundedIcon fontSize="small" />
        </IconAction>
        <IconAction label={t("machines.map.here")} testId={`${testId}-locate`} onClick={() => setView((current) => centred(current.k))}>
          <MyLocationRoundedIcon fontSize="small" />
        </IconAction>
        {extraButtons}
      </ActionBar>

      <ForceLTR sx={{ flex: 1, minHeight: 0, display: "flex" }}>
        <Box
          ref={viewport}
          data-testid={`${testId}-viewport`}
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            drag.current = { x: event.clientX, y: event.clientY, view };
            moved.current = false;
          }}
          onPointerMove={(event) => {
            const start = drag.current;
            if (start === null) return;
            if (!moved.current) {
              const travel = Math.hypot(event.clientX - start.x, event.clientY - start.y);
              if (travel < CLICK_SLOP_PX) return;
              moved.current = true;
              event.currentTarget.setPointerCapture?.(event.pointerId);
              setDragging(true);
              setTouched(true);
            }
            setView({ ...start.view, x: start.view.x + event.clientX - start.x, y: start.view.y + event.clientY - start.y });
          }}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          sx={{
            flex: 1,
            minHeight: 0,
            overflow: "hidden",
            border: "1px solid",
            borderColor: "divider",
            borderRadius: 1,
            cursor: dragging ? "grabbing" : "grab",
            touchAction: "none",
            userSelect: "none",
          }}
        >
          <Box
            component="svg"
            // A group, not an image: an image's children are presentational, and its labels are buttons.
            role="group"
            aria-label={t("machines.map.label")}
            width="100%"
            height="100%"
            data-testid={`${testId}-svg`}
            data-rows={drawing.layout.rows}
            data-columns={drawing.layout.columns}
            sx={drawingSx}
          >
            <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`} data-testid={`${testId}-view`} data-x={view.x} data-y={view.y} data-k={view.k}>
              <MapLayers testId={testId} drawing={drawing} />
              {(edgeEvents.length > 0 || linkEvents.length > 0) && (
                <g data-testid={`${testId}-events`} textAnchor="middle" fontSize={MAP_EDGE_LABEL_FONT} fontFamily={MONOSPACE_FONT_FAMILY}>
                  {/* Each a group, so the whole event is its title and the text holds only what is written. */}
                  {edgeEvents.map(({ id, text, px, py }) => (
                    <g key={id}>
                      <title>{text}</title>
                      {/* Under the line into the state, halfway along its last column. */}
                      <text x={px - MAP_DX / 2} y={py + MAP_EDGE_LABEL_FONT * 1.4} className="map-edge-label" data-testid={`${testId}-edge-${id}`}>
                        {clip(text, MAP_EDGE_LABEL_CHARS)}
                      </text>
                    </g>
                  ))}
                  {linkEvents.map(({ link, x, y }) => (
                    <g key={link.id}>
                      <title>{link.text}</title>
                      {/* At the arc's apex, outside the curve. */}
                      <text x={x} y={y} className="map-edge-label" data-testid={`${testId}-link-${link.id}`}>
                        {clip(link.text, MAP_EDGE_LABEL_CHARS)}
                      </text>
                    </g>
                  ))}
                </g>
              )}
              {labels.length > 0 && (
                <g data-testid={`${testId}-labels`} textAnchor="middle">
                  {labels.map(({ node, px, py }) => {
                    const event = drawing.eventFor(node.id);
                    const className = ["map-label", drawing.active.has(node.id) ? "map-label-active" : "", event !== null ? "map-label-live" : ""].filter(Boolean).join(" ");
                    const activate = () => {
                      if (!moved.current) pick(node.id, px, py);
                    };
                    return (
                      <g
                        key={node.id}
                        className="map-hit"
                        role="button"
                        tabIndex={0}
                        aria-label={event !== null ? t("machines.map.send", { event, state: node.key }) : t("machines.map.centre", { state: node.key })}
                        data-testid={`${testId}-label-${node.id}`}
                        onClick={activate}
                        onKeyDown={(e: KeyboardEvent) => {
                          if (e.key !== "Enter" && e.key !== " ") return;
                          e.preventDefault();
                          pick(node.id, px, py);
                        }}
                      >
                        <title>{node.key}</title>
                        <circle className="map-target" cx={px} cy={py} r={5} fill="transparent" pointerEvents="all" />
                        {/* Above the dot, clear of the line running through it. */}
                        <text x={px} y={py - MAP_LABEL_FONT * 0.75} fontSize={MAP_LABEL_FONT} className={className}>
                          {clip(node.key, MAP_LABEL_CHARS)}
                        </text>
                      </g>
                    );
                  })}
                </g>
              )}
            </g>
          </Box>
        </Box>
      </ForceLTR>
    </Box>
  );
}
