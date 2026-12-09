import { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import { useTranslation } from "react-i18next";
import type { AnyStateMachine } from "xstate";

import { SegmentedToggle, SelectField } from "../../design-system/components/forms";
import { Panel } from "../../design-system/components/surfaces";
import type { MachineDef, Move } from "./engine";
import { makeMachine } from "./engine";
import LayeredDiagram, { type EdgeMode, type LayerDirection } from "./LayeredDiagram";
import LinearDiagram from "./linear/LinearDiagram";
import { linearModel } from "./linear/linearModel";
import { chartOf } from "./playground/chartModel";
import RingDiagram from "./RingDiagram";

type View = "layered" | "ring" | "linear";

const noSend = () => false;
const ignore = () => {};

/**
 * **The three diagrams**: the layered statechart of one-fact edges (the default; its edge mode and direction), the
 * ring of every generated transition, and the Linear view (`linear/`): the rules' states in order as the main path,
 * the decided state current, the states seen in the move log done. The first two mark the current state, where the
 * last move came from and the move. Nothing is sent from a diagram here: facts move this machine.
 */
export default function Diagrams({ def, current, log }: { def: MachineDef; current: string; log: readonly Move[] }) {
  const { t } = useTranslation();
  const [view, setView] = useState<View>("layered");
  const [mode, setMode] = useState<EdgeMode>("here");
  const [direction, setDirection] = useState<LayerDirection>("RIGHT");
  const last = log[0];

  // The generated config as a statechart (its states named `<machine id>.<state>`), along the rules' states.
  const linear = useMemo(() => {
    // The config is data (its state value untyped): read as any machine.
    const chart = chartOf(makeMachine(def) as unknown as AnyStateMachine);
    const model = linearModel(chart, { mainPath: def.rules.states.map((s) => s.id) });
    const idOf = new Map(chart.nodes.filter((n) => n.parent === chart.rootId).map((n) => [n.key, n.id]));
    return { model, rootId: chart.rootId, idOf };
  }, [def]);
  const linearIds = (states: Iterable<string>) => {
    const out = new Set<string>();
    for (const state of states) {
      const id = linear.idOf.get(state);
      if (id !== undefined) out.add(id);
    }
    return out;
  };

  return (
    <Panel title={t("machines.diagram.title")} testId="machine-diagram">
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5 }}>
        <SegmentedToggle<View>
          options={[
            { value: "layered", label: t("machines.diagram.layered") },
            { value: "ring", label: t("machines.diagram.ring") },
            { value: "linear", label: t("machines.diagram.linear") },
          ]}
          value={view}
          onChange={setView}
          ariaLabel={t("machines.diagram.view")}
          testId="machine-diagram-view"
        />
        {view === "layered" && (
          <>
            <SelectField
              label={t("machines.diagram.edges")}
              value={mode}
              onChange={(value) => setMode(value as EdgeMode)}
              options={[
                { value: "here", label: t("machines.diagram.edgesHere") },
                { value: "one-fact", label: t("machines.diagram.edgesOneFact") },
                { value: "seen", label: t("machines.diagram.edgesSeen") },
              ]}
              testId="machine-diagram-edges"
            />
            <SegmentedToggle<LayerDirection>
              options={[
                { value: "RIGHT", label: t("machines.diagram.right") },
                { value: "DOWN", label: t("machines.diagram.down") },
              ]}
              value={direction}
              onChange={setDirection}
              ariaLabel={t("machines.diagram.direction")}
              testId="machine-diagram-direction"
            />
          </>
        )}
      </Box>
      {view === "linear" ? (
        <LinearDiagram
          model={linear.model}
          active={new Set([linear.rootId, ...linearIds([current])])}
          visited={linearIds(log.flatMap((m) => [m.from, m.to]))}
          finished={false}
          canSend={noSend}
          onSend={ignore}
          testId="machine-linear"
        />
      ) : view === "ring" ? (
        <RingDiagram def={def} current={current} last={last} />
      ) : (
        <LayeredDiagram def={def} current={current} last={last} log={log} mode={mode} direction={direction} />
      )}
    </Panel>
  );
}
