import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";

import { SelectField } from "../../../design-system/components/forms";
import { PanelTabs, tabPanelProps } from "../../../design-system/components/tabs";
import { EmptyState } from "../../../design-system/components/states";
import { SplitPanes } from "../../../design-system/patterns/layout";
import ScreenHeader from "../../shared/ScreenHeader";
import { linearModel, mainPathMeta } from "../linear/linearModel";
import MachineMap from "../map/MachineMap";
import { machineTreeOf } from "../map/machineTree";
import { MACHINES } from "../machineData";
import { activeIds, eventsOf, valueText } from "../playground/chartModel";
import CodePane, { type Example } from "../playground/CodePane";
import { compileMachine, type Compiled, type CompileError } from "../playground/compile";
import type { PlaygroundSession } from "../playground/session";
import ContextTab from "../playground-tabs/ContextTab";
import type { ControlsInput } from "../playground-tabs/controlsModel";
import { exampleTrailOf } from "../playground-tabs/exampleTree";
import GraphTab, { type ChartView } from "../playground-tabs/GraphTab";
import { INITIAL_GRAPH_ZOOMS } from "../playground-tabs/graphZoom";
import PlaygroundSidebar, { RAIL_WIDTH_PX } from "../playground-tabs/PlaygroundSidebar";
import SnapshotTab from "../playground-tabs/SnapshotTab";
import StatusTab from "../playground-tabs/StatusTab";
import { actorsOf, chartFor, pickActor, ROOT_KEY } from "../runtime-v1/actors";
import { RuntimeSession } from "../runtime-v1/session";
import { RUNTIME_V2_DRAFT } from "./draftMachine";
import { exampleRoute } from "./exampleNav";
import { runtimeV2ExampleEntries } from "./examples";
import GroupedControlsEvents from "./GroupedControlsEvents";
import { readCode, readSaved, storeCode, storeSaved } from "./storage";

/** The tabs, in order; the one on screen is the address's `?tab=` (the first when it names none). */
const RUNTIME_TABS = ["code", "graph", "map", "status", "context", "snapshot"] as const;
type RuntimeTab = (typeof RUNTIME_TABS)[number];

const tabOf = (value: string | null): RuntimeTab => (RUNTIME_TABS as readonly string[]).includes(value ?? "") ? (value as RuntimeTab) : "code";
/** The Graph tab's view is the address's `?view=`: Linear unless it says `statechart`. */
const viewOf = (value: string | null): ChartView => (value === "statechart" ? "statechart" : "linear");
/**
 * The sidebar (the controls) is a rail when the address says `?examples=0`, wide at `1`; with neither, a rail below
 * `md`. The parameter keeps its name from when the sidebar held the examples too, so the addresses already shared
 * still open it as they did.
 */
const sidebarCollapsedOf = (value: string | null, narrow: boolean) => (value === "0" ? true : value === "1" ? false : narrow);

/** The opened sidebar's first width, in px, and the narrowest either pane gets (less below `md`). */
const SIDEBAR_WIDTH_PX = 380;
const MIN_PANE_PX = 260;
const NARROW_MIN_PANE_PX = 160;

/** The code recompiles this long after the last keystroke (as in the Playground). */
const COMPILE_DELAY_MS = 400;
/** The tabs' and their panels' ids (`tabPanelProps`). */
const ID_PREFIX = "runtime-v2";

const noSubscribe = () => () => {};

/** A session of `machine`, its root registered under the machine's id (`system.get("issue")` for the draft). */
const sessionOf = (machine: Compiled["machine"]) => RuntimeSession.of(machine, { systemId: machine.id });
const noVersion = () => 0;

/**
 * **Runtime v2** (`/`, and `/examples/<id>` with an example loaded): Runtime v1 (`../runtime-v1/RuntimeV1Main.tsx`) — the tabbed Playground
 * seen from any actor of the machine, its actor picker, session and views imported as they are — opening on a
 * **reworked draft** (`draftMachine.ts`: namespaced events, one station at the root, runs as requests to it, gates as
 * parallel prerequisites). What differs from v1:
 * - **its own code and snapshot** (`storage.ts`'s keys), and its own examples: the v2 draft first, the one it opens
 *   on while nothing is saved, then v1's list (v1's draft and the Playground's, in their folders);
 * - **its examples are addresses**, in the shell's sidebar (`exampleNav.ts`): opening `/examples/<id>` loads that
 *   example as picking it did (the saved code replaced, a new session), and the Code tab's menu goes there too. Once
 *   the code is edited away from the example the address goes back to `/`, so a reload keeps the edits rather than
 *   loading the example again;
 * - **the root registered by its machine's id** (`systemId`), so the draft's station answers the issue by
 *   `system.get("issue")`, as the app would `issue:JSW-120`;
 * - **the controls grouped by namespace** (`GroupedControlsEvents`, `eventGroups.ts`): the picked actor's events
 *   under `EVENTS.USER`, `EVENTS.SIM`, `EVENTS.FACTS`…, those only machines send each other behind a switch, off at
 *   first.
 */
export default function RuntimeV2Main() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { search } = useLocation();
  // The example the address names (`/examples/<id>`), if any: the route's child is matched, the page is its parent.
  const { exampleId } = useParams();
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
    const code = readCode(RUNTIME_V2_DRAFT);
    return { code, result: compileMachine(code) };
  });
  const [code, setCode] = useState(first.code);
  const [compiled, setCompiled] = useState<Compiled | null>(first.result.ok ? first.result.value : null);
  const [error, setError] = useState<CompileError | null>(first.result.ok ? null : first.result.error);
  const [session, setSession] = useState<RuntimeSession | null>(() => (first.result.ok ? sessionOf(first.result.value.machine) : null));
  const [payloadText, setPayloadText] = useState("");
  // The Graph tab's zoom, each view's own, for the page's life.
  const [graphZooms, setGraphZooms] = useState(INITIAL_GRAPH_ZOOMS);
  const [saved, setSaved] = useState<unknown>(readSaved);
  // The controls' "Show internal events" switch: the page's, so the sidebar and the rail's popover agree.
  const [showInternal, setShowInternal] = useState(false);
  const compiledCode = useRef(first.code);

  const apply = (text: string) => {
    compiledCode.current = text;
    storeCode(text);
    const result = compileMachine(text);
    if (result.ok) {
      setCompiled(result.value);
      setError(null);
      setSession(sessionOf(result.value.machine));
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

  // Back, Reset and Restore hand over a new session (the tabbed Playground's components type it as theirs).
  const replace = (next: PlaygroundSession) => {
    if (next instanceof RuntimeSession) setSession(next.root());
  };

  const exampleList = useMemo(() => runtimeV2ExampleEntries(MACHINES), []);
  // The example last loaded from the address, and its code: while the code equals it, the address stays on it.
  const [loaded, setLoaded] = useState<{ id: string; code: string } | null>(null);
  /** Back to `/`, the page's query kept: the address names no example. An effect's event, so the query is no dependency. */
  const leaveExample = useEffectEvent(() => navigate({ pathname: "/", search }, { replace: true }));

  // An example's address loads it, as picking it did: the code replaced (and stored), a new session. An unknown id
  // goes back to `/`; one whose code is gone (a Settle machine no longer generated) leaves the page as it is.
  useEffect(() => {
    if (exampleId === undefined) return;
    const entry = exampleList.find((candidate) => candidate.id === exampleId);
    if (entry === undefined) {
      leaveExample();
      return;
    }
    let current = true;
    void entry.load().then((text) => {
      // Another address since (Back, Forward, another example): its own load wins.
      if (!current || text === null) return;
      setLoaded({ id: entry.id, code: text });
      setCode(text);
      apply(text);
    });
    return () => {
      current = false;
    };
    // `apply` only sets state: the address's example is the one dependency.
  }, [exampleId, exampleList]);

  // Edited away from the example its address names: back to `/`, so the address says what the editor holds.
  useEffect(() => {
    if (exampleId !== undefined && loaded?.id === exampleId && code !== loaded.code) leaveExample();
  }, [code, exampleId, loaded]);

  // The Code tab's menu goes to the example's address, as the sidebar's link does (the page's query kept).
  const examples: Example[] = exampleList.map((entry) => ({
    id: entry.id,
    label: exampleTrailOf(entry, t),
    pick: () => navigate({ pathname: exampleRoute(entry.id), search }),
  }));

  // The actor picker: the live machine actors, and the one picked — the root once the picked one is gone.
  const [actorKey, setActorKey] = useState(ROOT_KEY);
  const rootSnapshot = session?.snapshot ?? null;
  const actors = session === null ? [] : actorsOf(session.machine, rootSnapshot);
  const picked = actors.length === 0 ? null : pickActor(actors, actorKey);
  // Only once the session runs: a new session's first render has no children yet, and Back keeps the pick.
  if (rootSnapshot !== null && picked !== null && picked.key !== actorKey) setActorKey(picked.key);
  // The session seen from the picked actor: the same object while that actor runs (`RuntimeSession.at`).
  const actor = session === null || picked === null ? null : session.at(picked.path);
  // Each actor in the picker, with its source and its state (read here, before the memos below).
  const actorOptions = actors.map((entry) => {
    const state = entry.key === ROOT_KEY ? rootSnapshot : (session?.at(entry.path).snapshot ?? null);
    return {
      value: entry.key,
      label: entry.depth === 0 ? t("machines.runtimeV1.actor.root", { id: entry.id }) : entry.id,
      secondary: [entry.src !== entry.id ? entry.src : null, state === null ? null : valueText(state.value)].filter((x) => x !== null).join(" · "),
      level: entry.depth,
    };
  });
  const snapshot = actor?.snapshot ?? null;
  const machine = actor?.machine ?? null;
  const entries = actor?.entries;
  // The picked actor's machine as the views take it: the compiled root's, or a child's with its own chart.
  const actorCompiled = useMemo((): Compiled | null => {
    if (compiled === null || machine === null) return null;
    if (machine === compiled.machine) return compiled;
    const chart = chartFor(machine);
    return chart === null ? null : { ...compiled, machine, chart };
  }, [compiled, machine]);
  const active = useMemo(() => (machine !== null && snapshot !== null ? activeIds(machine, snapshot.value) : []), [machine, snapshot]);
  const activeSet = useMemo(() => new Set(active), [active]);
  const events = machine !== null && snapshot?.status === "active" ? eventsOf(machine, active) : [];
  const linear = useMemo(() => (actorCompiled === null ? null : linearModel(actorCompiled.chart, { mainPath: mainPathMeta(actorCompiled.machine) })), [actorCompiled]);
  const mapTree = useMemo(() => (actorCompiled === null ? null : machineTreeOf(actorCompiled.chart, { mainPath: mainPathMeta(actorCompiled.machine) })), [actorCompiled]);
  const visited = useMemo(() => {
    const out = new Set<string>();
    if (machine === null || entries === undefined) return out;
    for (const entry of entries) if (entry.value !== null) for (const id of activeIds(machine, entry.value)) out.add(id);
    return out;
  }, [machine, entries]);
  const payloads = compiled?.payloads ?? {};
  const sampleEvent = (type: string) => ({ type, ...(payloads[type] ?? {}) });
  const controls: ControlsInput = { session: actor, events, payloads, payloadText, onPayloadText: setPayloadText, onReplace: replace };

  const content = (() => {
    switch (tab) {
      case "code":
        return <CodePane code={code} onChange={setCode} compiled={compiled} error={error} examples={examples} />;
      case "graph":
        return (
          <GraphTab
            compiled={actorCompiled}
            session={actor}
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
        return actorCompiled === null || actor === null || mapTree === null ? (
          <EmptyState testId="runtime-v2-map-none">{t("machines.playground.chart.none")}</EmptyState>
        ) : (
          <MachineMap
            // A new actor's map opens at its own scale and place.
            key={actor.machine.id}
            chart={actorCompiled.chart}
            tree={mapTree}
            active={activeSet}
            visited={visited}
            canSend={(type) => actor.can(sampleEvent(type))}
            onSend={(type) => actor.send(sampleEvent(type))}
            testId="runtime-v2-map"
          />
        );
      default:
        if (session === null || actor === null) return null;
        if (tab === "status") return <StatusTab session={actor} />;
        if (tab === "context") return <ContextTab session={actor} />;
        return <SnapshotTab session={session} saved={saved} onSaved={setSaved} onReplace={replace} store={storeSaved} />;
    }
  })();

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: { md: "100%" }, minHeight: 0 }}>
      <ScreenHeader title={t("pages.machinesRuntimeV2")} subtitle={t("machines.runtimeV2.subtitle")} />
      <Box ref={workRef} sx={{ flex: 1, minHeight: 480, display: "flex", border: 1, borderColor: "divider", borderRadius: 1, overflow: "hidden" }}>
        <SplitPanes
          middle={
            <Box sx={{ height: "100%", minHeight: 0, display: "flex", flexDirection: "column" }}>
              {picked !== null && (
                <Box sx={{ flexShrink: 0, px: 1.5, pt: 1.5, pb: 0.5 }}>
                  <SelectField
                    label={t("machines.runtimeV1.actor.label")}
                    value={picked.key}
                    onChange={setActorKey}
                    options={actorOptions}
                    optionDir="auto"
                    helperText={t("machines.runtimeV1.actor.hint")}
                    testId="runtime-v2-actor"
                  />
                </Box>
              )}
              <PanelTabs
                tabs={RUNTIME_TABS.map((id) => ({ id, label: t(`machines.playgroundTabs.tabs.${id}`) }))}
                value={tab}
                onChange={(id) => setParam("tab", id)}
                size="tall"
                fullWidth={false}
                ariaLabel={t("machines.runtimeV1.tabsLabel")}
                idPrefix={ID_PREFIX}
                testId="runtime-v2-strip"
              />
              <Box {...tabPanelProps(ID_PREFIX, tab)} data-testid={`runtime-v2-panel-${tab}`} sx={{ flex: 1, minHeight: 0, overflow: tab === "code" || tab === "map" ? "hidden" : "auto" }}>
                {content}
              </Box>
            </Box>
          }
          end={
            <PlaygroundSidebar
              controls={controls}
              collapsed={sidebarCollapsed}
              onToggleCollapsed={() => setParam("examples", sidebarCollapsed ? "1" : "0")}
              renderEvents={(testId) => <GroupedControlsEvents controls={controls} testId={testId} showInternal={showInternal} onShowInternal={setShowInternal} />}
            />
          }
          endWidth={SIDEBAR_WIDTH_PX}
          minWidth={narrow ? NARROW_MIN_PANE_PX : MIN_PANE_PX}
          maxWidth={workWidth > 0 ? Math.floor(workWidth / 2) : undefined}
          endFixedWidth={sidebarCollapsed ? RAIL_WIDTH_PX : undefined}
          endSeparatorLabel={t("machines.playgroundTabs.sidebar.resize")}
          testId="runtime-v2-panes"
        />
      </Box>
    </Box>
  );
}
