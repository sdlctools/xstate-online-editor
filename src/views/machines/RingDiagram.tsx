import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";
import { useTranslation } from "react-i18next";

import { ForceLTR } from "../../design-system/theme";
import { diagramColours } from "./diagramColours";
import { configEdges, type MachineDef, type Move } from "./engine";

const W = 560;
const H = 440;
const R = 170;
const NW = 104;
const NH = 34;

/**
 * **The statechart on a ring** (ported from `sim/src/Diagram.jsx`): its states round a ring, every generated
 * transition faint, the current state's ways out lit, the last move bold. Generic: it reads only the generated
 * XState config and the rules' states. Left to right whatever the language (`ForceLTR`): it is a drawing.
 */
export default function RingDiagram({ def, current, last }: { def: MachineDef; current: string; last: Move | undefined }) {
  const { t } = useTranslation();
  const c = diagramColours(useTheme());
  const states = def.rules.states;
  const parents = [...new Set(states.map((s) => s.parent).filter((p): p is string => Boolean(p)))];
  const pos: Record<string, { x: number; y: number }> = {};
  states.forEach((s, i) => {
    const a = (2 * Math.PI * i) / states.length - Math.PI / 2;
    pos[s.id] = { x: W / 2 + R * 1.25 * Math.cos(a), y: H / 2 + R * Math.sin(a) };
  });
  const edges = configEdges(def);
  const isLast = (e: { from: string; to: string }) => last !== undefined && last.moved && e.from === last.from && e.to === last.to;
  const line = (e: { from: string; to: string }, kind: "faint" | "out" | "last") => {
    const p = pos[e.from];
    const q = pos[e.to];
    if (!p || !q) return null;
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    const stroke = kind === "last" ? c.last : kind === "out" ? c.lit : c.faint;
    return (
      <line
        key={`${kind}-${e.from}-${e.to}`}
        x1={p.x + (dx / d) * 30}
        y1={p.y + (dy / d) * 22}
        x2={q.x - (dx / d) * 34}
        y2={q.y - (dy / d) * 24}
        style={{ stroke, strokeWidth: kind === "last" ? 3 : kind === "out" ? 1.4 : 1 }}
        markerEnd={kind === "last" ? "url(#machine-ring-arrow-last)" : kind === "out" ? "url(#machine-ring-arrow)" : undefined}
      />
    );
  };

  return (
    <ForceLTR>
      <Box sx={{ border: 1, borderColor: "divider", borderRadius: 1, bgcolor: "background.default" }}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={t("machines.diagram.ringLabel", { count: states.length, state: current })}
          data-testid="machine-ring"
          style={{ width: "100%", maxHeight: H, display: "block" }}
        >
          <defs>
            <marker id="machine-ring-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" style={{ fill: c.lit }} />
            </marker>
            <marker id="machine-ring-arrow-last" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" style={{ fill: c.last }} />
            </marker>
          </defs>
          {edges.map((e) => line(e, "faint"))}
          {edges.filter((e) => e.from === current && !isLast(e)).map((e) => line(e, "out"))}
          {edges.filter(isLast).map((e) => line(e, "last"))}
          {states.map((s) => {
            const p = pos[s.id];
            const isCurrent = s.id === current;
            const isPrev = last !== undefined && last.moved && s.id === last.from;
            return (
              <g key={s.id} data-testid={`machine-ring-node-${s.id}`} data-current={isCurrent || undefined}>
                <rect
                  x={p.x - NW / 2}
                  y={p.y - NH / 2}
                  width={NW}
                  height={NH}
                  rx={8}
                  style={{
                    fill: isCurrent ? c.current : c.nodeFill,
                    stroke: isCurrent ? c.current : isPrev ? c.previous : c.nodeStroke,
                    strokeWidth: isPrev ? 2 : 1.2,
                  }}
                />
                <text
                  x={p.x}
                  y={p.y + 4}
                  textAnchor="middle"
                  style={{ fontSize: 12, fill: isCurrent ? c.currentText : c.text, fontWeight: isCurrent ? 600 : 400 }}
                >
                  {s.parent ? `${s.parent}.` : ""}
                  {s.id}
                </text>
              </g>
            );
          })}
          <text x={8} y={H - 8} style={{ fontSize: 10, fill: c.muted }}>
            {t("machines.diagram.ringLegend", { count: edges.length })}
            {parents.length > 0 ? ` · ${t("machines.diagram.parents", { parents: parents.join(", ") })}` : ""}
          </text>
        </svg>
      </Box>
    </ForceLTR>
  );
}
