import FitScreenRoundedIcon from "@mui/icons-material/FitScreenRounded";
import WrapTextRoundedIcon from "@mui/icons-material/WrapTextRounded";
import ZoomInRoundedIcon from "@mui/icons-material/ZoomInRounded";
import ZoomOutRoundedIcon from "@mui/icons-material/ZoomOutRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";

import { SegmentedToggle } from "../../../design-system/components/forms";
import { EmptyState } from "../../../design-system/components/states";
import { IconAction } from "../../../design-system/components/toolbars";
import { ForceLTR } from "../../../design-system/theme";
import FlowDiagram from "../flow/FlowDiagram";
import { wrapRoom } from "../flow/flowLayout";
import { visitedStates, type FlowModel } from "../flow/flowModel";
import LinearDiagram from "../linear/LinearDiagram";
import type { LinearModel } from "../linear/linearModel";
import type { Compiled } from "../playground/compile";
import type { PlaygroundSession } from "../playground/session";
import StatechartDiagram from "../playground/StatechartDiagram";
import { GRAPH_ZOOM_MAX, GRAPH_ZOOM_MIN, zoomPercent, type GraphZooms } from "./graphZoom";
import { useGraphZoom } from "./useGraphZoom";

export type ChartView = "statechart" | "linear" | "flow";

/**
 * **The Graph tab**: the machine's chart across the page — the Linear view (`LinearDiagram`), the Flow view
 * (`FlowDiagram`) or the statechart (`StatechartDiagram`), the choice the page's (in its address); an event's label
 * sends it when the actor can take it now.
 *
 * ## The zoom
 *
 * Each diagram sits in **one zoom viewport** — the only scroll container, so both its scrollbars are at the pane's
 * edges whatever the scale, rather than a horizontal one at the foot of a tall diagram — driven by `useGraphZoom.ts`:
 * the header's zoom out, the percentage (a click resets 100%), zoom in and Fit (a toggle: the whole diagram in the
 * pane, never above 100%, following the pane as it resizes — the statechart's former fit switch, merged into it);
 * Ctrl/⌘ + wheel about the pointer; `+` / `-` / `0` with the viewport focused; a mouse drag pans. Each view has its own
 * zoom, kept by the page (`zooms`, `INITIAL_GRAPH_ZOOMS`). The Flow view has a toggle beside them: its line of cards
 * wrapped into rows that fit the pane (`wrap`). The diagrams are shared with the Playground and draw as they
 * always did: the viewport scales them from outside (the statechart always at its own size, its `fit` off).
 *
 * **Why `transform: scale()` in a sized box**, not CSS `zoom`: the diagram is laid out once at its own size (its width
 * `max-content`, so the Linear view's own scroll box never scrolls) and only painted scaled, from its top-left corner;
 * a box around it sized to the scaled size (`overflow: hidden`, so the unscaled layout box adds no extent) gives the
 * viewport exactly the scroll extents of what is seen. Transforms are hit-tested as painted, so the labels stay
 * clickable at any scale, and the layout's sizes (`offsetWidth`) stay the diagram's own — what Fit measures — where
 * `zoom` would change them with the scale (and browsers have only lately agreed on how).
 */
export default function GraphTab({
  compiled,
  session,
  linear,
  flow,
  view,
  onView,
  wrap,
  onWrap,
  zooms,
  onZooms,
  active,
  visited,
  sampleEvent,
}: {
  compiled: Compiled | null;
  session: PlaygroundSession | null;
  linear: LinearModel | null;
  flow: FlowModel | null;
  view: ChartView;
  onView: (view: ChartView) => void;
  /** The Flow view's main path is wrapped into rows rather than one line: the page's choice, in its address too. */
  wrap: boolean;
  onWrap: (wrap: boolean) => void;
  /** Each view's zoom (a scale, or `"fit"`), kept by the page so it outlives the tab. */
  zooms: GraphZooms;
  onZooms: (next: GraphZooms) => void;
  active: ReadonlySet<string>;
  visited: ReadonlySet<string>;
  sampleEvent: (type: string) => { type: string } & Record<string, unknown>;
}) {
  const { t } = useTranslation();
  const level = zooms[view];
  const { k, contentSize, paneWidth, bindViewport, bindContent, zoomIn, zoomOut, reset, toggleFit, reveal, dragging } = useGraphZoom(level, (next) =>
    onZooms({ ...zooms, [view]: next }),
  );
  const percent = zoomPercent(k);
  const resetLabel = t("machines.playground.chart.zoom.reset", { percent });
  const { width, height } = contentSize;
  // Unmeasured (jsdom, before the first layout), the box is left to its content's size rather than collapsed.
  const measured = width > 0 && height > 0;

  // Wrapped, the rows fill the pane at the scale it is drawn at, so a zoom in makes them shorter rather than run out of
  // it; Fit shrinks the rows as they are at 100%. Unmeasured, it stays the one line.
  const wrapWidth = wrap && paneWidth > 0 ? wrapRoom(paneWidth, level === "fit" ? 1 : k) : null;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
      <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1, px: 1.5, py: 1, minHeight: 48 }}>
        <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600, flex: 1 }}>
          {t(`machines.playground.chart.${view === "statechart" ? "title" : view}`)}
        </Typography>
        <SegmentedToggle<ChartView>
          options={[
            { value: "linear", label: t("machines.playground.chart.linear") },
            { value: "flow", label: t("machines.playground.chart.flow") },
            { value: "statechart", label: t("machines.playground.chart.statechart") },
          ]}
          value={view}
          onChange={onView}
          ariaLabel={t("machines.playground.chart.view")}
          size="small"
          testId="playground-tabs-view"
        />
        {view === "flow" && compiled !== null && session !== null && (
          <IconAction label={t("machines.flow.wrap")} pressed={wrap} onClick={() => onWrap(!wrap)} testId="playground-tabs-wrap">
            <WrapTextRoundedIcon fontSize="small" />
          </IconAction>
        )}
        {compiled !== null && session !== null && (
          <Box role="group" aria-label={t("machines.playground.chart.zoom.toolbar")} sx={{ display: "flex", alignItems: "center", gap: 0.25 }}>
            <IconAction label={t("machines.playground.chart.zoom.out")} disabled={k <= GRAPH_ZOOM_MIN} onClick={zoomOut} testId="playground-tabs-zoom-out">
              <ZoomOutRoundedIcon fontSize="small" />
            </IconAction>
            <Tooltip title={resetLabel}>
              <Button
                size="small"
                color="inherit"
                aria-label={resetLabel}
                onClick={reset}
                data-testid="playground-tabs-zoom"
                sx={{ minWidth: "4.5em", px: 0.5, fontVariantNumeric: "tabular-nums", textTransform: "none" }}
              >
                <span dir="ltr">{`${percent}%`}</span>
              </Button>
            </Tooltip>
            <IconAction label={t("machines.playground.chart.zoom.in")} disabled={k >= GRAPH_ZOOM_MAX} onClick={zoomIn} testId="playground-tabs-zoom-in">
              <ZoomInRoundedIcon fontSize="small" />
            </IconAction>
            <IconAction label={t("machines.playground.chart.zoom.fit")} pressed={level === "fit"} onClick={toggleFit} testId="playground-tabs-fit">
              <FitScreenRoundedIcon fontSize="small" />
            </IconAction>
          </Box>
        )}
      </Box>
      <Box sx={{ flex: 1, minHeight: { xs: "50vh", md: 0 }, display: "flex", flexDirection: "column" }}>
        {compiled === null || session === null ? (
          <EmptyState testId="playground-tabs-chart-none">{t("machines.playground.chart.none")}</EmptyState>
        ) : (
          // Left to right whatever the language, as the diagrams are: the scroll starts at the top-left corner.
          <ForceLTR sx={{ flex: 1, minHeight: 0, display: "flex" }}>
            <Box
              // A viewport per view: each opens at its own scroll.
              key={view}
              ref={bindViewport}
              role="group"
              aria-label={t("machines.playground.chart.zoom.viewport")}
              tabIndex={0}
              data-testid="playground-tabs-viewport"
              sx={(theme) => ({
                flex: 1,
                minWidth: 0,
                minHeight: 0,
                overflow: "auto",
                bgcolor: "background.default",
                cursor: dragging ? "grabbing" : "grab",
                userSelect: "none",
                "&:focus-visible": { ...theme.mixins.focusRing },
              })}
            >
              {/* The scaled size: the viewport's scroll extents. The sizes and the scale go inline (`style`), as they
                  change with every wheel step: `sx` would make a class of each. */}
              <Box
                data-testid="playground-tabs-zoom-box"
                sx={{ overflow: "hidden" }}
                style={measured ? { width: Math.ceil(width * k), height: Math.ceil(height * k) } : undefined}
              >
                {/* The diagram at its own size, painted scaled from its top-left corner. */}
                <Box
                  ref={bindContent}
                  data-testid="playground-tabs-zoom-content"
                  data-scale={k}
                  sx={{ width: "max-content", transformOrigin: "0 0" }}
                  style={{ transform: `scale(${k})` }}
                >
                  {view === "linear" && linear !== null ? (
                    <LinearDiagram
                      model={linear}
                      active={active}
                      visited={visited}
                      finished={session.snapshot?.status === "done"}
                      canSend={(type) => session.can(sampleEvent(type))}
                      onSend={(type) => session.send(sampleEvent(type))}
                      testId="playground-tabs-linear"
                    />
                  ) : view === "flow" && flow !== null ? (
                    <FlowDiagram
                      model={flow}
                      active={active}
                      visited={visitedStates(compiled.chart, visited, session.taken)}
                      taken={session.taken}
                      snapshot={session.snapshot}
                      canSend={(type) => session.can(sampleEvent(type))}
                      onSend={(type) => session.send(sampleEvent(type))}
                      onReveal={reveal}
                      wrapWidth={wrapWidth}
                      testId="playground-tabs-flow"
                    />
                  ) : (
                    <StatechartDiagram
                      chart={compiled.chart}
                      active={active}
                      canSend={(type) => session.can(sampleEvent(type))}
                      onSend={(type) => session.send(sampleEvent(type))}
                      fit={false}
                    />
                  )}
                </Box>
              </Box>
            </Box>
          </ForceLTR>
        )}
      </Box>
    </Box>
  );
}
