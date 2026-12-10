import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";

import { PanelTabs, tabPanelProps } from "../../../design-system/components/tabs";
import { EmptyState } from "../../../design-system/components/states";
import { SplitPanes } from "../../../design-system/patterns/layout";
import ScreenHeader from "../../shared/ScreenHeader";
import { linearModel, mainPathMeta } from "../linear/linearModel";
import MachineMap from "../map/MachineMap";
import { machineTreeOf } from "../map/machineTree";
import { MACHINES } from "../machineData";
import { activeIds, eventsOf } from "../playground/chartModel";
import CodePane, { type Example } from "../playground/CodePane";
import { compileMachine, type Compiled, type CompileError } from "../playground/compile";
import { STARTER_CODE } from "../playground/examples";
import { PlaygroundSession } from "../playground/session";
import ContextTab from "./ContextTab";
import type { ControlsInput } from "./controlsModel";
import { exampleEntries, exampleTrailOf, type ExampleEntry } from "./exampleTree";
import GraphTab, { type ChartView } from "./GraphTab";
import { INITIAL_GRAPH_ZOOMS } from "./graphZoom";
import SnapshotTab from "./SnapshotTab";
import StatusTab from "./StatusTab";
import PlaygroundSidebar, { RAIL_WIDTH_PX } from "./PlaygroundSidebar";
import { readCode, readSaved, storeCode } from "./storage";

/** The tabs, in order; the one on screen is the address's `?tab=` (the first when it names none). */
const PLAYGROUND_TABS = ["code", "graph", "map", "status", "context", "snapshot"] as const;
type PlaygroundTab = (typeof PLAYGROUND_TABS)[number];

const tabOf = (value: string | null): PlaygroundTab => (PLAYGROUND_TABS as readonly string[]).includes(value ?? "") ? (value as PlaygroundTab) : "code";
/** The Graph tab's view is the address's `?view=`: Linear unless it says `statechart`. */
const viewOf = (value: string | null): ChartView => (value === "statechart" ? "statechart" : "linear");
/** The sidebar (Controls and Examples) is a rail when the address says `?examples=0`, wide at `1`; with neither, a rail below `md`. */
const sidebarCollapsedOf = (value: string | null, narrow: boolean) => (value === "0" ? true : value === "1" ? false : narrow);

/** The opened sidebar's first width, in px, and the narrowest either pane gets (less below `md`, where room is short). */
const SIDEBAR_WIDTH_PX = 380;
const MIN_PANE_PX = 260;
const NARROW_MIN_PANE_PX = 160;

/** The code recompiles this long after the last keystroke (as in the Playground). */
const COMPILE_DELAY_MS = 400;
/** The tabs' and their panels' ids (`tabPanelProps`). */
const ID_PREFIX = "playground-tabs";

const noSubscribe = () => () => {};
const noVersion = () => 0;

/**
 * **The Playground, tabbed** (`/machines/playground-tabs`): the Playground's machine — the same code, kept under
 * the same key, so both pages open on the same machine — seen a tab at a time, each across the page: *Code* (the
 * Playground's `CodePane`), *Graph* (the Linear view or the statechart), *Map* (the machine as a tree, after the chess
 * app's map: `../map/MachineMap.tsx`), *Status* (the state, the actor's status, the
 * event log, child actors), *Context* and *Snapshot*. The tab and the graph's view are in the address
 * (`?tab=graph&view=linear`), so nothing new is stored.
 *
 * **The sidebar** (`PlaygroundSidebar`) sits at the work area's inline end, there whichever tab is open, two sections
 * stacked, each folding to its header: **Controls** (`ControlsSection`: the state, the actor's status, the events it
 * can take, the payload, Back and Reset; folded, one line saying the state and how many events it can take) over
 * **Examples** (a folder tree, `exampleTree.ts`). The whole of it narrows to a rail — a Controls popover and an
 * Examples menu — which is in the address too (`?examples=0`, the key it had when it held the examples alone). Opened,
 * its width is dragged (or moved from the keyboard) by the separator on its inner border (`SplitPanes`), up to half the
 * work area; it is not stored, and folding to the rail and back keeps it — the tabs' content is not remounted. The
 * Code tab keeps its Examples menu, the same examples named with their folders. One simulation session for the page, made from the compiled machine (`session.ts`, as the Playground's):
 * switching tabs never restarts it; only a new machine, Back, Reset or Restore replaces it.
 */
export default function PlaygroundTabsMain() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const tab = tabOf(params.get("tab"));
  const view = viewOf(params.get("view"));
  const narrow = useMediaQuery(useTheme().breakpoints.down("md"), { noSsr: true });
  const sidebarCollapsed = sidebarCollapsedOf(params.get("examples"), narrow);
  // The work area's width, measured: the sidebar is never wider than half of it.
  const workRef = useRef<HTMLDivElement>(null);
  const [workWidth, setWorkWidth] = useState(0);
  useLayoutEffect(() => {
    const work = workRef.current;
    if (work === null) return;
    const measure = () => setWorkWidth(work.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(work);
    return () => observer.disconnect();
  }, []);

  // The first compile happens at once, so the page opens on a machine.
  const [first] = useState(() => {
    const code = readCode(STARTER_CODE);
    return { code, result: compileMachine(code) };
  });
  const [code, setCode] = useState(first.code);
  const [compiled, setCompiled] = useState<Compiled | null>(first.result.ok ? first.result.value : null);
  const [error, setError] = useState<CompileError | null>(first.result.ok ? null : first.result.error);
  const [session, setSession] = useState<PlaygroundSession | null>(() => (first.result.ok ? new PlaygroundSession(first.result.value.machine) : null));
  const [payloadText, setPayloadText] = useState("");
  // The Graph tab's zoom, each view's own, for the page's life.
  const [graphZooms, setGraphZooms] = useState(INITIAL_GRAPH_ZOOMS);
  const [saved, setSaved] = useState<unknown>(readSaved);
  const compiledCode = useRef(first.code);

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

  // The session's actor lives as long as the session is the page's — whichever tab is open.
  useEffect(() => {
    if (session === null) return;
    session.start();
    return () => session.stop();
  }, [session]);
  useSyncExternalStore(session?.subscribe ?? noSubscribe, session?.getVersion ?? noVersion);

  const setParam = (key: string, value: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set(key, value);
        return next;
      },
      { replace: true },
    );

  const pick = (text: string) => {
    setCode(text);
    apply(text);
  };
  const exampleList = useMemo(() => exampleEntries(MACHINES), []);
  // The last example whose code was loaded on demand (a Settle machine's), so it is marked while the code equals it.
  const [loaded, setLoaded] = useState<{ id: string; code: string } | null>(null);
  const pickExample = (entry: ExampleEntry) => {
    if (entry.code !== undefined) {
      pick(entry.code);
      return;
    }
    void entry.load().then((text) => {
      if (text === null) return;
      setLoaded({ id: entry.id, code: text });
      pick(text);
    });
  };
  const currentExample = exampleList.find((entry) => entry.code !== undefined && entry.code === code)?.id ?? (loaded?.code === code ? loaded.id : undefined);
  const examples: Example[] = exampleList.map((entry) => ({ id: entry.id, label: exampleTrailOf(entry, t), pick: () => pickExample(entry) }));

  const snapshot = session?.snapshot ?? null;
  const machine = session?.machine ?? null;
  const active = useMemo(() => (machine !== null && snapshot !== null ? activeIds(machine, snapshot.value) : []), [machine, snapshot]);
  const activeSet = useMemo(() => new Set(active), [active]);
  const events = machine !== null && snapshot?.status === "active" ? eventsOf(machine, active) : [];
  const linear = useMemo(() => (compiled === null ? null : linearModel(compiled.chart, { mainPath: mainPathMeta(compiled.machine) })), [compiled]);
  const mapTree = useMemo(() => (compiled === null ? null : machineTreeOf(compiled.chart, { mainPath: mainPathMeta(compiled.machine) })), [compiled]);
  const entries = session?.entries;
  const visited = useMemo(() => {
    const out = new Set<string>();
    if (machine === null || entries === undefined) return out;
    for (const entry of entries) if (entry.value !== null) for (const id of activeIds(machine, entry.value)) out.add(id);
    return out;
  }, [machine, entries]);
  const payloads = compiled?.payloads ?? {};
  const sampleEvent = (type: string) => ({ type, ...(payloads[type] ?? {}) });
  const controls: ControlsInput = { session, events, payloads, payloadText, onPayloadText: setPayloadText, onReplace: setSession };

  const content = (() => {
    switch (tab) {
      case "code":
        return <CodePane code={code} onChange={setCode} compiled={compiled} error={error} examples={examples} />;
      case "graph":
        return (
          <GraphTab
            compiled={compiled}
            session={session}
            linear={linear}
            view={view}
            onView={(next) => setParam("view", next)}
            zooms={graphZooms}
            onZooms={setGraphZooms}
            active={activeSet}
            visited={visited}
            sampleEvent={sampleEvent}
          />
        );
      case "map":
        return compiled === null || session === null || mapTree === null ? (
          <EmptyState testId="playground-tabs-map-none">{t("machines.playground.chart.none")}</EmptyState>
        ) : (
          <MachineMap
            chart={compiled.chart}
            tree={mapTree}
            active={activeSet}
            visited={visited}
            canSend={(type) => session.can(sampleEvent(type))}
            onSend={(type) => session.send(sampleEvent(type))}
            testId="playground-tabs-map"
          />
        );
      default:
        if (session === null) return null;
        if (tab === "status") return <StatusTab session={session} />;
        if (tab === "context") return <ContextTab session={session} />;
        return <SnapshotTab session={session} saved={saved} onSaved={setSaved} onReplace={setSession} />;
    }
  })();

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: { md: "100%" }, minHeight: 0 }}>
      <ScreenHeader title={t("pages.machinesPlaygroundTabs")} subtitle={t("machines.playgroundTabs.subtitle")} />
      <Box ref={workRef} sx={{ flex: 1, minHeight: 480, display: "flex", border: 1, borderColor: "divider", borderRadius: 1, overflow: "hidden" }}>
        <SplitPanes
          middle={
            <Box sx={{ height: "100%", minHeight: 0, display: "flex", flexDirection: "column" }}>
              <PanelTabs
                tabs={PLAYGROUND_TABS.map((id) => ({ id, label: t(`machines.playgroundTabs.tabs.${id}`) }))}
                value={tab}
                onChange={(id) => setParam("tab", id)}
                size="tall"
                fullWidth={false}
                ariaLabel={t("machines.playgroundTabs.tabsLabel")}
                idPrefix={ID_PREFIX}
                testId="playground-tabs-strip"
              />
              <Box {...tabPanelProps(ID_PREFIX, tab)} data-testid={`playground-tabs-panel-${tab}`} sx={{ flex: 1, minHeight: 0, overflow: tab === "code" || tab === "map" ? "hidden" : "auto" }}>
                {content}
              </Box>
            </Box>
          }
          end={
            <PlaygroundSidebar
              controls={controls}
              entries={exampleList}
              currentId={currentExample}
              onPick={pickExample}
              collapsed={sidebarCollapsed}
              onToggleCollapsed={() => setParam("examples", sidebarCollapsed ? "1" : "0")}
            />
          }
          endWidth={SIDEBAR_WIDTH_PX}
          minWidth={narrow ? NARROW_MIN_PANE_PX : MIN_PANE_PX}
          maxWidth={workWidth > 0 ? Math.floor(workWidth / 2) : undefined}
          endFixedWidth={sidebarCollapsed ? RAIL_WIDTH_PX : undefined}
          endSeparatorLabel={t("machines.playgroundTabs.sidebar.resize")}
          testId="playground-tabs-panes"
        />
      </Box>
    </Box>
  );
}
