import FitScreenRoundedIcon from "@mui/icons-material/FitScreenRounded";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";

import { SegmentedToggle } from "../../../design-system/components/forms";
import { EmptyState } from "../../../design-system/components/states";
import { IconAction } from "../../../design-system/components/toolbars";
import LinearDiagram from "../linear/LinearDiagram";
import type { LinearModel } from "../linear/linearModel";
import type { Compiled } from "../playground/compile";
import type { PlaygroundSession } from "../playground/session";
import StatechartDiagram from "../playground/StatechartDiagram";

export type ChartView = "statechart" | "linear";

/**
 * **The Graph tab**: the machine's chart across the page — the Linear view (`LinearDiagram`) or the statechart
 * (`StatechartDiagram`), the choice the page's (in its address) — the statechart fitted to the pane or at its size;
 * an event's label sends it when the actor can take it now.
 */
export default function GraphTab({
  compiled,
  session,
  linear,
  view,
  onView,
  fit,
  onFit,
  active,
  visited,
  sampleEvent,
}: {
  compiled: Compiled | null;
  session: PlaygroundSession | null;
  linear: LinearModel | null;
  view: ChartView;
  onView: (view: ChartView) => void;
  /** Scale the statechart down to the pane (never up). */
  fit: boolean;
  onFit: (fit: boolean) => void;
  active: ReadonlySet<string>;
  visited: ReadonlySet<string>;
  sampleEvent: (type: string) => { type: string } & Record<string, unknown>;
}) {
  const { t } = useTranslation();

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: 1.5, py: 1, minHeight: 48 }}>
        <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600, flex: 1 }}>
          {view === "linear" ? t("machines.playground.chart.linear") : t("machines.playground.chart.title")}
        </Typography>
        <SegmentedToggle<ChartView>
          options={[
            { value: "linear", label: t("machines.playground.chart.linear") },
            { value: "statechart", label: t("machines.playground.chart.statechart") },
          ]}
          value={view}
          onChange={onView}
          ariaLabel={t("machines.playground.chart.view")}
          size="small"
          testId="playground-tabs-view"
        />
        {view === "statechart" && (
          <IconAction label={t("machines.playground.chart.fit")} pressed={fit} onClick={() => onFit(!fit)} testId="playground-tabs-fit">
            <FitScreenRoundedIcon fontSize="small" />
          </IconAction>
        )}
      </Box>
      <Box sx={{ flex: 1, minHeight: { xs: "50vh", md: 0 } }}>
        {compiled === null || session === null ? (
          <EmptyState testId="playground-tabs-chart-none">{t("machines.playground.chart.none")}</EmptyState>
        ) : view === "linear" && linear !== null ? (
          <LinearDiagram
            model={linear}
            active={active}
            visited={visited}
            finished={session.snapshot?.status === "done"}
            canSend={(type) => session.can(sampleEvent(type))}
            onSend={(type) => session.send(sampleEvent(type))}
            testId="playground-tabs-linear"
          />
        ) : (
          <StatechartDiagram
            chart={compiled.chart}
            active={active}
            canSend={(type) => session.can(sampleEvent(type))}
            onSend={(type) => session.send(sampleEvent(type))}
            fit={fit}
          />
        )}
      </Box>
    </Box>
  );
}
