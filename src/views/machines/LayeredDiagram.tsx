import { useEffect, useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import { useTranslation } from "react-i18next";
import ELK, { type ElkNode, type ElkPoint } from "elkjs/lib/elk.bundled.js";

import { ForceLTR } from "../../design-system/theme";
import { diagramColours } from "./diagramColours";
import { oneFactEdges, type FactEdge, type MachineDef, type Move, type StateDef } from "./engine";

/** Which edges are lit and labelled: the current state's ways out, every one-fact move, or the moves in the log. */
export type EdgeMode = "here" | "one-fact" | "seen";
/** ELK's layer direction. */
export type LayerDirection = "RIGHT" | "DOWN";

const elk = new ELK();
const NODE_W = 168;
const HEAD_H = 26;
const ROW_H = 16;
const CHAR_W = 6.4;

/** The rows under a state's name: its entry actions, its exit action, its exit code. */
function nodeRows(s: StateDef | undefined): string[] {
  const rows = (s?.entry ?? []).map((a) => `entry / ${a}`);
  rows.push("exit / left");
  if (s?.exit) rows.push(`exit code ${s.exit}`);
  return rows;
}

type PlacedNode = ElkNode & { ax: number; ay: number; width: number; height: number };

const keyOf = (e: { from: string; to: string }) => `${e.from}→${e.to}`;
const labelOf = (labels: readonly string[]) => (labels.length > 3 ? `${labels.slice(0, 3).join(" · ")} · +${labels.length - 3}` : labels.join(" · "));
const titleOf = (e: FactEdge) => `${e.from} → ${e.to}\n${e.labels.join("\n")}`;

/**
 * **The statechart, layered** (ported from `sim/src/LayeredDiagram.jsx`), as the old XState visualizer drew it:
 * states as boxes (a header with the name, the entry and exit actions under it), compound states as containers,
 * transitions as routed arrows with their labels, laid out in layers by ELK (elkjs' "layered" algorithm).
 *
 * In the C pattern every state reaches every other, which no layout makes readable, so the drawn graph is the
 * **one-fact graph** (`oneFactEdges`): S → T when changing one fact of a case in S settles in T. ELK lays it out once
 * (stable positions while the machine moves); `mode` picks what is lit and labelled — `here` the current state's
 * ways out, `one-fact` every edge, `seen` the moves in the log. The last move is always bold. Left to right
 * whatever the language (`ForceLTR`).
 */
export default function LayeredDiagram({
  def,
  current,
  last,
  log,
  mode,
  direction,
}: {
  def: MachineDef;
  current: string;
  last: Move | undefined;
  log: readonly Move[];
  mode: EdgeMode;
  direction: LayerDirection;
}) {
  const { t } = useTranslation();
  const c = diagramColours(useTheme());
  const factEdges = useMemo(() => oneFactEdges(def), [def]);
  const [layout, setLayout] = useState<ElkNode | null>(null);

  useEffect(() => {
    const byParent = new Map<string | null, StateDef[]>();
    for (const s of def.rules.states) {
      const p = s.parent ?? null;
      if (!byParent.has(p)) byParent.set(p, []);
      byParent.get(p)!.push(s);
    }
    const mk = (s: StateDef): ElkNode => ({ id: s.id, width: NODE_W, height: HEAD_H + nodeRows(s).length * ROW_H + 8 });
    const children: ElkNode[] = [
      ...(byParent.get(null) ?? []).map(mk),
      ...[...byParent.keys()]
        .filter((p): p is string => p !== null)
        .map((p) => ({ id: `parent:${p}`, layoutOptions: { "elk.padding": "[top=30,left=12,bottom=12,right=12]" }, children: byParent.get(p)!.map(mk) })),
    ];
    const graph: ElkNode = {
      id: "root",
      layoutOptions: {
        "elk.algorithm": "layered",
        "elk.direction": direction,
        "elk.hierarchyHandling": "INCLUDE_CHILDREN",
        "elk.edgeRouting": "SPLINES",
        "elk.layered.spacing.nodeNodeBetweenLayers": "90",
        "elk.spacing.nodeNode": "40",
        "elk.layered.considerModelOrder.strategy": "NODES_AND_EDGES",
        "elk.layered.cycleBreaking.strategy": "MODEL_ORDER",
      },
      children,
      edges: factEdges.map((e, i) => ({ id: `e${i}`, sources: [e.from], targets: [e.to] })),
    };
    let alive = true;
    elk
      .layout(graph)
      .then((g) => {
        if (alive) setLayout(g);
      })
      .catch((err: unknown) => console.error("elk", err));
    return () => {
      alive = false;
    };
  }, [def, factEdges, direction]);

  if (layout === null) {
    return (
      <Typography sx={{ color: "text.secondary", p: 2 }} data-testid="machine-layered-pending">
        {t("machines.diagram.layingOut")}
      </Typography>
    );
  }

  const nodes: PlacedNode[] = [];
  const walk = (n: ElkNode, ox: number, oy: number) => {
    for (const child of n.children ?? []) {
      const x = ox + (child.x ?? 0);
      const y = oy + (child.y ?? 0);
      nodes.push({ ...child, ax: x, ay: y, width: child.width ?? 0, height: child.height ?? 0 });
      walk(child, x, y);
    }
  };
  walk(layout, 0, 0);
  const at = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const routes: Record<string, ElkPoint[]> = {};
  (layout.edges ?? []).forEach((e, i) => {
    const sec = e.sections?.[0];
    if (!sec) return;
    routes[keyOf(factEdges[i])] = [sec.startPoint, ...(sec.bendPoints ?? []), sec.endPoint];
  });
  const center = (id: string) => ({ x: at[id].ax + at[id].width / 2, y: at[id].ay + at[id].height / 2 });
  const pathOf = (from: string, to: string): { d: string; mid: ElkPoint } | null => {
    const pts = routes[`${from}→${to}`];
    if (pts) {
      if (pts.length === 2) {
        return { d: `M${pts[0].x},${pts[0].y} L${pts[1].x},${pts[1].y}`, mid: { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 } };
      }
      // ELK's spline points: cubic Béziers through the control points.
      let d = `M${pts[0].x},${pts[0].y}`;
      const lastPt = pts[pts.length - 1];
      for (let i = 1; i + 2 <= pts.length; i += 3) {
        const [a, b, cc] = [pts[i], pts[i + 1] ?? lastPt, pts[i + 2] ?? lastPt];
        d += ` C${a.x},${a.y} ${b.x},${b.y} ${cc.x},${cc.y}`;
      }
      return { d, mid: pts[Math.floor(pts.length / 2)] };
    }
    if (!at[from] || !at[to]) return null;
    // A move the one-fact graph doesn't have: an arc above the nodes.
    const p = { x: center(from).x, y: at[from].ay };
    const q = { x: center(to).x, y: at[to].ay };
    const top = Math.min(p.y, q.y) - 60 - Math.abs(q.x - p.x) * 0.08;
    return { d: `M${p.x},${p.y} C${p.x},${top} ${q.x},${top} ${q.x},${q.y}`, mid: { x: (p.x + q.x) / 2, y: top + 15 } };
  };

  const seen = new Map<string, { from: string; to: string; labels: Set<string> }>();
  for (const e of log.filter((x) => x.moved)) {
    const k = keyOf(e);
    if (!seen.has(k)) seen.set(k, { from: e.from, to: e.to, labels: new Set() });
    seen.get(k)!.labels.add(e.rule);
  }
  const lit: FactEdge[] =
    mode === "one-fact"
      ? factEdges
      : mode === "seen"
        ? [...seen.values()].map((e) => ({ from: e.from, to: e.to, labels: [...e.labels] }))
        : factEdges.filter((e) => e.from === current);
  const litKeys = new Set(lit.map(keyOf));
  const lastKey = last?.moved ? keyOf(last) : null;
  const W = (layout.width ?? 0) + 40;
  const H = (layout.height ?? 0) + 40;
  const lastPath = last?.moved ? pathOf(last.from, last.to) : null;

  return (
    <ForceLTR>
      <Box sx={{ overflow: "auto", maxHeight: 560, border: 1, borderColor: "divider", borderRadius: 1, bgcolor: "background.default" }}>
        <svg
          width={W}
          height={H}
          viewBox={`-20 -20 ${W} ${H}`}
          role="img"
          aria-label={t("machines.diagram.layeredLabel", { count: def.rules.states.length, state: current })}
          data-testid="machine-layered"
          style={{ display: "block" }}
        >
          <defs>
            {(
              [
                ["machine-l-arrow", c.faint, 7],
                ["machine-l-arrow-lit", c.lit, 7],
                ["machine-l-arrow-last", c.last, 8],
              ] as const
            ).map(([id, fill, size]) => (
              <marker key={id} id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth={size} markerHeight={size} orient="auto-start-reverse">
                <path d="M0,0 L10,5 L0,10 z" style={{ fill }} />
              </marker>
            ))}
          </defs>
          {nodes
            .filter((n) => n.id.startsWith("parent:"))
            .map((n) => (
              <g key={n.id}>
                <rect x={n.ax} y={n.ay} width={n.width} height={n.height} rx={10} style={{ fill: c.parentFill, stroke: c.separator, strokeDasharray: "4 3" }} />
                <text x={n.ax + 10} y={n.ay + 18} style={{ fontSize: 12, fontWeight: 600, fill: c.muted }}>
                  {n.id.slice(7)}
                </text>
              </g>
            ))}
          {factEdges
            .filter((e) => !litKeys.has(keyOf(e)) && keyOf(e) !== lastKey)
            .map((e) => {
              const p = pathOf(e.from, e.to);
              return (
                p && (
                  <path key={`f-${keyOf(e)}`} d={p.d} style={{ fill: "none", stroke: c.faint, strokeWidth: 1 }} markerEnd="url(#machine-l-arrow)">
                    <title>{titleOf(e)}</title>
                  </path>
                )
              );
            })}
          {lit
            .filter((e) => keyOf(e) !== lastKey)
            .map((e) => {
              const p = pathOf(e.from, e.to);
              return (
                p && (
                  <path
                    key={`l-${keyOf(e)}`}
                    d={p.d}
                    data-testid="machine-layered-lit"
                    style={{ fill: "none", stroke: c.lit, strokeWidth: 1.8 }}
                    markerEnd="url(#machine-l-arrow-lit)"
                  >
                    <title>{titleOf(e)}</title>
                  </path>
                )
              );
            })}
          {lastPath && (
            <path d={lastPath.d} data-testid="machine-layered-last" style={{ fill: "none", stroke: c.last, strokeWidth: 3 }} markerEnd="url(#machine-l-arrow-last)" />
          )}
          {nodes
            .filter((n) => !n.id.startsWith("parent:"))
            .map((n) => {
              const s = def.rules.states.find((x) => x.id === n.id);
              const isCurrent = n.id === current;
              const isPrev = last?.moved === true && n.id === last.from;
              return (
                <g key={n.id} data-testid={`machine-layered-node-${n.id}`} data-current={isCurrent || undefined}>
                  <rect
                    x={n.ax}
                    y={n.ay}
                    width={n.width}
                    height={n.height}
                    rx={8}
                    style={{
                      fill: isCurrent ? c.currentFill : c.nodeFill,
                      stroke: isCurrent ? c.current : isPrev ? c.previous : c.nodeStroke,
                      strokeWidth: isCurrent ? 2.4 : isPrev ? 2 : 1.2,
                    }}
                  />
                  <path d={`M${n.ax},${n.ay + HEAD_H} h${n.width}`} style={{ stroke: c.separator }} />
                  <text x={n.ax + 10} y={n.ay + 18} style={{ fontSize: 13, fontWeight: 600, fill: isCurrent ? c.current : c.text }}>
                    {n.id}
                  </text>
                  {nodeRows(s).map((r, i) => (
                    <text key={r} x={n.ax + 10} y={n.ay + HEAD_H + 14 + i * ROW_H} style={{ fontSize: 10.5, fill: c.muted, fontFamily: c.mono }}>
                      {r}
                    </text>
                  ))}
                </g>
              );
            })}
          {lit.map((e) => {
            const p = pathOf(e.from, e.to);
            if (!p) return null;
            const text = labelOf(e.labels);
            const w = Math.min(300, text.length * CHAR_W + 12);
            const isLast = keyOf(e) === lastKey;
            return (
              <g key={`t-${keyOf(e)}`}>
                <rect
                  x={p.mid.x - w / 2}
                  y={p.mid.y - 9}
                  width={w}
                  height={18}
                  rx={9}
                  style={{ fill: c.labelFill, stroke: isLast ? c.last : c.lit }}
                />
                <text x={p.mid.x} y={p.mid.y + 4} textAnchor="middle" style={{ fontSize: 10.5, fill: c.text, fontFamily: c.mono }}>
                  {text}
                </text>
                <title>{titleOf(e)}</title>
              </g>
            );
          })}
        </svg>
      </Box>
    </ForceLTR>
  );
}
