import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";

import { useSnackbar } from "../../../design-system/components/feedback";
import { SelectField } from "../../../design-system/components/forms";
import { PanelTabs, tabPanelProps } from "../../../design-system/components/tabs";
import { EmptyState } from "../../../design-system/components/states";
import { SplitPanes } from "../../../design-system/patterns/layout";
import { flowModel } from "../flow/flowModel";
import InputTab from "../input/InputTab";
import InputTabLabel from "../input/InputTabLabel";
import { useInput } from "../input/useInput";
import { linearModel, mainPathMeta } from "../linear/linearModel";
import MachineMap from "../map/MachineMap";
import { machineTreeOf } from "../map/machineTree";
import { activeIds, eventsOf, valueText } from "../playground/chartModel";
import { compileProject, type Compiled, type CompileError } from "../playground/compile";
import type { PlaygroundSession } from "../playground/session";
import ContextTab, { type ContextView } from "../playground-tabs/ContextTab";
import type { ControlsInput } from "../playground-tabs/controlsModel";
import GraphTab, { type ChartView } from "../playground-tabs/GraphTab";
import { INITIAL_GRAPH_ZOOMS } from "../playground-tabs/graphZoom";
import PlaygroundSidebar, { RAIL_WIDTH_PX } from "../playground-tabs/PlaygroundSidebar";
import SnapshotTab from "../playground-tabs/SnapshotTab";
import StatusTab from "../playground-tabs/StatusTab";
import { actorsOf, chartFor, pickActor, ROOT_KEY } from "../runtime-v1/actors";
import { RuntimeSession } from "../runtime-v1/session";
import { usePageTitle } from "../../main/pageTitle";
import { useUnsavedWorkGuard } from "../../main/unsavedWork";
import GroupedControlsEvents from "./GroupedControlsEvents";
import ProjectCodePane from "./ProjectCodePane";
import ProjectHeader from "./ProjectHeader";
import { readSaved, storeSaved } from "./storage";
import FolderView from "./FolderView";
import { useFolderAddress } from "./useFolderAddress";
import { useOpenProject } from "./useOpenProject";

/**
 * The tabs, in order; the one on screen is the address's `?tab=` (the first when it names none). Input is there for a
 * machine that says what its input is.
 */
const RUNTIME_TABS = ["code", "input", "graph", "map", "status", "context", "snapshot"] as const;
type RuntimeTab = (typeof RUNTIME_TABS)[number];

const tabOf = (value: string | null): RuntimeTab => (RUNTIME_TABS as readonly string[]).includes(value ?? "") ? (value as RuntimeTab) : "code";
/** The Graph tab's view is the address's `?view=`: Linear unless it says `flow` or `statechart`. */
const viewOf = (value: string | null): ChartView => (value === "statechart" || value === "flow" ? value : "linear");
/** The Context tab's view is the address's `?context=`: key-value unless it says `json`. */
const contextViewOf = (value: string | null): ContextView => (value === "json" ? "json" : "tree");
const NONE_OPEN: ReadonlySet<string> = new Set();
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

/** A session of `machine`, its root registered under the machine's id (`system.get("issue")` for the draft), started with `input`. */
const sessionOf = (machine: Compiled["machine"], input: unknown) => RuntimeSession.of(machine, { systemId: machine.id, input });
const noVersion = () => 0;

/**
 * **Runtime v2** (`/`; `/examples/<id>/<file>`, a shipped example; `/projects/<id>/<file>`, one of the reader's; a folder
 * of either, or a place's top, `/projects/team`, `/examples`: that folder's page, `FolderView.tsx`): Runtime
 * v1 — the tabbed Playground seen from any actor of the machine, its actor picker, session and views imported as
 * they are — over a **project**: a folder of files whose entry, `main.ts`, exports the machine (`../projects/`).
 * It opens on Runtime v2's example (`examples/runtime-v2/`: namespaced events, one station at the root, runs as
 * requests to it, gates as parallel prerequisites). What differs from v1:
 * - **projects, in the shell's sidebar** (`projectNav.ts`): the shipped examples, read only, and My projects, their
 *   clones, each with its files; the address names the project and the file open (`useOpenProject.ts`), the page
 *   staying mounted between them. The Code tab (`ProjectCodePane.tsx`) shows a tab per file opened, clones an
 *   example, and edits a clone (saved by itself, reset to what it was cloned from, files added, renamed, deleted);
 * - **the session runs the project's entry**, loaded with its imports (`../projects/loader.ts`); a clone's change
 *   to any file reloads it, as an edit does;
 * - **the actor picker names each actor's file**: the project's file its machine was defined in, matched by identity
 *   (the child's `ref.logic` is the object a file exported, every file run in one module cache: `compile.ts`);
 * - **its own snapshot** (`storage.ts`'s key);
 * - **the root registered by its machine's id** (`systemId`), so the draft's station answers the issue by
 *   `system.get("issue")`, as the app would `issue:JSW-120`;
 * - **what the machine starts with** (`../input/`): one that says what its input is (`meta.input`) gets a form for it
 *   in a tab of its own, Input, marked while the run has values of the reader's; they are kept for the project, and
 *   through Back and Reset;
 * - **the controls grouped by namespace** (`GroupedControlsEvents`, `eventGroups.ts`): the picked actor's events
 *   under `EVENTS.EXTERNAL`, `EVENTS.SIM`, `EVENTS.FACTS`…, those only machines send each other behind a switch, off at
 *   first.
 */
export default function RuntimeV2Main() {
  // A folder's page (the trail's links, a folder card's), else the project the address names.
  const folder = useFolderAddress();
  return folder !== null ? <FolderView kind={folder.kind} path={folder.path} /> : <ProjectPage />;
}

/** The project the address names, open: its header, its tabs, its machine run (see {@link RuntimeV2Main}). */
function ProjectPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  // The project the address names, its files, and what may be done with them.
  const project = useOpenProject();
  // The page is the project open: its title is the page's ("<project> — xstate-online-editor"), as its header's h1 is.
  usePageTitle(project.title, { alone: true });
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

  const [compiled, setCompiled] = useState<Compiled | null>(null);
  const [error, setError] = useState<CompileError | null>(null);
  const [session, setSession] = useState<RuntimeSession | null>(null);
  const [payloadText, setPayloadText] = useState("");
  // The Graph tab's zoom, each view's own, for the page's life.
  const [graphZooms, setGraphZooms] = useState(INITIAL_GRAPH_ZOOMS);
  // What is open in the Context tab's rows, each actor's own by its project and path, for the page's life.
  const [contextOpen, setContextOpen] = useState<Readonly<Record<string, ReadonlySet<string>>>>({});
  const [saved, setSaved] = useState<unknown>(readSaved);
  // The controls' "Show internal events" switch: the page's, so the sidebar and the rail's popover agree.
  const [showInternal, setShowInternal] = useState(false);
  // The project's files, compiled: at once when a project opens or a file is added, renamed, deleted or reset, a
  // moment after the last keystroke otherwise. A new machine is a new session; an error keeps the last machine.
  const open = project.project;
  // What the machine starts with: chosen in its tab, kept for the project.
  const { show } = useSnackbar();
  const asked = tabOf(params.get("tab"));
  const input = useInput({
    onStart: (values) => {
      if (compiled !== null) setSession(sessionOf(compiled.machine, values));
    },
    // Its own tab says so itself, and which.
    onDropped: () => {
      if (asked !== "input") show({ message: t("machines.input.started.dropped"), severity: "warning" });
    },
  });
  // An edit not in its place yet, or values typed in Input that no run was started with.
  useUnsavedWorkGuard(project.saving || input.form?.edited === true);
  // A machine that says nothing of its input has no Input tab, and an address asking for it opens the first, as an
  // unknown tab's does; until the project has compiled once, there is no telling.
  const hasInput = input.form !== null || (asked === "input" && compiled === null && error === null);
  const tab = asked === "input" && !hasInput ? "code" : asked;
  const loadInput = useEffectEvent(input.load);
  const lastOpen = useRef<typeof open>(null);
  useEffect(() => {
    if (open === null) return;
    // The same project under another path (moved while open): what it was started with goes with it.
    const last = lastOpen.current;
    const movedFrom = last !== null && last.kind === open.kind && last.id !== open.id && last.files === open.files && last.revision === open.revision ? `${last.kind}:${last.id}` : null;
    lastOpen.current = open;
    const apply = () => {
      const result = compileProject(open.files);
      if (result.ok) {
        setCompiled(result.value);
        setError(null);
        setSession(sessionOf(result.value.machine, loadInput(`${open.kind}:${open.id}`, result.value.machine, movedFrom)));
      } else setError(result.error);
    };
    if (open.immediate) {
      apply();
      return;
    }
    const timer = setTimeout(apply, COMPILE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [open]);

  // The session's actor lives as long as the session is the page's — whichever tab is open.
  useEffect(() => {
    if (session === null) return;
    session.start();
    return () => session.stop();
  }, [session]);
  useSyncExternalStore(session?.subscribe ?? noSubscribe, session?.getVersion ?? noVersion);

  /** `null`: the default, which the address needn't name. */
  const setParam = (key: string, value: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === null) next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true },
    );

  // Back, Reset and Restore hand over a new session (the tabbed Playground's components type it as theirs).
  const replace = (next: PlaygroundSession) => {
    if (next instanceof RuntimeSession) setSession(next.root());
  };

  // The actor picker: the live machine actors, and the one picked — the root once the picked one is gone.
  const [actorKey, setActorKey] = useState(ROOT_KEY);
  const rootSnapshot = session?.snapshot ?? null;
  const actors = session === null ? [] : actorsOf(session.machine, rootSnapshot);
  const picked = actors.length === 0 ? null : pickActor(actors, actorKey);
  // Only once the session runs: a new session's first render has no children yet, and Back keeps the pick.
  if (rootSnapshot !== null && picked !== null && picked.key !== actorKey) setActorKey(picked.key);
  // The session seen from the picked actor: the same object while that actor runs (`RuntimeSession.at`).
  const actor = session === null || picked === null ? null : session.at(picked.path);
  // Each actor in the picker, with its source, the project's file its machine was defined in (the very object a file
  // exported: `compiled.sources`), and its state (read here, before the memos below).
  const actorOptions = actors.map((entry) => {
    const state = entry.key === ROOT_KEY ? rootSnapshot : (session?.at(entry.path).snapshot ?? null);
    const file = compiled?.sources.get(entry.machine) ?? null;
    return {
      value: entry.key,
      label: entry.depth === 0 ? t("machines.runtimeV1.actor.root", { id: entry.id }) : entry.id,
      secondary: [entry.src !== entry.id ? entry.src : null, file, state === null ? null : valueText(state.value)].filter((x) => x !== null).join(" · "),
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
  const flow = useMemo(() => (actorCompiled === null || linear === null ? null : flowModel(actorCompiled.machine, actorCompiled.chart, linear)), [actorCompiled, linear]);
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
        return <ProjectCodePane project={project} compiled={compiled} error={error} />;
      case "input":
        return input.form === null ? null : <InputTab form={input.form} eventsSent={session?.eventsSent.length ?? 0} testId="runtime-v2-input" />;
      case "graph":
        return (
          <GraphTab
            compiled={actorCompiled}
            session={actor}
            linear={linear}
            flow={flow}
            view={view}
            onView={(next) => setParam("view", next)}
            // The Flow view's rows: the address's `?wrap=1`, one line without it.
            wrap={params.get("wrap") === "1"}
            onWrap={(next) => setParam("wrap", next ? "1" : "0")}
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
        if (tab === "context") {
          const place = `${open?.kind}:${open?.id}${picked?.key}`;
          return (
            <ContextTab
              // Another actor's rows start at their own top.
              key={place}
              session={actor}
              view={contextViewOf(params.get("context"))}
              onView={(next) => setParam("context", next === "json" ? "json" : null)}
              open={contextOpen[place] ?? NONE_OPEN}
              onOpen={(next) => setContextOpen((all) => ({ ...all, [place]: next }))}
            />
          );
        }
        return <SnapshotTab session={session} saved={saved} onSaved={setSaved} onReplace={replace} store={storeSaved} />;
    }
  })();

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: { md: "100%" }, minHeight: 0 }}>
      {project.title !== undefined && <ProjectHeader project={project} title={project.title} compiled={compiled} error={error} />}
      <Box ref={workRef} sx={{ flex: 1, minHeight: 480, display: "flex", border: 1, borderColor: "divider", borderRadius: 1, overflow: "hidden" }}>
        <SplitPanes
          middle={
            <Box sx={{ height: "100%", minHeight: 0, display: "flex", flexDirection: "column" }}>
              <PanelTabs
                tabs={RUNTIME_TABS.filter((id) => id !== "input" || hasInput).map((id) => ({
                  id,
                  label: id === "input" && input.form !== null ? <InputTabLabel form={input.form} /> : t(`machines.playgroundTabs.tabs.${id}`),
                }))}
                value={tab}
                onChange={(id) => setParam("tab", id)}
                size="tall"
                fullWidth={false}
                ariaLabel={t("machines.runtimeV1.tabsLabel")}
                idPrefix={ID_PREFIX}
                testId="runtime-v2-strip"
              />
              <Box {...tabPanelProps(ID_PREFIX, tab)} data-testid={`runtime-v2-panel-${tab}`} sx={{ flex: 1, minHeight: 0, overflow: tab === "code" || tab === "map" || tab === "input" || tab === "context" ? "hidden" : "auto" }}>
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
              renderActor={
                picked === null
                  ? undefined
                  : (testId) => (
                      <SelectField
                        label={t("machines.runtimeV1.actor.label")}
                        value={picked.key}
                        onChange={setActorKey}
                        options={actorOptions}
                        optionDir="auto"
                        helperText={t("machines.runtimeV1.actor.hint")}
                        fullWidth
                        testId={testId}
                      />
                    )
              }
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
