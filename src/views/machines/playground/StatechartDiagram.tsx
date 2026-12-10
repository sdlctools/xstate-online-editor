import { useEffect, useState, type KeyboardEvent } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import { useTranslation } from "react-i18next";

import { ForceLTR } from "../../../design-system/theme";
import { diagramColours } from "../diagramColours";
import { HEAD_H, ROW_H, layoutChart, type ChartLayout, type PlacedNode } from "./chartLayout";
import type { Chart } from "./chartModel";

const pathOf = (points: readonly { x: number; y: number }[]) => points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");

/** Enter or Space on an SVG "button". */
const onActivate = (fn: () => void) => (event: KeyboardEvent) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  event.preventDefault();
  fn();
};

/**
 * **The playground's statechart**: the compiled machine's chart (`chartModel.ts`) laid out by ELK
 * (`chartLayout.ts`) and drawn in SVG, as Stately draws one — states as boxes (the name, then entry / exit
 * actions, invoked actors and actions-only transitions), compound states as containers with an initial marker,
 * parallel regions dashed, final states double-edged, transitions as routed arrows labelled `EVENT` with
 * `IF guard` / `ELSE`. The active states are in the primary colour (`diagramColours`).
 *
 * A transition's label — or an actions-only row — whose state is active and whose event the actor can take now is
 * a button: it sends the event. `fit` scales a large chart down to the pane. The previous layout stays on screen while a new machine is laid out; a layout ELK rejects is
 * said, with its message. Left to right
 * whatever the language (`ForceLTR`).
 */
export default function StatechartDiagram({
  chart,
  active,
  canSend,
  onSend,
  fit,
}: {
  chart: Chart;
  /** Scale a chart larger than the pane down to fit it (never up); else its actual size, scrolling. */
  fit: boolean;
  /** The active states' ids. */
  active: ReadonlySet<string>;
  canSend: (event: string) => boolean;
  onSend: (event: string) => void;
}) {
  const { t } = useTranslation();
  const c = diagramColours(useTheme());
  const [layout, setLayout] = useState<ChartLayout | null>(null);
  // Why the chart in hand could not be laid out (ELK's message), or null.
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    layoutChart(chart)
      .then((next) => {
        if (!alive) return;
        setFailure(null);
        setLayout(next);
      })
      .catch((error: unknown) => {
        console.error("elk", error);
        if (alive) setFailure(error instanceof Error ? error.message : String(error));
      });
    return () => {
      alive = false;
    };
  }, [chart]);

  if (failure !== null) {
    return (
      <Typography role="alert" sx={{ color: "error.main", p: 2 }} data-testid="playground-chart-failed">
        {t("machines.playground.chart.layoutFailed", { error: failure })}
      </Typography>
    );
  }

  if (layout === null) {
    return (
      <Typography sx={{ color: "text.secondary", p: 2 }} data-testid="playground-chart-pending">
        {t("machines.playground.chart.layingOut")}
      </Typography>
    );
  }

  const W = layout.width;
  const H = layout.height;
  const leafActive = chart.nodes.filter((n) => active.has(n.id) && n.children.length === 0).map((n) => n.key);
  const sendable = (event: string | undefined, source: string) => event !== undefined && active.has(source) && canSend(event);

  const box = (p: PlacedNode) => {
    const { node } = p;
    const on = active.has(node.id);
    const stroke = on ? c.current : node.region ? c.separator : c.nodeStroke;
    const fill = p.container ? (node.region ? "none" : c.parentFill) : on ? c.currentFill : c.nodeFill;
    if (node.kind === "history") {
      const r = p.width / 2;
      return (
        <g key={node.id} data-testid={`playground-node-${node.key}`} data-active={on || undefined}>
          <circle cx={p.x + r} cy={p.y + r} r={r} style={{ fill: c.nodeFill, stroke, strokeWidth: 1.2 }} />
          <text x={p.x + r} y={p.y + r + 4} textAnchor="middle" style={{ fontSize: 12, fontWeight: 600, fill: c.text }}>
            {node.rows[0]?.text.endsWith("deep") ? "H*" : "H"}
          </text>
        </g>
      );
    }
    return (
      <g key={node.id} data-testid={`playground-node-${node.key}`} data-active={on || undefined}>
        <rect
          x={p.x}
          y={p.y}
          width={p.width}
          height={p.height}
          rx={p.container ? 10 : 8}
          style={{ fill, stroke, strokeWidth: on ? 2.2 : 1.2, strokeDasharray: node.region ? "5 4" : undefined }}
        />
        {node.kind === "final" && (
          <rect x={p.x + 3} y={p.y + 3} width={p.width - 6} height={p.height - 6} rx={6} style={{ fill: "none", stroke, strokeWidth: 1 }} />
        )}
        <text x={p.x + 10} y={p.y + 18} style={{ fontSize: 13, fontWeight: 600, fill: on ? c.current : c.text }}>
          {node.key}
          {node.kind === "parallel" ? " ∥" : ""}
        </text>
        {node.rows.length > 0 && <path d={`M${p.x},${p.y + HEAD_H} h${p.width}`} style={{ stroke: c.separator }} />}
        {node.rows.map((row, i) => {
          const y = p.y + HEAD_H + 14 + i * ROW_H;
          const go = sendable(row.event, node.id);
          const text = (
            <text x={p.x + 10} y={y} style={{ fontSize: 11, fill: go ? c.current : c.muted, fontFamily: c.mono, textDecoration: go ? "underline" : undefined }}>
              {row.text}
            </text>
          );
          return go ? (
            <g
              key={`${row.text}-${i}`}
              role="button"
              tabIndex={0}
              aria-label={t("machines.playground.chart.send", { event: row.event })}
              onClick={() => onSend(row.event!)}
              onKeyDown={onActivate(() => onSend(row.event!))}
              style={{ cursor: "pointer" }}
            >
              {text}
            </g>
          ) : (
            <g key={`${row.text}-${i}`}>{text}</g>
          );
        })}
      </g>
    );
  };

  const containers = layout.nodes.filter((n) => n.container).sort((a, b) => a.depth - b.depth);
  const leaves = layout.nodes.filter((n) => !n.container);

  return (
    <ForceLTR>
      <Box
        sx={(theme) => ({
          overflow: "auto",
          height: "100%",
          minHeight: 240,
          bgcolor: "background.default",
          "& g[role='button']:focus-visible": { ...theme.mixins.focusRing },
        })}
      >
        <svg
          width={W}
          height={H}
          viewBox={`0 0 ${W} ${H}`}
          role="group"
          aria-label={t("machines.playground.chart.label", { count: chart.nodes.length, active: leafActive.join(", ") })}
          data-testid="playground-chart"
          preserveAspectRatio="xMidYMin meet"
          style={fit ? { display: "block", maxWidth: "100%", maxHeight: "100%", margin: "0 auto" } : { display: "block" }}
        >
          <defs>
            {(
              [
                ["playground-arrow", c.nodeStroke],
                ["playground-arrow-on", c.current],
              ] as const
            ).map(([id, fill]) => (
              <marker key={id} id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth={7} markerHeight={7} orient="auto-start-reverse">
                <path d="M0,0 L10,5 L0,10 z" style={{ fill }} />
              </marker>
            ))}
          </defs>
          {containers.map(box)}
          {layout.inits.map((init) => (
            <g key={`init-${init.parent}`}>
              <circle cx={init.dot.x + init.dot.width / 2} cy={init.dot.y + init.dot.height / 2} r={init.dot.width / 2 - 1} style={{ fill: c.text }} />
              <path d={pathOf(init.points)} style={{ fill: "none", stroke: c.text, strokeWidth: 1.2 }} markerEnd="url(#playground-arrow)" />
            </g>
          ))}
          {layout.edges.map(({ edge, points }) => {
            const on = active.has(edge.source);
            return (
              <path
                key={`e-${edge.id}`}
                d={pathOf(points)}
                style={{ fill: "none", stroke: on ? c.current : c.nodeStroke, strokeWidth: on ? 1.6 : 1, strokeDasharray: edge.kind === "always" ? "4 3" : undefined }}
                markerEnd={on ? "url(#playground-arrow-on)" : "url(#playground-arrow)"}
              />
            );
          })}
          {leaves.map(box)}
          {layout.edges.map(({ edge, label }) => {
            if (label === null) return null;
            const go = sendable(edge.sendable, edge.source);
            const on = active.has(edge.source);
            const body = (
              <>
                <rect
                  x={label.x}
                  y={label.y}
                  width={label.width}
                  height={label.height}
                  rx={4}
                  style={{ fill: go ? c.currentFill : c.labelFill, stroke: on ? c.current : c.separator, strokeWidth: go ? 1.4 : 1 }}
                />
                {edge.label.map((line, i) => (
                  <text
                    key={line}
                    x={label.x + 7}
                    y={label.y + 14 + i * 14}
                    style={{ fontSize: 11, fontFamily: c.mono, fill: i === 0 ? c.text : c.muted, fontWeight: i === 0 ? 600 : 400 }}
                  >
                    {line}
                  </text>
                ))}
              </>
            );
            return go ? (
              <g
                key={`l-${edge.id}`}
                role="button"
                tabIndex={0}
                aria-label={t("machines.playground.chart.send", { event: edge.sendable })}
                data-testid="playground-edge-send"
                onClick={() => onSend(edge.sendable!)}
                onKeyDown={onActivate(() => onSend(edge.sendable!))}
                style={{ cursor: "pointer" }}
              >
                {body}
              </g>
            ) : (
              <g key={`l-${edge.id}`}>{body}</g>
            );
          })}
        </svg>
      </Box>
    </ForceLTR>
  );
}
