import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";

import { PanelTabs, tabPanelProps } from "../../../design-system/components/tabs";
import ScreenHeader from "../../shared/ScreenHeader";
import { linearModel, mainPathMeta } from "../linear/linearModel";
import { MACHINES } from "../machineData";
import { activeIds, eventsOf } from "../playground/chartModel";
import CodePane, { type Example } from "../playground/CodePane";
import { compileMachine, type Compiled, type CompileError } from "../playground/compile";
import { STARTER_CODE } from "../playground/examples";
import { PlaygroundSession } from "../playground/session";
import ContextTab from "./ContextTab";
import ControlsBar from "./ControlsBar";
import { exampleEntries, exampleTrailOf, type ExampleEntry } from "./exampleTree";
import ExamplesSidebar from "./ExamplesSidebar";
import GraphTab, { type ChartView } from "./GraphTab";
import SnapshotTab from "./SnapshotTab";
import StatusTab from "./StatusTab";
import { readCode, readSaved, storeCode } from "./storage";

/** The tabs, in order; the one on screen is the address's `?tab=` (the first when it names none). */
const PLAYGROUND_TABS = ["code", "graph", "status", "context", "snapshot"] as const;
type PlaygroundTab = (typeof PLAYGROUND_TABS)[number];

const tabOf = (value: string | null): PlaygroundTab => (PLAYGROUND_TABS as readonly string[]).includes(value ?? "") ? (value as PlaygroundTab) : "code";
/** The Graph tab's view is the address's `?view=`: Linear unless it says `statechart`. */
const viewOf = (value: string | null): ChartView => (value === "statechart" ? "statechart" : "linear");
/** The Examples sidebar is a rail when the address says `?examples=0`, wide at `1`; with neither, a rail below `md`. */
const examplesCollapsedOf = (value: string | null, narrow: boolean) => (value === "0" ? true : value === "1" ? false : narrow);

/** The code recompiles this long after the last keystroke (as in the Playground). */
const COMPILE_DELAY_MS = 400;
/** The tabs' and their panels' ids (`tabPanelProps`). */
const ID_PREFIX = "playground-tabs";

const noSubscribe = () => () => {};
const noVersion = () => 0;

/**
 * **The Playground, tabbed** (`/machines/playground-tabs`): the Playground's machine — the same code, kept under
 * the same key, so both pages open on the same machine — seen a tab at a time, each across the page: *Code* (the
 * Playground's `CodePane`), *Graph* (the Linear view or the statechart), *Status* (the state, the actor's status, the
 * event log, child actors), *Context* and *Snapshot*. The tab and the graph's view are in the address
 * (`?tab=graph&view=linear`), so nothing new is stored.
 *
 * **The controls** (`ControlsBar`) sit between the tabs' strip and the tab, there whichever is open: the events the
 * actor can take, the payload, Back and Reset — collapsible to one line (the state and how many events it can
 * take). **The Examples sidebar** (`ExamplesSidebar`) sits at the work area's inline end: the examples as a folder
 * tree (`exampleTree.ts`), narrowing to a rail, which is in the address too (`?examples=0`); the Code tab keeps its
 * Examples menu, the same examples named with their folders. One simulation session for the page, made from the compiled machine (`session.ts`, as the Playground's):
 * switching tabs never restarts it; only a new machine, Back, Reset or Restore replaces it.
 */
export default function PlaygroundTabsMain() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const tab = tabOf(params.get("tab"));
  const view = viewOf(params.get("view"));
  const narrow = useMediaQuery(useTheme().breakpoints.down("md"), { noSsr: true });
  const examplesCollapsed = examplesCollapsedOf(params.get("examples"), narrow);

  // The first compile happens at once, so the page opens on a machine.
  const [first] = useState(() => {
    const code = readCode(STARTER_CODE);
    return { code, result: compileMachine(code) };
  });
  const [code, setCode] = useState(first.code);
  const [compiled, setCompiled] = useState<Compiled | null>(first.result.ok ? first.result.value : null);
  const [error, setError] = useState<CompileError | null>(first.result.ok ? null : first.result.error);
  const [session, setSession] = useState<PlaygroundSession | null>(() => (first.result.ok ? new PlaygroundSession(first.result.value.machine) : null));
  const [controlsOpen, setControlsOpen] = useState(true);
  const [payloadText, setPayloadText] = useState("");
  const [fit, setFit] = useState(true);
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
  const entries = session?.entries;
  const visited = useMemo(() => {
    const out = new Set<string>();
    if (machine === null || entries === undefined) return out;
    for (const entry of entries) if (entry.value !== null) for (const id of activeIds(machine, entry.value)) out.add(id);
    return out;
  }, [machine, entries]);
  const payloads = compiled?.payloads ?? {};
  const sampleEvent = (type: string) => ({ type, ...(payloads[type] ?? {}) });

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
            fit={fit}
            onFit={setFit}
            active={activeSet}
            visited={visited}
            sampleEvent={sampleEvent}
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
      <Box sx={{ flex: 1, minHeight: 480, display: "flex", border: 1, borderColor: "divider", borderRadius: 1, overflow: "hidden" }}>
        <Box sx={{ flex: 1, minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column" }}>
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
          <ControlsBar
            session={session}
            events={events}
            payloads={payloads}
            payloadText={payloadText}
            onPayloadText={setPayloadText}
            onReplace={setSession}
            open={controlsOpen}
            onToggle={() => setControlsOpen(!controlsOpen)}
          />
          <Box {...tabPanelProps(ID_PREFIX, tab)} data-testid={`playground-tabs-panel-${tab}`} sx={{ flex: 1, minHeight: 0, overflow: tab === "code" ? "hidden" : "auto" }}>
            {content}
          </Box>
        </Box>
        <ExamplesSidebar
          entries={exampleList}
          currentId={currentExample}
          onPick={pickExample}
          collapsed={examplesCollapsed}
          onToggleCollapsed={() => setParam("examples", examplesCollapsed ? "1" : "0")}
        />
      </Box>
    </Box>
  );
}
