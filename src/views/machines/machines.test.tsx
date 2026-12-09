import { describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import i18n from "../../i18n";
import { expectNoAxeViolations } from "../../test/axe";
import { renderApp } from "../../test/renderApp";
import { decide } from "./engine";
import { loadMachine, MACHINES } from "./machineData";

const TITLE = "Issue lifecycle (layer 1: one branch's PR set)";
const load = async () => (await loadMachine("issue-layer1"))!;

/** The simulator's page, once its loader and its lazy screen are in. */
const openSimulator = async (path = "/machines/issue-layer1") => {
  const view = renderApp(path);
  await screen.findByRole("heading", { level: 1, name: TITLE }, { timeout: 10000 });
  return view;
};

describe("the Machines page", () => {
  it("shows a card per machine, with its counts, linking to its simulator", async () => {
    renderApp("/machines");
    expect(screen.getByRole("heading", { level: 1, name: "Machines" })).toBeInTheDocument();
    const grid = screen.getByRole("group", { name: "Machines" });
    expect(within(grid).getAllByRole("link")).toHaveLength(MACHINES.length);
    const link = within(grid).getByRole("link", { name: new RegExp(TITLE.replace(/[()]/g, "\\$&")) });
    expect(link).toHaveAttribute("href", "/machines/issue-layer1");
    const m = MACHINES.find((x) => x.id === "issue-layer1")!;
    expect(link).toHaveTextContent(`${m.states} states · ${m.rules} rules · ${m.cases} cases · ${m.traces} traces`);
    await waitFor(() => expect(document.title).toBe("Machines — My App"));
  });

  it("is the sidebar's Machines folder, which lists each machine by its title", () => {
    renderApp("/machines");
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(nav).getByRole("link", { name: "Machines" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: TITLE })).toHaveAttribute("href", "/machines/issue-layer1");
  });

  it("is a card on the home page", () => {
    renderApp("/");
    expect(within(screen.getByRole("main")).getByRole("link", { name: "Machines" })).toHaveAttribute("href", "/machines");
  });

  it("has no WCAG A / AA violations", async () => {
    renderApp("/machines");
    await expectNoAxeViolations(screen.getByRole("main"));
  });
});

describe("a machine's simulator", () => {
  it("is titled by the machine and opens on its first supported case, with the agreement count", async () => {
    const def = await load();
    await openSimulator();
    await waitFor(() => expect(document.title).toBe(`${TITLE} — Machine — My App`));
    const supported = def.cases.filter((c) => c.supported);
    expect(screen.getByTestId("machine-cases-agreement")).toHaveTextContent(`${supported.length} of ${supported.length} agree with jq`);
    const cases = screen.getByRole("list", { name: "Recorded cases" });
    expect(within(cases).getAllByRole("listitem")).toHaveLength(def.cases.length);
    const first = supported[0];
    expect(within(cases).getByRole("button", { name: new RegExp(`^${first.n}\\. `) })).toHaveAttribute("aria-current", "true");
    expect(screen.getByTestId("machine-decision-state")).toHaveTextContent(first.jq.state);
    expect(screen.getByTestId("machine-decision-rule")).toHaveTextContent(first.jq.rule);
    // The first move: from unknown into the case's state, its actions fired.
    const log = screen.getByRole("list", { name: "Move log" });
    expect(within(log).getAllByRole("listitem")[0]).toHaveTextContent(`case ${first.n}`);
    expect(within(log).getAllByRole("listitem")[0]).toHaveTextContent(`unknown → ${first.jq.state}`);
    expect(within(log).getAllByRole("listitem")[0]).toHaveTextContent(`entry announce(${first.jq.state})`);
  });

  it("filters the cases by name", async () => {
    const user = userEvent.setup();
    await openSimulator();
    await user.type(screen.getByRole("searchbox", { name: "Filter cases" }), "no branch yet");
    const cases = screen.getByRole("list", { name: "Recorded cases" });
    expect(within(cases).getAllByRole("listitem").length).toBeGreaterThan(0);
    for (const row of within(cases).getAllByRole("listitem")) expect(row.textContent?.toLowerCase()).toContain("no branch yet");
  });

  it("settles when a fact is switched, and logs the move with the fact that changed", async () => {
    const def = await load();
    const user = userEvent.setup();
    await openSimulator();
    const first = def.cases.find((c) => c.supported)!;
    const expected = decide(def.rules, { ...first.named, facts: { ...first.named.facts, "read.complete": null } }).state;
    expect(expected).not.toBe(first.jq.state);

    const facts = screen.getByTestId("machine-facts");
    await user.click(within(within(facts).getByRole("group", { name: "read.complete" })).getByRole("button", { name: "unknown" }));

    expect(screen.getByTestId("machine-decision-state")).toHaveTextContent(expected);
    const newest = within(screen.getByRole("list", { name: "Move log" })).getAllByRole("listitem")[0];
    expect(newest).toHaveTextContent("fact read.complete set to unknown");
    expect(newest).toHaveTextContent(`${first.jq.state} → ${expected}`);
    expect(newest).toHaveTextContent("read.complete: true → unknown");
    expect(within(facts).getByRole("group", { name: "read.complete" })).toBeInTheDocument();
    expect(within(within(facts).getByRole("group", { name: "read.complete" })).getByRole("button", { name: "unknown" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("loads another case when one is picked", async () => {
    const def = await load();
    const user = userEvent.setup();
    await openSimulator();
    const other = def.cases.filter((c) => c.supported).find((c) => c.jq.state !== def.cases.find((x) => x.supported)!.jq.state)!;
    await user.click(within(screen.getByRole("list", { name: "Recorded cases" })).getByRole("button", { name: new RegExp(`^${other.n}\\. `) }));
    expect(screen.getByTestId("machine-decision-state")).toHaveTextContent(other.jq.state);
    expect(within(screen.getByRole("list", { name: "Move log" })).getAllByRole("listitem")[0]).toHaveTextContent(`case ${other.n}`);
  });

  it("steps through a trace with the player, a fresh replay each step", async () => {
    const def = await load();
    const user = userEvent.setup();
    await openSimulator();
    const trace = def.traces.reduce((a, b) => (b.snapshots.length > a.snapshots.length ? b : a));
    await user.click(screen.getByRole("combobox", { name: "Trace" }));
    await user.click(await screen.findByRole("option", { name: `${trace.id} (${trace.snapshots.length} snapshots)` }));
    expect(screen.getByTestId("machine-player-position")).toHaveTextContent(`Snapshot 1 of ${trace.snapshots.length}`);
    expect(screen.getByRole("button", { name: "Previous snapshot" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Next snapshot" }));
    await user.click(screen.getByRole("button", { name: "Next snapshot" }));
    expect(screen.getByTestId("machine-player-position")).toHaveTextContent(`Snapshot 3 of ${trace.snapshots.length}`);
    // The log is the replay of snapshots 1..3, newest first.
    const rows = within(screen.getByRole("list", { name: "Move log" })).getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent(`${trace.id}, snapshot 3`);
    expect(screen.getByTestId("machine-decision-state")).toHaveTextContent(decide(def.rules, trace.snapshots[2]).state);
    await user.click(screen.getByRole("button", { name: "First snapshot" }));
    expect(screen.getByTestId("machine-player-position")).toHaveTextContent(`Snapshot 1 of ${trace.snapshots.length}`);
  });

  it("draws the layered statechart by default, and the ring on demand, the current state marked", async () => {
    const def = await load();
    const user = userEvent.setup();
    await openSimulator();
    const first = def.cases.find((c) => c.supported)!;
    await screen.findByRole("img", { name: `The statechart, layered: ${def.rules.states.length} states; the machine is in ${first.jq.state}` }, { timeout: 10000 });
    expect(screen.getByTestId(`machine-layered-node-${first.jq.state}`)).toHaveAttribute("data-current", "true");
    await user.click(screen.getByRole("button", { name: "Ring" }));
    expect(screen.getByRole("img", { name: `The statechart as a ring: ${def.rules.states.length} states; the machine is in ${first.jq.state}` })).toBeInTheDocument();
    expect(screen.getByTestId(`machine-ring-node-${first.jq.state}`)).toHaveAttribute("data-current", "true");
  });

  it("draws the linear view on demand: the rules' states in order, the decided state current, the log's done", async () => {
    const def = await load();
    const user = userEvent.setup();
    await openSimulator();
    const first = def.cases.find((c) => c.supported)!;
    await user.click(screen.getByRole("button", { name: "Linear" }));
    const path = screen.getByRole("list", { name: `The machine's main path: ${def.rules.states.length} steps` });
    expect(within(path).getAllByRole("listitem", { current: "step" })).toHaveLength(1);
    expect(screen.getByTestId(`machine-linear-step-${first.jq.state}`)).toHaveAttribute("data-status", "current");
    // The first move came from unknown: seen in the log.
    expect(screen.getByTestId("machine-linear-step-unknown")).toHaveAttribute("data-status", first.jq.state === "unknown" ? "current" : "done");
    expect(screen.getByTestId("machine-linear-step-ready")).toHaveTextContent("ready");
    expect(screen.queryByRole("button", { name: /^Send / })).not.toBeInTheDocument();
  });

  it("reads in Hebrew, its data as written", async () => {
    await i18n.changeLanguage("he");
    await openSimulator();
    expect(within(screen.getByTestId("machine-facts")).getByRole("group", { name: "read.complete" })).toBeInTheDocument();
    expect(within(within(screen.getByTestId("machine-facts")).getByRole("group", { name: "read.complete" })).getByRole("button", { name: "לא ידוע" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "מקרים" })).toBeInTheDocument();
  });

  it("has no WCAG A / AA violations", async () => {
    await openSimulator();
    await screen.findByTestId("machine-layered", {}, { timeout: 10000 });
    await expectNoAxeViolations(screen.getByRole("main"));
  });

  it("says so for an id no machine has, with a way back to the machines", async () => {
    renderApp("/machines/nope");
    expect(await screen.findByRole("heading", { level: 1, name: "Machine not found" }, { timeout: 10000 })).toBeInTheDocument();
    expect(screen.getByText("No machine is named “nope”.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All machines" })).toHaveAttribute("href", "/machines");
    await waitFor(() => expect(document.title).toBe("Machine — My App"));
  });
});
