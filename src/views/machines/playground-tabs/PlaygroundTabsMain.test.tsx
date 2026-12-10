import { beforeAll, describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import i18n from "../../../i18n";
import { expectNoAxeViolations } from "../../../test/axe";
import { appRoutes } from "../../../routes";
import { renderApp } from "../../../test/renderApp";
import { stubNarrowViewport } from "../../../test/viewport";
import { CODE_STORAGE_KEY as PLAYGROUND_CODE_KEY } from "../playground/PlaygroundMain";
import { SNAPSHOT_STORAGE_KEY as PLAYGROUND_SNAPSHOT_KEY } from "../playground/SimulationPanel";
import { CODE_STORAGE_KEY, SNAPSHOT_STORAGE_KEY } from "./storage";

// CodeMirror measures text ranges, which jsdom lays out no more than anything else.
beforeAll(() => {
  const empty = () => ({ x: 0, y: 0, width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0, toJSON: () => ({}) }) as DOMRect;
  Range.prototype.getClientRects = () => ({ length: 0, item: () => null, [Symbol.iterator]: [][Symbol.iterator] }) as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = empty;
});

/** The tabbed playground at `search`, once its lazy screen is in. */
const openPage = async (search = "") => {
  const view = renderApp(`/machines/playground-tabs${search}`);
  await screen.findByRole("tablist", { name: "Playground views" }, { timeout: 10000 });
  expect(screen.getByRole("heading", { level: 1, name: "Playground (tabs)" })).toBeInTheDocument();
  return view;
};

const controls = () => screen.getByRole("region", { name: "Controls" });
const tabButton = (name: string) => within(screen.getByRole("tablist", { name: "Playground views" })).getByRole("tab", { name });
const log = () => screen.getByRole("list", { name: "Event log" });
const examples = () => screen.getByRole("region", { name: "Examples" });
const sidebar = () => screen.getByRole("region", { name: "Controls and examples" });
const examplesTree = () => within(examples()).getByRole("tree", { name: "Example folders" });
const resizer = () => screen.getByRole("separator", { name: "Resize the sidebar" });
const logLines = () => within(log()).getAllByRole("listitem").map((li) => li.textContent);

describe("the tabbed Playground", () => {
  it("keeps the Playground's own keys: the same code, the same saved snapshot", () => {
    expect(CODE_STORAGE_KEY).toBe(PLAYGROUND_CODE_KEY);
    expect(SNAPSHOT_STORAGE_KEY).toBe(PLAYGROUND_SNAPSHOT_KEY);
  });

  it("asks for the sidebar's rail and names its page", () => {
    const route = appRoutes[0].children!.find((r) => r.path === "/machines/playground-tabs")!;
    expect(route.handle).toEqual({ title: "pages.machinesPlaygroundTabs", sidebar: "collapsed" });
  });

  it("opens on the Code tab: the starter's code, what compiled, the controls in the sidebar", async () => {
    await openPage();
    await waitFor(() => expect(document.title).toBe("Playground (tabs) — My App"));
    const tabs = within(screen.getByRole("tablist", { name: "Playground views" })).getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Code", "Graph", "Map", "Status", "Context", "Snapshot"]);
    expect(tabButton("Code")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: "Code" })).toBeInTheDocument();
    expect(await screen.findByRole("textbox", { name: "The machine's code" })).toHaveTextContent('import { setup, assign } from "xstate"');
    expect(screen.getByTestId("playground-compiled")).toHaveTextContent("TypeScript module: 6 states");
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("Initial state");
    expect(within(controls()).getByRole("button", { name: "next" })).toBeEnabled();
  });

  it("puts the controls in the sidebar, their own section above the examples, none in the tab area", async () => {
    await openPage();
    expect(within(sidebar()).getByRole("region", { name: "Controls" })).toBe(controls());
    expect(within(sidebar()).getByRole("region", { name: "Examples" })).toBe(examples());
    expect(controls().compareDocumentPosition(examples()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(screen.getByRole("tabpanel", { name: "Code" })).queryByTestId("playground-tabs-events")).not.toBeInTheDocument();
    // The narrow column's layout: the state at the top, the events, the payload (several lines), Back and Reset.
    expect(within(controls()).getByTestId("playground-tabs-state")).toHaveTextContent("Initial state");
    expect(within(controls()).getByRole("textbox", { name: "Payload for the next event (JSON object)" }).tagName).toBe("TEXTAREA");
    expect(within(controls()).getByRole("button", { name: "Back" })).toBeDisabled();
    expect(within(controls()).getByRole("button", { name: "Reset" })).toBeEnabled();
  });

  it("shows each tab's content, the tab and the graph's view in the address", async () => {
    const user = userEvent.setup();
    const { router } = await openPage();

    await user.click(tabButton("Graph"));
    expect(router.state.location.search).toBe("?tab=graph");
    // Linear by default.
    expect(await screen.findByTestId("playground-tabs-linear")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "The machine's main path: 3 steps" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Statechart" }));
    expect(router.state.location.search).toBe("?tab=graph&view=statechart");
    expect(await screen.findByTestId("playground-chart", {}, { timeout: 10000 })).toBeInTheDocument();
    expect(screen.getByTestId("playground-tabs-fit")).toBeInTheDocument();

    await user.click(tabButton("Status"));
    expect(screen.getByTestId("playground-tabs-status-value")).toHaveTextContent("Initial state");
    expect(screen.getByTestId("playground-tabs-status")).toHaveTextContent("Active");
    expect(logLines()).toEqual(["init → Initial state"]);
    expect(screen.getByText("No child actor.")).toBeInTheDocument();

    await user.click(tabButton("Context"));
    expect(screen.getByTestId("playground-tabs-context")).toHaveTextContent('"count": 0');

    await user.click(tabButton("Snapshot"));
    expect(screen.getByTestId("playground-tabs-saved")).toHaveTextContent("No snapshot saved yet.");
    expect(screen.getByTestId("playground-tabs-snapshot")).toHaveTextContent('"status": "active"');
    expect(router.state.location.search).toBe("?tab=snapshot&view=statechart");
  });

  it("moves the state from the sidebar's controls, the Status tab's log showing it, and keeps the session across tabs", async () => {
    const user = userEvent.setup();
    await openPage("?tab=status");
    await user.click(within(controls()).getByRole("button", { name: "next" }));
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("Another state");
    expect(screen.getByTestId("playground-tabs-status-value")).toHaveTextContent("Another state");
    expect(logLines()).toEqual(["init → Initial state", "next → Another state"]);

    // Away and back: the same actor, the same log.
    await user.click(tabButton("Graph"));
    await user.click(tabButton("Code"));
    await user.click(tabButton("Status"));
    expect(logLines()).toEqual(["init → Initial state", "next → Another state"]);

    // Into Parent state: next and back both possible; Back, then Reset.
    await user.click(within(controls()).getByRole("button", { name: "next" }));
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent('{"Parent state":"Child state"}');
    expect(within(controls()).getByRole("button", { name: "back" })).toBeEnabled();
    await user.click(within(controls()).getByRole("button", { name: "Back" }));
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("Another state");
    await user.click(within(controls()).getByRole("button", { name: "Reset" }));
    expect(logLines()).toEqual(["init → Initial state"]);
  });

  it("sends an event from the graph's label too", async () => {
    const user = userEvent.setup();
    await openPage("?tab=graph");
    await screen.findByTestId("playground-tabs-linear");
    await user.click(screen.getByRole("button", { name: "Send next" }));
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("Another state");
    expect(screen.getByTestId("playground-tabs-linear-step-Another state")).toHaveAttribute("data-status", "current");
  });

  it("draws the machine as a map on its tab: the starter's states, the marker following the controls, a label sending its event", async () => {
    const user = userEvent.setup();
    const { router } = await openPage();
    await user.click(tabButton("Map"));
    expect(router.state.location.search).toBe("?tab=map");
    const map = await screen.findByTestId("playground-tabs-map");
    const drawing = within(map).getByRole("group", { name: /^The machine as a tree/ });
    // The main line on one row, Parent state's children on a second.
    expect(drawing).toHaveAttribute("data-rows", "2");
    expect(drawing).toHaveAttribute("data-columns", "4");
    expect(screen.getByTestId("playground-tabs-map-summary")).toHaveTextContent("5 states · 2 other transitions (dashed)");
    const here = () => screen.getByTestId("playground-tabs-map-here");
    expect(here()).toHaveAttribute("data-state-id", "starter.Initial state");
    // Readable at the opening scale, centred on the current state: its label centres, the next one's sends.
    expect(screen.getByTestId("playground-tabs-map-zoom")).toHaveTextContent("250%");
    expect(within(map).getByRole("button", { name: "Centre on Initial state" })).toBeInTheDocument();
    expect(within(map).getByRole("button", { name: "Send next to go to Another state" })).toBeInTheDocument();
    // …and the events too, the returns' dashed arcs' included, at each arc's apex.
    const linkTexts = within(map).getAllByTestId(/^playground-tabs-map-link-/).map((label) => label.textContent);
    expect(linkTexts).toEqual(["next ELSE", "back"]);

    // The controls move the marker; out of view, the view follows it.
    await user.click(within(controls()).getByRole("button", { name: "next" }));
    expect(here()).toHaveAttribute("data-state-id", "starter.Another state");
    const before = screen.getByTestId("playground-tabs-map-view").getAttribute("data-x");
    await user.click(within(controls()).getByRole("button", { name: "next" }));
    expect(here()).toHaveAttribute("data-state-id", "starter.Parent state.Child state");
    expect(screen.getByTestId("playground-tabs-map-view").getAttribute("data-x")).not.toBe(before);
    expect(screen.getByTestId("playground-tabs-map-trail").getAttribute("d")).not.toBe("");

    // A label sends the event that leads to its state.
    await user.click(within(map).getByRole("button", { name: "Send next to go to Another child state" }));
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent('{"Parent state":"Another child state"}');
    expect(here()).toHaveAttribute("data-state-id", "starter.Parent state.Another child state");

    // The events are written at the opening scale: under the tree's lines, and at the dashed arcs' apexes.
    expect(screen.getByRole("button", { name: "Show the events" })).toHaveAttribute("aria-pressed", "true");
    const edge = "playground-tabs-map-edge-starter.Parent state.Another child state";
    expect(screen.getByTestId(edge)).toHaveTextContent(/^next$/);
    // Fitted, the hint asks to zoom in for both; one step in, the names come back but not yet the events.
    await user.click(screen.getByRole("button", { name: "Fit the whole machine" }));
    expect(screen.getByTestId("playground-tabs-map-hint")).toHaveTextContent("Zoom in to read the states and the events");
    expect(screen.queryByTestId("playground-tabs-map-labels")).not.toBeInTheDocument();
    expect(screen.queryByTestId("playground-tabs-map-events")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(screen.getByTestId("playground-tabs-map-labels")).toBeInTheDocument();
    expect(screen.queryByTestId("playground-tabs-map-events")).not.toBeInTheDocument();
    expect(screen.getByTestId("playground-tabs-map-hint")).toHaveTextContent("Zoom in to read the events");
    await user.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(screen.getByTestId("playground-tabs-map-events")).toBeInTheDocument();
    expect(screen.getByTestId("playground-tabs-map-hint")).toHaveTextContent("Scroll to zoom, drag to move");

    await expectNoAxeViolations(map);

    // The two toggles are independent: the events off, the names stay; the names off, the events stay.
    await user.click(screen.getByRole("button", { name: "Show the events" }));
    expect(screen.getByRole("button", { name: "Show the events" })).toHaveAttribute("aria-pressed", "false");
    expect(within(map).queryAllByTestId(/^playground-tabs-map-(edge|link)-/)).toEqual([]);
    expect(screen.getByTestId("playground-tabs-map-labels")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show the events" }));
    await user.click(screen.getByRole("button", { name: "Show the labels" }));
    expect(screen.queryByTestId("playground-tabs-map-labels")).not.toBeInTheDocument();
    expect(within(map).queryAllByTestId(/^playground-tabs-map-(edge|link)-/).length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: "Show the labels" }));

    // One setting for the tab and the full-screen view.
    await user.click(screen.getByRole("button", { name: "Show the events" }));
    await user.click(screen.getByRole("button", { name: "Open the map full screen" }));
    const dialog = await screen.findByRole("dialog", { name: "Map" });
    expect(within(dialog).getByRole("button", { name: "Show the events" })).toHaveAttribute("aria-pressed", "false");
    expect(within(dialog).getByRole("button", { name: "Show the labels" })).toHaveAttribute("aria-pressed", "true");
  });

  it("folds the Controls section to its header and a summary — the state, the status, the events it can take — and unfolds it", async () => {
    const user = userEvent.setup();
    await openPage();
    await user.click(within(controls()).getByRole("button", { name: "next" }));
    await user.click(within(controls()).getByRole("button", { name: "next" }));
    await user.click(screen.getByRole("button", { name: "Collapse the controls" }));
    expect(within(controls()).queryByRole("button", { name: "next" })).not.toBeInTheDocument();
    expect(within(controls()).queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent('{"Parent state":"Child state"}');
    expect(screen.getByTestId("playground-tabs-controls-summary")).toHaveTextContent("2 events available");
    expect(within(controls()).getByTestId("playground-tabs-controls-status")).toHaveTextContent("Active");
    // The examples stay open under it.
    expect(examplesTree()).toBeInTheDocument();
    const expand = screen.getByRole("button", { name: "Expand the controls" });
    expect(expand).toHaveAttribute("aria-expanded", "false");

    await user.click(expand);
    expect(within(controls()).getByRole("button", { name: "back" })).toBeEnabled();
    expect(screen.queryByTestId("playground-tabs-controls-summary")).not.toBeInTheDocument();
  });

  it("saves a snapshot under the Playground's key and restores it into a new actor", async () => {
    const user = userEvent.setup();
    await openPage("?tab=snapshot");
    await user.click(within(controls()).getByRole("button", { name: "next" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(JSON.parse(localStorage.getItem(PLAYGROUND_SNAPSHOT_KEY)!)).toMatchObject({ value: "Another state", context: { count: 1 } });
    expect(screen.getByTestId("playground-tabs-saved")).toHaveTextContent("Saved snapshot: Another state");

    await user.click(within(controls()).getByRole("button", { name: "Reset" }));
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("Initial state");
    await user.click(screen.getByRole("button", { name: "Restore" }));
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("Another state");
    await user.click(tabButton("Status"));
    expect(logLines()).toEqual(["restore → Another state"]);
  });

  it("opens on the code the Playground left, and keeps an example for it", async () => {
    const user = userEvent.setup();
    localStorage.setItem(PLAYGROUND_CODE_KEY, '{\n  "id": "x",\n  oops\n}');
    await openPage();
    expect(await screen.findByTestId("playground-error")).toHaveTextContent("The code doesn't compile");
    await user.click(within(screen.getByRole("main")).getByRole("button", { name: "Examples" }));
    await user.click(await screen.findByRole("menuitem", { name: "Basics / Starter: states, a guard, a parent" }));
    await waitFor(() => expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("Initial state"));
    expect(localStorage.getItem(PLAYGROUND_CODE_KEY)).toContain('id: "starter"');
  });

  it("lists the examples in folders beside the tabs, the one the code equals marked", async () => {
    await openPage();
    const tree = examplesTree();
    const folders = within(tree)
      .getAllByRole("treeitem")
      .filter((item) => item.hasAttribute("aria-expanded"))
      .map((item) => item.textContent);
    expect(folders.slice(0, 2)).toEqual(["Basics", "Orchestration"]);
    expect(folders).toContain("Settle machines");
    expect(within(tree).getByRole("treeitem", { name: "Starter: states, a guard, a parent" })).toHaveAttribute("aria-current", "page");
    expect(within(tree).getByRole("treeitem", { name: "Orchestrator: invoke, timeout, retries, parallel" })).not.toHaveAttribute("aria-current");
  });

  it("closes a folder, hiding its examples, and opens it again", async () => {
    const user = userEvent.setup();
    await openPage();
    const basics = within(examplesTree()).getByRole("treeitem", { name: "Basics" });
    expect(basics).toHaveAttribute("aria-expanded", "true");
    await user.click(basics);
    expect(basics).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(within(examplesTree()).queryByRole("treeitem", { name: "Starter: states, a guard, a parent" })).not.toBeInTheDocument());
    // The other folders stay as they were.
    expect(within(examplesTree()).getByRole("treeitem", { name: "Orchestrator: invoke, timeout, retries, parallel" })).toBeInTheDocument();
    await user.click(basics);
    expect(within(examplesTree()).getByRole("treeitem", { name: "Starter: states, a guard, a parent" })).toBeInTheDocument();
  });

  it("loads a picked example: its code, what compiled, a new session, and marks it", async () => {
    const user = userEvent.setup();
    await openPage();
    await user.click(within(controls()).getByRole("button", { name: "next" }));
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("Another state");
    expect(screen.getByTestId("playground-compiled")).toHaveTextContent("TypeScript module: 6 states");

    await user.click(within(examplesTree()).getByRole("treeitem", { name: "Orchestrator: invoke, timeout, retries, parallel" }));
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("idle");
    expect(screen.getByTestId("playground-compiled")).not.toHaveTextContent("TypeScript module: 6 states");
    expect(screen.getByRole("textbox", { name: "The machine's code" })).toHaveTextContent('id: "orchestrator"');
    expect(localStorage.getItem(PLAYGROUND_CODE_KEY)).toContain('id: "orchestrator"');
    expect(within(examplesTree()).getByRole("treeitem", { name: "Orchestrator: invoke, timeout, retries, parallel" })).toHaveAttribute("aria-current", "page");
    expect(within(examplesTree()).getByRole("treeitem", { name: "Starter: states, a guard, a parent" })).not.toHaveAttribute("aria-current");
  });

  it("folds the Examples section to its header and unfolds it, its folders as they were", async () => {
    const user = userEvent.setup();
    await openPage();
    await user.click(within(examplesTree()).getByRole("treeitem", { name: "Orchestration" }));
    await user.click(screen.getByRole("button", { name: "Collapse the examples" }));
    expect(within(examples()).queryByRole("tree")).not.toBeInTheDocument();
    expect(within(controls()).getByRole("button", { name: "next" })).toBeEnabled();
    const expand = screen.getByRole("button", { name: "Expand the examples" });
    expect(expand).toHaveAttribute("aria-expanded", "false");
    // A click on the header folds and unfolds it too.
    await user.click(within(examples()).getByRole("heading", { name: "Examples" }));
    expect(within(examplesTree()).getByRole("treeitem", { name: "Orchestration" })).toHaveAttribute("aria-expanded", "false");
    expect(within(examplesTree()).getByRole("treeitem", { name: "Basics" })).toHaveAttribute("aria-expanded", "true");
  });

  it("narrows the sidebar to a rail, in the address, and widens it again with its sections and folders as they were", async () => {
    const user = userEvent.setup();
    const { router } = await openPage();
    await user.click(within(examplesTree()).getByRole("treeitem", { name: "Orchestration" }));
    await user.click(screen.getByRole("button", { name: "Collapse the controls" }));

    await user.click(screen.getByRole("button", { name: "Collapse the sidebar" }));
    expect(router.state.location.search).toBe("?examples=0");
    expect(screen.getByTestId("playground-tabs-sidebar")).toHaveAttribute("data-collapsed");
    expect(screen.queryByRole("region", { name: "Controls" })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Examples" })).not.toBeInTheDocument();
    expect(within(sidebar()).getByRole("button", { name: "Controls" })).toBeInTheDocument();
    expect(within(sidebar()).getByRole("button", { name: "Examples" })).toBeInTheDocument();
    const expand = screen.getByRole("button", { name: "Expand the sidebar" });
    expect(expand).toHaveAttribute("aria-expanded", "false");

    // The rail's Examples icon still loads any example, from a menu naming each with its folders.
    await user.click(within(sidebar()).getByRole("button", { name: "Examples" }));
    await user.click(await screen.findByRole("menuitem", { name: "Orchestration / Orchestrator: invoke, timeout, retries, parallel" }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "The machine's code" })).toHaveTextContent('id: "orchestrator"'));

    await user.click(expand);
    expect(router.state.location.search).toBe("?examples=1");
    expect(screen.getByTestId("playground-tabs-sidebar")).not.toHaveAttribute("data-collapsed");
    expect(screen.getByTestId("playground-tabs-controls-summary")).toBeInTheDocument();
    expect(within(controls()).queryByRole("button", { name: "Reset" })).not.toBeInTheDocument();
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("idle");
    expect(within(examplesTree()).getByRole("treeitem", { name: "Orchestration" })).toHaveAttribute("aria-expanded", "false");
    expect(within(examplesTree()).getByRole("treeitem", { name: "Basics" })).toHaveAttribute("aria-expanded", "true");
  });

  it("sizes the opened sidebar by a separator on its inner border, wider from the keyboard's ArrowLeft", async () => {
    const user = userEvent.setup();
    await openPage();
    const separator = resizer();
    expect(separator).toHaveAttribute("aria-orientation", "vertical");
    expect(separator).toHaveAttribute("aria-valuenow", "380");
    // Between the tabs and the sidebar.
    expect(separator.compareDocumentPosition(sidebar()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("tablist", { name: "Playground views" }).compareDocumentPosition(separator) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    separator.focus();
    await user.keyboard("{ArrowLeft}");
    expect(separator).toHaveAttribute("aria-valuenow", "396");
    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(separator).toHaveAttribute("aria-valuenow", "364");
  });

  it("folds to the rail without the separator and back with the width it had, the tabs' content kept as it was", async () => {
    const user = userEvent.setup();
    await openPage();
    const editor = await screen.findByRole("textbox", { name: "The machine's code" });
    const panel = screen.getByRole("tabpanel", { name: "Code" });
    await user.click(within(controls()).getByRole("button", { name: "next" }));
    resizer().focus();
    await user.keyboard("{Shift>}{ArrowLeft}{/Shift}");
    expect(resizer()).toHaveAttribute("aria-valuenow", "444");

    await user.click(screen.getByRole("button", { name: "Collapse the sidebar" }));
    expect(screen.queryByRole("separator", { name: "Resize the sidebar" })).not.toBeInTheDocument();
    expect(screen.getByTestId("playground-tabs-panes-end")).toHaveStyle({ width: "56px" });

    await user.click(screen.getByRole("button", { name: "Expand the sidebar" }));
    expect(resizer()).toHaveAttribute("aria-valuenow", "444");
    // The same elements, not remounted: the editor, its panel and the session's state.
    expect(screen.getByRole("textbox", { name: "The machine's code" })).toBe(editor);
    expect(screen.getByRole("tabpanel", { name: "Code" })).toBe(panel);
    expect(editor).toHaveTextContent('import { setup, assign } from "xstate"');
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("Another state");
  });

  it("drives the machine from the rail: the Controls icon's popover sends an event, Back and Reset", async () => {
    const user = userEvent.setup();
    await openPage("?tab=status&examples=0");
    await user.click(within(sidebar()).getByRole("button", { name: "Controls" }));
    const popover = await screen.findByTestId("playground-tabs-rail-controls-popover");
    expect(within(popover).getByTestId("playground-tabs-state")).toHaveTextContent("Initial state");
    await user.click(within(popover).getByRole("button", { name: "next" }));
    expect(within(popover).getByTestId("playground-tabs-state")).toHaveTextContent("Another state");
    expect(within(popover).getByRole("button", { name: "Back" })).toBeEnabled();
    expect(within(popover).getByRole("button", { name: "Reset" })).toBeEnabled();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByTestId("playground-tabs-rail-controls-popover")).not.toBeInTheDocument());
    expect(logLines()).toEqual(["init → Initial state", "next → Another state"]);
  });

  it("starts the sidebar as a rail in a narrow window", async () => {
    stubNarrowViewport();
    await openPage();
    expect(screen.getByTestId("playground-tabs-sidebar")).toHaveAttribute("data-collapsed");
    expect(screen.getByRole("button", { name: "Expand the sidebar" })).toBeInTheDocument();
  });

  it("reads in Hebrew, the code left to right", async () => {
    await i18n.changeLanguage("he");
    renderApp("/machines/playground-tabs");
    expect(await screen.findByRole("region", { name: "פקדים" }, { timeout: 10000 })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "מגרש משחקים (לשוניות)" })).toBeInTheDocument();
    expect((await screen.findByTestId("playground-editor")).closest("[dir]")).toHaveAttribute("dir", "ltr");
    // The sidebar on the left: ArrowRight, towards the middle, widens it.
    const separator = screen.getByRole("separator", { name: "שינוי רוחב סרגל הצד" });
    separator.focus();
    await userEvent.setup().keyboard("{ArrowRight}");
    expect(separator).toHaveAttribute("aria-valuenow", "396");
  });

  it("has no WCAG A / AA violations on the Code, Graph and Status tabs", async () => {
    const user = userEvent.setup();
    await openPage();
    await screen.findByTestId("playground-editor");
    await expectNoAxeViolations(screen.getByRole("main"));
    await user.click(tabButton("Graph"));
    await screen.findByTestId("playground-tabs-linear");
    await expectNoAxeViolations(screen.getByRole("main"));
    await user.click(tabButton("Status"));
    await expectNoAxeViolations(screen.getByRole("main"));
  });
});
