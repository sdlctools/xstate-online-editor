import { beforeAll, describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import i18n from "../../../i18n";
import { expectNoAxeViolations } from "../../../test/axe";
import { appRoutes } from "../../../routes";
import { renderApp } from "../../../test/renderApp";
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

  it("opens on the Code tab: the starter's code, what compiled, the controls above", async () => {
    await openPage();
    await waitFor(() => expect(document.title).toBe("Playground (tabs) — My App"));
    const tabs = within(screen.getByRole("tablist", { name: "Playground views" })).getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Code", "Graph", "Status", "Context", "Snapshot"]);
    expect(tabButton("Code")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: "Code" })).toBeInTheDocument();
    expect(await screen.findByRole("textbox", { name: "The machine's code" })).toHaveTextContent('import { setup, assign } from "xstate"');
    expect(screen.getByTestId("playground-compiled")).toHaveTextContent("TypeScript module: 6 states");
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("Initial state");
    expect(within(controls()).getByRole("button", { name: "next" })).toBeEnabled();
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

  it("moves the state from the controls, the Status tab's log showing it, and keeps the session across tabs", async () => {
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

  it("collapses the controls to one line — the state and the events it can take — and expands them", async () => {
    const user = userEvent.setup();
    await openPage();
    await user.click(within(controls()).getByRole("button", { name: "next" }));
    await user.click(within(controls()).getByRole("button", { name: "next" }));
    await user.click(screen.getByRole("button", { name: "Collapse the controls" }));
    expect(within(controls()).queryByRole("button", { name: "next" })).not.toBeInTheDocument();
    expect(within(controls()).queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent('{"Parent state":"Child state"}');
    expect(screen.getByTestId("playground-tabs-controls-summary")).toHaveTextContent("2 events available");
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
    await user.click(await screen.findByRole("menuitem", { name: "Starter: states, a guard, a parent" }));
    await waitFor(() => expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("Initial state"));
    expect(localStorage.getItem(PLAYGROUND_CODE_KEY)).toContain('id: "starter"');
  });

  it("reads in Hebrew, the code left to right", async () => {
    await i18n.changeLanguage("he");
    renderApp("/machines/playground-tabs");
    expect(await screen.findByRole("region", { name: "פקדים" }, { timeout: 10000 })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "מגרש משחקים (לשוניות)" })).toBeInTheDocument();
    expect((await screen.findByTestId("playground-editor")).closest("[dir]")).toHaveAttribute("dir", "ltr");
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
