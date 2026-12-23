import { afterEach, describe, expect, it, vi } from "vitest";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import i18n from "../../../i18n";
import { expectNoAxeViolations } from "../../../test/axe";
import { fakeEditorOf } from "../../../test/fakeMonacoHost";
import { renderApp } from "../../../test/renderApp";
import { myProjectsSpace, resetMyProjects } from "../projects/myProjects";
import { memorySpaceBackend } from "../projects/spaceBackend";
import { START_STORAGE_KEY } from "../runtime-v2/storage";

vi.mock("../projects/monacoHost", () => import("../../../test/fakeMonacoHost"));

/** A job that takes its input as the web research one does: a text, a number with limits, a role's model and effort. */
const JOB = `import { createMachine } from "xstate";
const role = (title) => ({ title, type: "object", required: ["model", "effort"], additionalProperties: false, properties: {
  model: { title: "Model", type: "string", enum: ["opus", "sonnet", "fable"] },
  effort: { title: "Effort", type: "string", enum: ["low", "medium", "high"] },
} });
const inputSchema = { type: "object", required: ["topic", "rounds", "roles"], additionalProperties: false, properties: {
  topic: { title: "Topic", type: "string", minLength: 1, default: "Maps" },
  rounds: { title: "Extra rounds", type: "integer", minimum: 0, maximum: 5, default: 1 },
  roles: { title: "Roles", type: "object", required: ["planner", "writer"], additionalProperties: false,
    properties: { planner: role("Planner"), writer: role("Writer") },
    default: { planner: { model: "opus", effort: "high" }, writer: { model: "opus", effort: "high" } } },
  hints: { title: "Hints", type: "array", items: { type: "object" } },
} };
export const machine = createMachine({
  id: "job",
  meta: { input: inputSchema },
  context: ({ input }) => ({ given: input ?? "nothing" }),
  initial: "planning",
  states: {
    planning: { meta: { flow: { who: "agent", role: "Planner", model: ({ context }) => context.given.roles.planner.model + ", " + context.given.roles.planner.effort } }, on: { NEXT: "writing" } },
    writing: {},
  },
});`;
const PLAIN = `import { createMachine } from "xstate";
export const machine = createMachine({ id: "plain", context: ({ input }) => ({ given: input ?? "nothing" }), initial: "a", states: { a: {} } });`;

const project = (code: string) => ({ meta: { title: "Job" }, files: { "main.ts": code } });
const open = async (projects: Record<string, string>, path = "job", search = "?tab=graph&view=flow") => {
  resetMyProjects(memorySpaceBackend({ projects: Object.fromEntries(Object.entries(projects).map(([at, code]) => [at, project(code)])) }));
  const view = renderApp(`/projects/${path}/main.ts${search}`);
  await screen.findByTestId("playground-tabs-controls-body", {}, { timeout: 10000 });
  return view;
};
const toggle = () => screen.getByRole("button", { name: /^Start with…/ });
const form = () => screen.getByRole("form", { name: "Start with…" });
const planner = () => within(within(form()).getByRole("group", { name: "Planner" }));
const pick = async (user: ReturnType<typeof userEvent.setup>, field: HTMLElement, option: string) => {
  await user.click(field);
  await user.click(await screen.findByRole("option", { name: option }));
};
/** The planner's model, in its card's chip. */
const plannerCard = () => within(screen.getByTestId("playground-tabs-flow-card-planning")).getByRole("img", { name: /^Model: / });
const stored = () => JSON.parse(localStorage.getItem(START_STORAGE_KEY) ?? "{}") as Record<string, unknown>;

describe("Start with…", () => {
  afterEach(async () => {
    await i18n.changeLanguage("en");
  });

  it("starts with the machine's defaults, says so, and shows them in a form folded at first", async () => {
    const user = userEvent.setup();
    await open({ job: JOB });
    await waitFor(() => expect(plannerCard()).toHaveTextContent("opus, high"));
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(toggle()).toHaveTextContent("Started with the machine's defaults");
    await user.click(toggle());
    expect(within(form()).getByRole("textbox", { name: "Topic" })).toHaveValue("Maps");
    expect(within(form()).getByRole("spinbutton", { name: "Extra rounds" })).toHaveValue(1);
    expect(within(form()).getByRole("spinbutton", { name: "Extra rounds" })).toHaveAccessibleDescription("0 to 5");
    expect(planner().getByRole("combobox", { name: "Model" })).toHaveTextContent("opus");
    // What the form can't draw is there as JSON, not left out.
    expect(within(form()).getByRole("textbox", { name: "Hints" })).toHaveAccessibleDescription("as JSON · optional");
    expect(screen.getByRole("button", { name: "Start with the defaults" })).toBeDisabled();
    await expectNoAxeViolations(screen.getByTestId("playground-tabs-sidebar"));
  });

  it("starts the run again with what is chosen, having said so; Reset and Back keep it, the defaults come back in one press", async () => {
    const user = userEvent.setup();
    await open({ job: JOB });
    await waitFor(() => expect(plannerCard()).toHaveTextContent("opus, high"));
    await user.click(screen.getByRole("button", { name: "NEXT" }));
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("writing");
    await user.click(toggle());
    await pick(user, planner().getByRole("combobox", { name: "Model" }), "fable");
    await pick(user, planner().getByRole("combobox", { name: "Effort" }), "medium");
    expect(toggle()).toHaveTextContent("Started with the machine's defaults; your edits aren't in it yet");
    const start = screen.getByRole("button", { name: "Start again with these" });
    expect(start).toHaveAccessibleDescription("Either one starts the run again from the beginning: the 1 event you sent is lost.");
    await user.click(start);

    // From the beginning, with them; the form folded, its line saying so and focused.
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("planning");
    expect(plannerCard()).toHaveTextContent("fable, medium");
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(toggle()).toHaveTextContent("Started with 2 values of yours");
    expect(toggle()).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "NEXT" }));
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(plannerCard()).toHaveTextContent("fable, medium");
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(plannerCard()).toHaveTextContent("fable, medium");

    await user.click(toggle());
    await user.click(screen.getByRole("button", { name: "Start with the defaults" }));
    expect(plannerCard()).toHaveTextContent("opus, high");
    expect(toggle()).toHaveTextContent("Started with the machine's defaults");
    expect(stored()).toEqual({});
  });

  it("starts nothing while a value is wrong: said at its field, the first of them focused", async () => {
    const user = userEvent.setup();
    await open({ job: JOB });
    await user.click(screen.getByRole("button", { name: "NEXT" }));
    await user.click(toggle());
    const rounds = within(form()).getByRole("spinbutton", { name: "Extra rounds" });
    await user.clear(within(form()).getByRole("textbox", { name: "Topic" }));
    await user.clear(rounds);
    // Enter in a field starts, as a form's does.
    await user.type(rounds, "9{Enter}");
    expect(screen.getByRole("alert")).toHaveTextContent("Not started: 2 fields need another look.");
    expect(rounds).toHaveAccessibleDescription("It must be 5 or less.");
    expect(within(form()).getByRole("textbox", { name: "Topic" })).toHaveAccessibleDescription("It needs a value.");
    await waitFor(() => expect(within(form()).getByRole("textbox", { name: "Topic" })).toHaveFocus());
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("writing");
    await expectNoAxeViolations(form());
    await user.type(within(form()).getByRole("textbox", { name: "Topic" }), "Trains");
    await user.clear(rounds);
    await user.type(rounds, "0{Enter}");
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("planning");
    expect(stored()).toEqual({ "mine:job": { topic: "Trains", rounds: 0, roles: { planner: { model: "opus", effort: "high" }, writer: { model: "opus", effort: "high" } } } });
  });

  it("remembers the values per project, a move included", async () => {
    const user = userEvent.setup();
    const { router } = await open({ job: JOB, other: JOB });
    await user.click(toggle());
    await pick(user, planner().getByRole("combobox", { name: "Model" }), "sonnet");
    await user.click(screen.getByRole("button", { name: "Start again with these" }));
    await act(() => router.navigate("/projects/other/main.ts?tab=graph&view=flow"));
    await waitFor(() => expect(plannerCard()).toHaveTextContent("opus, high"));
    expect(toggle()).toHaveTextContent("the machine's defaults");
    await act(() => router.navigate("/projects/job/main.ts?tab=graph&view=flow"));
    await waitFor(() => expect(plannerCard()).toHaveTextContent("sonnet, high"));
    await act(async () => {
      await myProjectsSpace().createFolder("team");
      await myProjectsSpace().moveProject("job", "team");
    });
    await waitFor(() => expect(router.state.location.pathname).toBe("/projects/team/job/main.ts"));
    expect(plannerCard()).toHaveTextContent("sonnet, high");
    expect(Object.keys(stored())).toEqual(["mine:team/job"]);
  });

  it("drops the values when they no longer fit the machine, and says which; edits elsewhere in the code keep them", async () => {
    const user = userEvent.setup();
    localStorage.setItem(START_STORAGE_KEY, JSON.stringify({ "mine:job": { topic: "Maps", rounds: 0, roles: { planner: { model: "fable", effort: "low" }, writer: { model: "opus", effort: "high" } } } }));
    await open({ job: JOB }, "job", "?tab=code");
    await waitFor(() => expect(toggle()).toHaveTextContent("Started with 3 values of yours"));
    const editor = fakeEditorOf(await screen.findByRole("textbox", { name: /main\.ts/ }));
    act(() => editor.type(JOB.replace('id: "job"', 'id: "job2"')));
    await waitFor(() => expect(screen.getByText("job2 (root)", { exact: false })).toBeInTheDocument());
    expect(toggle()).toHaveTextContent("Started with 3 values of yours");
    act(() => editor.type(JOB.replace('"sonnet", "fable"', '"sonnet"')));
    const notice = await screen.findByTestId("playground-tabs-start-dropped");
    expect(notice).toHaveTextContent("Your values no longer fit");
    expect(within(notice).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Roles › Planner › Model: It must be one of: opus, sonnet."]);
    expect(toggle()).toHaveTextContent("Started with the machine's defaults");
    expect(stored()).toEqual({});
    await user.click(within(notice).getByRole("button", { name: "Close" }));
    expect(screen.queryByTestId("playground-tabs-start-dropped")).not.toBeInTheDocument();
  });

  it("is not there for a machine that says nothing of its input, which starts with none", async () => {
    await open({ plain: PLAIN }, "plain", "?tab=context");
    expect(await screen.findByTestId("runtime-v2-panel-context")).toHaveTextContent("nothing");
    expect(screen.queryByText("Start with…")).not.toBeInTheDocument();
  });

  it("is in the rail's popover too, and in Hebrew", async () => {
    const user = userEvent.setup();
    await i18n.changeLanguage("he");
    resetMyProjects(memorySpaceBackend({ projects: { job: project(JOB) } }));
    renderApp("/projects/job/main.ts?tab=graph&view=flow&examples=0");
    await user.click(await screen.findByTestId("playground-tabs-rail-controls", {}, { timeout: 10000 }));
    const line = await screen.findByRole("button", { name: /^התחלה עם…/ });
    expect(line).toHaveTextContent("התחיל עם ברירות המחדל של המכונה");
    await user.click(line);
    expect(await screen.findByRole("button", { name: "התחלה מחדש עם אלה" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Planner" })).toBeInTheDocument();
  });
});
