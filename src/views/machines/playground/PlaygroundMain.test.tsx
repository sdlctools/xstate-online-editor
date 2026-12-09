import { beforeAll, describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import i18n from "../../../i18n";
import { expectNoAxeViolations } from "../../../test/axe";
import { appRoutes } from "../../../routes";
import { renderApp } from "../../../test/renderApp";
import { ORCHESTRATOR_CODE } from "./examples";
import { CODE_STORAGE_KEY, VIEW_STORAGE_KEY } from "./PlaygroundMain";
import { SNAPSHOT_STORAGE_KEY } from "./SimulationPanel";

// CodeMirror measures text ranges, which jsdom lays out no more than anything else.
beforeAll(() => {
  const empty = () => ({ x: 0, y: 0, width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0, toJSON: () => ({}) }) as DOMRect;
  Range.prototype.getClientRects = () => ({ length: 0, item: () => null, [Symbol.iterator]: [][Symbol.iterator] }) as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = empty;
});

/** The playground's page, once its lazy screen is in and the starter's chart is laid out. */
const openPlayground = async () => {
  const view = renderApp("/machines/playground");
  await screen.findByTestId("playground-chart", {}, { timeout: 10000 });
  expect(screen.getByRole("heading", { level: 1, name: "Playground" })).toBeInTheDocument();
  return view;
};

const panel = () => screen.getByRole("complementary", { name: "Simulation" });
const log = () => within(panel()).getByRole("list", { name: "Event log" });

describe("the Playground", () => {
  it("opens on the starter machine: its code, its chart, its events, init in the log", async () => {
    await openPlayground();
    await waitFor(() => expect(document.title).toBe("Playground — My App"));
    expect(screen.getByRole("textbox", { name: "The machine's code" })).toHaveTextContent('import { setup, assign } from "xstate"');
    expect(screen.getByTestId("playground-compiled")).toHaveTextContent("TypeScript module: 6 states");
    expect(screen.getByTestId("playground-node-Initial state")).toHaveAttribute("data-active", "true");
    expect(screen.getByTestId("playground-state")).toHaveTextContent("Initial state");
    expect(within(panel()).getByRole("button", { name: "next" })).toBeEnabled();
    expect(within(log()).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["init → Initial state"]);
  });

  it("asks for the sidebar's rail, as the simulator does", () => {
    const route = appRoutes[0].children!.find((r) => r.path === "/machines/playground")!;
    expect(route.handle).toEqual({ title: "pages.machinesPlayground", sidebar: "collapsed" });
  });

  it("moves to Another state on next, logs it, and goes back and resets", async () => {
    const user = userEvent.setup();
    await openPlayground();
    await user.click(within(panel()).getByRole("button", { name: "next" }));
    expect(screen.getByTestId("playground-state")).toHaveTextContent("Another state");
    expect(screen.getByTestId("playground-node-Another state")).toHaveAttribute("data-active", "true");
    expect(within(log()).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["init → Initial state", "next → Another state"]);

    // The chart's label sends too: next IF some condition (count is 1) into the parent's initial child.
    await user.click(screen.getAllByRole("button", { name: "Send next" })[0]);
    expect(screen.getByTestId("playground-state")).toHaveTextContent('{"Parent state":"Child state"}');
    expect(within(panel()).getByRole("button", { name: "back" })).toBeEnabled();

    await user.click(within(panel()).getByRole("button", { name: "Back" }));
    expect(screen.getByTestId("playground-state")).toHaveTextContent("Another state");
    expect(within(log()).getAllByRole("listitem")).toHaveLength(2);
    await user.click(within(panel()).getByRole("button", { name: "Reset" }));
    expect(screen.getByTestId("playground-state")).toHaveTextContent("Initial state");
    expect(within(log()).getAllByRole("listitem")).toHaveLength(1);
  });

  it("shows the context, and saves a snapshot and restores it into a new actor", async () => {
    const user = userEvent.setup();
    await openPlayground();
    await user.click(within(panel()).getByRole("button", { name: "next" }));
    await user.click(within(panel()).getByRole("tab", { name: "Context" }));
    expect(screen.getByTestId("playground-context")).toHaveTextContent('"count": 1');

    await user.click(within(panel()).getByRole("tab", { name: "Snapshot" }));
    expect(screen.getByTestId("playground-saved")).toHaveTextContent("No snapshot saved yet.");
    await user.click(within(panel()).getByRole("button", { name: "Save" }));
    expect(JSON.parse(localStorage.getItem(SNAPSHOT_STORAGE_KEY)!)).toMatchObject({ status: "active", value: "Another state", context: { count: 1 } });
    expect(screen.getByTestId("playground-saved")).toHaveTextContent("Saved snapshot: Another state");

    await user.click(within(panel()).getByRole("tab", { name: "Simulate" }));
    await user.click(within(panel()).getByRole("button", { name: "Reset" }));
    expect(screen.getByTestId("playground-state")).toHaveTextContent("Initial state");

    await user.click(within(panel()).getByRole("tab", { name: "Snapshot" }));
    await user.click(within(panel()).getByRole("button", { name: "Restore" }));
    expect(screen.getByTestId("playground-state")).toHaveTextContent("Another state");
    expect(screen.getByTestId("playground-snapshot")).toHaveTextContent('"count": 1');
    await user.click(within(panel()).getByRole("tab", { name: "Simulate" }));
    expect(within(log()).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["restore → Another state"]);
  });

  it("replaces the code with an example from the menu, and keeps it for the next visit", async () => {
    const user = userEvent.setup();
    await openPlayground();
    await user.click(within(screen.getByRole("main")).getByRole("button", { name: "Examples" }));
    await user.click(await screen.findByRole("menuitem", { name: "Orchestrator: invoke, timeout, retries, parallel" }));
    await waitFor(() => expect(screen.getByTestId("playground-node-orchestrator")).toBeInTheDocument(), { timeout: 10000 });
    expect(screen.getByTestId("playground-state")).toHaveTextContent("idle");
    expect(localStorage.getItem(CODE_STORAGE_KEY)).toContain('id: "orchestrator"');
    expect(within(panel()).getByRole("button", { name: "start" })).toBeEnabled();
  });

  it("opens on stored code that doesn't compile with its error and no chart", async () => {
    localStorage.setItem(CODE_STORAGE_KEY, '{\n  "id": "x",\n  oops\n}');
    renderApp("/machines/playground");
    const alert = await screen.findByTestId("playground-error", {}, { timeout: 10000 });
    expect(alert).toHaveTextContent("The code doesn't compile");
    expect(within(alert).getByRole("button", { name: /^Line 3/ })).toBeInTheDocument();
    expect(screen.getByTestId("playground-chart-none")).toBeInTheDocument();
  });

  it("hides the simulation and brings it back", async () => {
    const user = userEvent.setup();
    await openPlayground();
    await user.click(within(panel()).getByRole("button", { name: "Hide the simulation" }));
    expect(screen.queryByRole("complementary", { name: "Simulation" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show the simulation" }));
    expect(panel()).toBeInTheDocument();
  });

  it("reads in Hebrew, the code and the chart left to right", async () => {
    await i18n.changeLanguage("he");
    renderApp("/machines/playground");
    expect(await screen.findByRole("complementary", { name: "סימולציה" }, { timeout: 10000 })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "מגרש משחקים" })).toBeInTheDocument();
    expect(screen.getByTestId("playground-editor").closest("[dir]")).toHaveAttribute("dir", "ltr");
  });

  it("has no WCAG A / AA violations", async () => {
    await openPlayground();
    await expectNoAxeViolations(screen.getByRole("main"));
  });
});

describe("the Playground's Linear view", () => {
  const step = (key: string) => screen.getByTestId(`playground-linear-step-${key}`);

  it("draws the starter along its main path, the initial state current, and keeps the choice", async () => {
    const user = userEvent.setup();
    await openPlayground();
    await user.click(screen.getByRole("button", { name: "Linear" }));
    expect(localStorage.getItem(VIEW_STORAGE_KEY)).toBe("linear");
    const path = screen.getByRole("list", { name: "The machine's main path: 3 steps" });
    expect(within(path).getAllByRole("listitem", { current: "step" })).toHaveLength(1);
    expect(screen.getByTestId("playground-linear-source")).toHaveTextContent("each state's first transition");
    expect(step("Initial state")).toHaveAttribute("data-status", "current");
    expect(step("Initial state")).toHaveTextContent("Current");
    expect(step("Another state")).toHaveAttribute("data-status", "pending");
    expect(step("Parent state")).toHaveAttribute("data-status", "pending");
    // Parent state's children under it, its back a return.
    expect(screen.getByRole("list", { name: "Inside Parent state" })).toHaveTextContent("Child state");
    expect(screen.getByRole("list", { name: "Other ways out of Parent state" })).toHaveTextContent("back ↩ to Initial state");
    expect(screen.queryByTestId("playground-fit")).not.toBeInTheDocument();
    await expectNoAxeViolations(screen.getByRole("main"));
  });

  it("moves current to the next step when its connector's event is clicked, the step passed marked done", async () => {
    const user = userEvent.setup();
    localStorage.setItem(VIEW_STORAGE_KEY, "linear");
    renderApp("/machines/playground");
    await screen.findByTestId("playground-linear", {}, { timeout: 10000 });
    await user.click(screen.getByRole("button", { name: "Send next" }));
    expect(screen.getByTestId("playground-state")).toHaveTextContent("Another state");
    expect(step("Initial state")).toHaveAttribute("data-status", "done");
    expect(step("Another state")).toHaveAttribute("data-status", "current");
    expect(screen.getByTestId("playground-linear-connector-Initial state")).toHaveAttribute("data-reached", "true");

    // next IF some condition (count is 1): into Parent state, its first child lit in place.
    await user.click(screen.getAllByRole("button", { name: "Send next" })[0]);
    expect(step("Parent state")).toHaveAttribute("data-status", "current");
    expect(screen.getByTestId("playground-linear-sub-Child state")).toHaveAttribute("data-active", "true");
  });

  it("draws the orchestrator in rows by level, each labelled: the path, two levels of substates, the branches", async () => {
    localStorage.setItem(VIEW_STORAGE_KEY, "linear");
    localStorage.setItem(CODE_STORAGE_KEY, ORCHESTRATOR_CODE);
    renderApp("/machines/playground");
    await screen.findByTestId("playground-linear", {}, { timeout: 10000 });
    const rows = ["main", "level-1", "level-2", "branches"].map((id) => screen.getByTestId(`playground-linear-row-${id}`).textContent);
    expect(rows).toEqual(["Main path", "Level 1", "Level 2", "Branches"]);
    // Level 1 holds working's regions; level 2 their states, each region's under its name.
    expect(screen.getByTestId("playground-linear-level-1-working")).toHaveTextContent(/^run.*review/);
    const level2 = screen.getByTestId("playground-linear-level-2-working");
    expect(within(level2).getByRole("list", { name: "Inside run" })).toHaveTextContent("running");
    expect(within(level2).getByRole("list", { name: "Inside review" })).toHaveTextContent("approved");
    expect(screen.getByRole("list", { name: "Off the path from working" })).toHaveTextContent("failed");
  });
});
