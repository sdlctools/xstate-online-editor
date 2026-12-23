import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import i18n from "../../../i18n";
import { expectNoAxeViolations } from "../../../test/axe";
import { renderApp } from "../../../test/renderApp";
import { researchJob } from "../../../test/researchJob";
import AppThemeWithLang from "../../../theme/AppThemeWithLang";
import { linearModel, mainPathMeta } from "../linear/linearModel";
import { activeIds, chartOf } from "../playground/chartModel";
import { RuntimeSession } from "../runtime-v1/session";
import FlowDiagram from "./FlowDiagram";
import { flowModel, visitedStates } from "./flowModel";

let running: RuntimeSession | null = null;

/** The research job after `events`, drawn as the Graph tab draws it. */
const renderJob = (...events: string[]) => renderJobIn(null, ...events);

/** The same, its main path wrapped to `wrapWidth`. */
const renderJobIn = (wrapWidth: number | null, ...events: string[]) => {
  const chart = chartOf(researchJob);
  const model = flowModel(researchJob, chart, linearModel(chart, { mainPath: mainPathMeta(researchJob) }));
  const session = RuntimeSession.of(researchJob);
  session.start();
  running = session;
  for (const type of events) session.send({ type });
  const onSend = vi.fn();
  const onReveal = vi.fn();
  const seen = new Set(session.entries.flatMap((e) => activeIds(researchJob, e.value!)));
  render(
    <AppThemeWithLang>
      <FlowDiagram
        model={model}
        active={new Set(activeIds(researchJob, session.snapshot!.value))}
        visited={visitedStates(chart, seen, session.taken)}
        taken={session.taken}
        snapshot={session.snapshot}
        canSend={(type) => session.can({ type })}
        onSend={onSend}
        onReveal={onReveal}
        wrapWidth={wrapWidth}
        testId="flow"
      />
    </AppThemeWithLang>,
  );
  return { onSend, onReveal };
};
const card = (key: string) => screen.getByTestId(`flow-card-${key}`);

describe("the Flow view", () => {
  afterEach(async () => {
    running?.stop();
    running = null;
    await i18n.changeLanguage("en");
  });

  it("shows where the run is, how far, and the way it took, in words too", async () => {
    const { onReveal } = renderJob("DONE", "EVENTS.EXTERNAL.CHANGE", "DONE", "EVENTS.EXTERNAL.APPROVE", "DONE");
    expect(screen.getByTestId("flow-now")).toHaveTextContent("Now: searching · 1 of 3 ended");
    expect(card("planning")).toHaveAttribute("data-status", "visited");
    expect(within(card("planning")).getByTitle("Visited")).toBeInTheDocument();
    expect(card("searching")).toHaveAttribute("data-status", "current");
    expect(card("searching")).toHaveTextContent(/^AgentsNowsearchingResearcherssonnet · medium.*findings with their quotes1 of 3 ended/);
    expect(card("checking")).toHaveTextContent("Not reached yet");
    // Its progress is said only while the machine is in it.
    expect(card("checking")).not.toHaveTextContent("extra rounds");
    expect(screen.getByTestId("flow-next-planReady")).toHaveAttribute("data-taken", "true");
    expect(screen.getByTestId("flow-next-searching")).not.toHaveAttribute("data-taken");
    const back = within(screen.getByRole("list", { name: "Going back" })).getAllByRole("listitem");
    expect(back.map((li) => li.textContent)).toEqual([
      "Back to planning, from planReady: (taken)change this",
      "Back to searching, from checking:gaps, a round left",
      "Back to writing, from reportReady:change this",
    ]);
    expect(onReveal).toHaveBeenCalledExactlyOnceWith(card("searching"));
    await expectNoAxeViolations(screen.getByTestId("flow"));
  });

  it("shows the model in a chip that says it is the model, and is no button; none where the machine names none", () => {
    renderJob();
    const chip = within(card("searching")).getByRole("img", { name: "Model: sonnet · medium" });
    expect(chip).toHaveTextContent("sonnet · medium");
    expect(within(card("searching")).getByTestId("flow-role")).toHaveTextContent(/^Researchers$/);
    expect(within(card("searching")).queryByRole("button")).not.toBeInTheDocument();
    for (const key of ["planReady", "done"]) expect(within(card(key)).queryByRole("img", { name: /^Model/ })).not.toBeInTheDocument();
  });

  it("marks the cards a failure leads from, and says beside its state what leads there and back", () => {
    renderJob("DONE", "EVENTS.EXTERNAL.APPROVE", "FAIL", "FAIL", "FAIL");
    expect(within(card("searching")).getByRole("img", { name: "nothing was found, the agent failed: to needsYou (A)" })).toBeInTheDocument();
    expect(within(card("planReady")).queryByRole("img", { name: /needsYou/ })).not.toBeInTheDocument();
    expect(card("needsYou")).toHaveAttribute("data-status", "current");
    const lines = within(screen.getByTestId("flow-ways-needsYou")).getAllByRole("listitem");
    expect(lines.map((li) => [li.textContent, li.dataset.taken])).toEqual([
      ["the agent failed from planning, searching, checking, writing", undefined],
      ["nothing was found from searching (taken)", "true"],
      ["try again back to planning, searching, checking, writing", undefined],
    ]);
  });

  it("sends an event from its words when the machine takes it now, and lists what moves nothing", async () => {
    const user = userEvent.setup();
    const { onSend } = renderJob("DONE");
    await user.click(screen.getByRole("button", { name: "cancel: send EVENTS.EXTERNAL.CANCEL" }));
    expect(onSend).toHaveBeenLastCalledWith("EVENTS.EXTERNAL.CANCEL");
    const more = screen.getByRole("button", { name: /^13 more transitions/ });
    expect(more).toHaveAttribute("aria-expanded", "false");
    await user.click(more);
    await user.click(within(screen.getByTestId("flow-others")).getByRole("button", { name: "approve: send EVENTS.EXTERNAL.APPROVE" }));
    expect(onSend).toHaveBeenLastCalledWith("EVENTS.EXTERNAL.APPROVE");
    await expectNoAxeViolations(screen.getByTestId("flow"));
  });

  it("says that the machine finished", () => {
    renderJob("EVENTS.EXTERNAL.CANCEL");
    expect(screen.getByTestId("flow-now")).toHaveTextContent("Finished at cancelled");
    expect(within(card("cancelled")).getByTitle("Finished")).toBeInTheDocument();
  });

  it("is in Hebrew too, the machine's own words as written, left to right", async () => {
    await i18n.changeLanguage("he");
    renderJob();
    expect(screen.getByTestId("flow-now")).toHaveTextContent("עכשיו: planning");
    expect(card("planning")).toHaveTextContent("סוכן");
    expect(card("planning").closest("[dir=ltr]")).not.toBeNull();
    expect(screen.getByRole("list", { name: "חזרה אחורה" })).toBeInTheDocument();
  });

  it("wraps into rows, the same steps and ways in the same order, those between rows named", async () => {
    const { onReveal } = renderJobIn(1000, "DONE", "EVENTS.EXTERNAL.APPROVE", "DONE", "DONE", "DONE");
    expect(screen.getByTestId("flow")).toHaveAttribute("data-per-row", "3");
    const steps = within(screen.getByRole("list", { name: "The machine as a flow: 7 steps on its main path" })).getAllByRole("listitem").filter((li) => li.querySelector("[data-testid^=flow-card-]"));
    expect(steps.map((li) => li.querySelector<HTMLElement>("[data-testid^=flow-card-]")!.dataset.testid!.slice("flow-card-".length))).toEqual(["planning", "planReady", "searching", "checking", "writing", "reportReady", "done"]);
    // The turn is the step's way forward as any other: its words, taken or not, in the step's own item.
    expect(within(steps[2]).getByTestId("flow-next-searching")).toHaveTextContent("To checking: (taken)all ended");
    expect(within(steps[2]).getByTestId("flow-next-searching")).toHaveAttribute("data-taken", "true");
    expect(within(steps[5]).getByTestId("flow-next-reportReady")).not.toHaveAttribute("data-taken");
    // The loop from checking to searching crosses the rows; the other two are as in one line.
    expect(screen.getByTestId("flow-arc-checking-searching")).toHaveAttribute("data-crosses", "true");
    expect(screen.getByTestId("flow-arc-checking-searching")).toHaveTextContent("Back to searching, from checking:gaps, a round leftto searching");
    expect(screen.getByTestId("flow-arc-planReady-planning")).not.toHaveAttribute("data-crosses");
    expect(onReveal).toHaveBeenCalledExactlyOnceWith(card("checking"));
    await expectNoAxeViolations(screen.getByTestId("flow"));
  });

  it("is switched from the toolbar, by the keyboard too, the choice in the address, and rows follow the pane", async () => {
    const user = userEvent.setup();
    let pane = 1000;
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.testid === "playground-tabs-viewport" ? pane : 0;
    });
    const { router } = renderApp("/examples/runtime-v1/draft/main.ts?tab=graph&view=flow");
    const perRow = async () => (await screen.findByTestId("playground-tabs-flow", {}, { timeout: 10000 })).dataset.perRow;
    expect(await perRow()).toBe("10");
    const toggle = screen.getByRole("button", { name: "Wrap the main path into rows" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    toggle.focus();
    await user.keyboard("{Enter}");
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(router.state.location.search).toContain("wrap=1");
    expect(await perRow()).toBe("3");
    // Zoomed in, the rows are shorter rather than wider than the pane.
    await user.click(screen.getByRole("button", { name: "Zoom in (+)" }));
    expect(await perRow()).toBe("2");
    await user.click(screen.getByRole("button", { name: /back to 100%/ }));
    // The other views have no line to wrap; the choice is kept for the way back, and by the address.
    await user.click(screen.getByRole("button", { name: "Linear" }));
    expect(screen.queryByRole("button", { name: "Wrap the main path into rows" })).not.toBeInTheDocument();
    pane = 700;
    await user.click(screen.getByRole("button", { name: "Flow" }));
    expect(await perRow()).toBe("2");
    await expectNoAxeViolations(screen.getByRole("tabpanel", { name: "Graph" }));
    await user.click(screen.getByRole("button", { name: "Wrap the main path into rows" }));
    expect(await perRow()).toBe("10");
    expect(router.state.location.search).toContain("wrap=0");
  });

  it("is the Graph tab's third view, by its toggle and its address, over a machine that says nothing of itself", async () => {
    const user = userEvent.setup();
    const { router } = renderApp("/examples/orchestration/orchestrator/main.ts?tab=graph");
    await screen.findByTestId("playground-tabs-linear", {}, { timeout: 10000 });
    await user.click(screen.getByRole("button", { name: "Flow" }));
    expect(router.state.location.search).toContain("view=flow");
    expect(screen.getByRole("heading", { name: "Flow" })).toBeInTheDocument();
    expect(screen.getByTestId("playground-tabs-flow-card-idle")).toHaveTextContent("Waits for an event");
    await user.click(screen.getByRole("button", { name: "start: send start" }));
    const working = screen.getByTestId("playground-tabs-flow-card-working");
    expect(working).toHaveAttribute("data-status", "current");
    expect(screen.getByTestId("playground-tabs-flow-now")).toHaveTextContent("Now: working › running, waiting");
    expect(within(working).getByTestId("playground-tabs-flow-inside-running")).toHaveTextContent("fakeRun, heartbeat");
    await expectNoAxeViolations(screen.getByRole("tabpanel", { name: "Graph" }));
  });
});
