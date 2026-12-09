import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import FitScreenRoundedIcon from "@mui/icons-material/FitScreenRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import { useTranslation } from "react-i18next";

import { SegmentedToggle } from "../../../design-system/components/forms";
import { EmptyState } from "../../../design-system/components/states";
import { IconAction } from "../../../design-system/components/toolbars";
import { SplitPanes } from "../../../design-system/patterns/layout";
import ScreenHeader from "../../shared/ScreenHeader";
import LinearDiagram from "../linear/LinearDiagram";
import { linearModel, mainPathMeta } from "../linear/linearModel";
import { loadMachine, MACHINES } from "../machineData";
import { activeIds, eventsOf } from "./chartModel";
import CodePane, { type Example } from "./CodePane";
import { compileMachine, type Compiled, type CompileError } from "./compile";
import { ORCHESTRATOR_CODE, settleMachineCode, STARTER_CODE } from "./examples";
import { PlaygroundSession } from "./session";
import SimulationPanel from "./SimulationPanel";
import StatechartDiagram from "./StatechartDiagram";

/** Where the editor's code is kept between visits. */
export const CODE_STORAGE_KEY = "app.machines.playground.code";
/** Where the chart's view (Statechart or Linear) is kept. */
export const VIEW_STORAGE_KEY = "app.machines.playground.view";
/** Where the panes' widths are kept (`SplitPanes`). */
export const PANES_STORAGE_KEY = "app.machines.playground.panes";
/** The code recompiles this long after the last keystroke. */
const COMPILE_DELAY_MS = 400;

function readCode(): string {
  try {
    return localStorage.getItem(CODE_STORAGE_KEY) ?? STARTER_CODE;
  } catch {
    return STARTER_CODE;
  }
}

function storeCode(code: string) {
  try {
    localStorage.setItem(CODE_STORAGE_KEY, code);
  } catch {
    // Storage unavailable: the code lives as long as the page.
  }
}

type ChartView = "statechart" | "linear";

function readView(): ChartView {
  try {
    return localStorage.getItem(VIEW_STORAGE_KEY) === "linear" ? "linear" : "statechart";
  } catch {
    return "statechart";
  }
}

function storeView(view: ChartView) {
  try {
    localStorage.setItem(VIEW_STORAGE_KEY, view);
  } catch {
    // Storage unavailable: the view lasts as long as the page.
  }
}

const noSubscribe = () => () => {};
const noVersion = () => 0;

/**
 * **The Playground** (`/machines/playground`): a simplified visual XState editor, after stately.ai's — the
 * machine's code on the left (CodeMirror; Stately's exported TypeScript or a JSON config, `compile.ts`), its
 * chart in the middle — the statechart (ELK, `StatechartDiagram`) or the Linear view (`LinearDiagram`: the main path
 * as a line, branches and substates under it), the choice kept in `localStorage` — the simulation on the right
 * (`SimulationPanel`: events, the log, Back / Reset, the context, the snapshot saved and restored).
 *
 * The code recompiles 400 ms after the last edit and is kept in `localStorage`; an error leaves the last machine
 * that compiled on the chart. Each new machine starts a new simulation session (`session.ts`), whose actor an
 * effect starts and stops. Three resizable panes on a wide window (`SplitPanes`; the simulation can be hidden),
 * stacked on a narrow one.
 */
export default function PlaygroundMain() {
  const { t } = useTranslation();
  const theme = useTheme();
  const narrow = useMediaQuery(theme.breakpoints.down("md"));

  // The first compile happens at once, so the page opens on a chart.
  const [first] = useState(() => {
    const code = readCode();
    return { code, result: compileMachine(code) };
  });
  const [code, setCode] = useState(first.code);
  const [compiled, setCompiled] = useState<Compiled | null>(first.result.ok ? first.result.value : null);
  const [error, setError] = useState<CompileError | null>(first.result.ok ? null : first.result.error);
  const [session, setSession] = useState<PlaygroundSession | null>(() => (first.result.ok ? new PlaygroundSession(first.result.value.machine) : null));
  const [panelOpen, setPanelOpen] = useState(true);
  const [fit, setFit] = useState(true);
  const [view, setView] = useState<ChartView>(readView);
  const compiledCode = useRef(first.code);
  const showPanelRef = useRef<HTMLButtonElement>(null);
  const focusShowPanel = useRef(false);

  const apply = (text: string) => {
    compiledCode.current = text;
    storeCode(text);
    const result = compileMachine(text);
    if (result.ok) {
      setCompiled(result.value);
      setError(null);
      setSession(new PlaygroundSession(result.value.machine));
    } else setError(result.error);
  };

  // Recompile a moment after the last edit (an example is applied at once, so it is already compiled here).
  useEffect(() => {
    if (code === compiledCode.current) return;
    const timer = setTimeout(() => apply(code), COMPILE_DELAY_MS);
    return () => clearTimeout(timer);
    // `apply` only sets state; the text is the one dependency.
  }, [code]);

  // The session's actor lives as long as the session is the one on screen.
  useEffect(() => {
    if (session === null) return;
    session.start();
    return () => session.stop();
  }, [session]);
  useSyncExternalStore(session?.subscribe ?? noSubscribe, session?.getVersion ?? noVersion);

  useEffect(() => {
    if (!panelOpen && focusShowPanel.current) {
      focusShowPanel.current = false;
      showPanelRef.current?.focus();
    }
  }, [panelOpen]);

  const pick = (text: string) => {
    setCode(text);
    apply(text);
  };
  const examples: Example[] = [
    { id: "starter", label: t("machines.playground.code.exampleStarter"), pick: () => pick(STARTER_CODE) },
    { id: "orchestrator", label: t("machines.playground.code.exampleOrchestrator"), pick: () => pick(ORCHESTRATOR_CODE) },
    ...MACHINES.map((m) => ({
      id: `settle-${m.id}`,
      label: t("machines.playground.code.exampleSettle", { title: m.title }),
      pick: () => {
        void loadMachine(m.id).then((def) => {
          if (def !== null) pick(settleMachineCode(def));
        });
      },
    })),
  ];

  const snapshot = session?.snapshot ?? null;
  const machine = session?.machine ?? null;
  const active = useMemo(() => (machine !== null && snapshot !== null ? activeIds(machine, snapshot.value) : []), [machine, snapshot]);
  const activeSet = useMemo(() => new Set(active), [active]);
  const events = machine !== null && snapshot?.status === "active" ? eventsOf(machine, active) : [];
  const linear = useMemo(() => (compiled === null ? null : linearModel(compiled.chart, { mainPath: mainPathMeta(compiled.machine) })), [compiled]);
  const entries = session?.entries;
  const visited = useMemo(() => {
    const out = new Set<string>();
    if (machine === null || entries === undefined) return out;
    for (const entry of entries) if (entry.value !== null) for (const id of activeIds(machine, entry.value)) out.add(id);
    return out;
  }, [machine, entries]);
  const payloads = compiled?.payloads ?? {};
  const sampleEvent = (type: string) => ({ type, ...(payloads[type] ?? {}) });

  const codePane = <CodePane code={code} onChange={setCode} compiled={compiled} error={error} examples={examples} />;

  const chartPane = (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: 1.5, py: 1, minHeight: 48 }}>
        <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600, flex: 1 }}>
          {view === "linear" ? t("machines.playground.chart.linear") : t("machines.playground.chart.title")}
        </Typography>
        <SegmentedToggle<ChartView>
          options={[
            { value: "statechart", label: t("machines.playground.chart.statechart") },
            { value: "linear", label: t("machines.playground.chart.linear") },
          ]}
          value={view}
          onChange={(next) => {
            setView(next);
            storeView(next);
          }}
          ariaLabel={t("machines.playground.chart.view")}
          size="small"
          testId="playground-view"
        />
        {view === "statechart" && (
          <IconAction label={t("machines.playground.chart.fit")} pressed={fit} onClick={() => setFit(!fit)} testId="playground-fit">
            <FitScreenRoundedIcon fontSize="small" />
          </IconAction>
        )}
        {!panelOpen && (
          <Button ref={showPanelRef} size="small" variant="outlined" onClick={() => setPanelOpen(true)}>
            {t("machines.playground.chart.showPanel")}
          </Button>
        )}
      </Box>
      <Box sx={{ flex: 1, minHeight: { xs: "50vh", md: 0 } }}>
        {compiled === null || session === null ? (
          <EmptyState testId="playground-chart-none">{t("machines.playground.chart.none")}</EmptyState>
        ) : view === "linear" && linear !== null ? (
          <LinearDiagram
            model={linear}
            active={activeSet}
            visited={visited}
            finished={snapshot?.status === "done"}
            canSend={(type) => session.can(sampleEvent(type))}
            onSend={(type) => session.send(sampleEvent(type))}
            testId="playground-linear"
          />
        ) : (
          <StatechartDiagram
            chart={compiled.chart}
            active={activeSet}
            canSend={(type) => session.can(sampleEvent(type))}
            onSend={(type) => session.send(sampleEvent(type))}
            fit={fit}
          />
        )}
      </Box>
    </Box>
  );

  const panel =
    panelOpen && session !== null ? (
      <SimulationPanel
        session={session}
        events={events}
        payloads={payloads}
        onSend={(event) => session.send(event)}
        onReplace={setSession}
        onClose={() => {
          focusShowPanel.current = true;
          setPanelOpen(false);
        }}
      />
    ) : undefined;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: { md: "100%" }, minHeight: 0 }}>
      <ScreenHeader title={t("pages.machinesPlayground")} subtitle={t("machines.playground.subtitle")} />
      {narrow ? (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          {codePane}
          {chartPane}
          {panel !== undefined && <Box sx={{ border: 1, borderColor: "divider", borderRadius: 1 }}>{panel}</Box>}
        </Box>
      ) : (
        <Box sx={{ flex: 1, minHeight: 480, border: 1, borderColor: "divider", borderRadius: 1, overflow: "hidden" }}>
          <SplitPanes
            start={codePane}
            middle={chartPane}
            end={panel}
            startWidth={440}
            endWidth={360}
            minWidth={240}
            startSeparatorLabel={t("machines.playground.splitStart")}
            endSeparatorLabel={t("machines.playground.splitEnd")}
            storageKey={PANES_STORAGE_KEY}
            testId="playground-panes"
          />
        </Box>
      )}
    </Box>
  );
}
