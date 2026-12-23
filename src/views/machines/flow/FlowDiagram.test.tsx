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
const renderJob = (...events: string[]) => {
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
    expect(card("searching")).toHaveTextContent(/^AgentsNowsearchingResearchers · sonnet.*findings with their quotes1 of 3 ended/);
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
