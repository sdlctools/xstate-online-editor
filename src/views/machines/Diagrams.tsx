import { useState } from "react";
import Box from "@mui/material/Box";
import { useTranslation } from "react-i18next";

import { SegmentedToggle, SelectField } from "../../design-system/components/forms";
import { Panel } from "../../design-system/components/surfaces";
import type { MachineDef, Move } from "./engine";
import LayeredDiagram, { type EdgeMode, type LayerDirection } from "./LayeredDiagram";
import RingDiagram from "./RingDiagram";

type View = "layered" | "ring";

/**
 * **The two diagrams**: the layered statechart of one-fact edges (the default; its edge mode and direction) and
 * the ring of every generated transition. Both mark the current state, where the last move came from and the move.
 */
export default function Diagrams({ def, current, log }: { def: MachineDef; current: string; log: readonly Move[] }) {
  const { t } = useTranslation();
  const [view, setView] = useState<View>("layered");
  const [mode, setMode] = useState<EdgeMode>("here");
  const [direction, setDirection] = useState<LayerDirection>("RIGHT");
  const last = log[0];

  return (
    <Panel title={t("machines.diagram.title")} testId="machine-diagram">
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5 }}>
        <SegmentedToggle<View>
          options={[
            { value: "layered", label: t("machines.diagram.layered") },
            { value: "ring", label: t("machines.diagram.ring") },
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
      {view === "ring" ? (
        <RingDiagram def={def} current={current} last={last} />
      ) : (
        <LayeredDiagram def={def} current={current} last={last} log={log} mode={mode} direction={direction} />
      )}
    </Panel>
  );
}
