import { afterEach, describe, expect, it, vi } from "vitest";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import i18n from "../../../i18n";
import { expectNoAxeViolations } from "../../../test/axe";
import { fakeEditorOf } from "../../../test/fakeMonacoHost";
import { renderApp } from "../../../test/renderApp";
import { hasUnsavedWork } from "../../main/unsavedWork";
import { myProjectsSpace, resetMyProjects } from "../projects/myProjects";
import { memorySpaceBackend } from "../projects/spaceBackend";
import { INPUT_STORAGE_KEY } from "../runtime-v2/storage";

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
  tools: { title: "Tools", type: "array", items: { type: "string", enum: ["web"] } },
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
const open = async (projects: Record<string, string>, path = "job", search = "?tab=input") => {
  resetMyProjects(memorySpaceBackend({ projects: Object.fromEntries(Object.entries(projects).map(([at, code]) => [at, project(code)])) }));
  const view = renderApp(`/projects/${path}/main.ts${search}`);
  await screen.findByTestId("playground-tabs-controls-body", {}, { timeout: 10000 });
  return view;
};
const tab = (name: string | RegExp) => within(screen.getByRole("tablist", { name: "Runtime views" })).getByRole("tab", { name });
const tabNames = () => within(screen.getByRole("tablist", { name: "Runtime views" })).getAllByRole("tab").map((x) => x.textContent);
const form = () => screen.getByRole("form", { name: "Input" });
const formIn = () => screen.findByRole("form", { name: "Input" });
const field = (role: string, name: string) => within(form()).getByRole(role, { name });
const pick = async (user: ReturnType<typeof userEvent.setup>, name: string, option: string) => {
  await user.click(field("combobox", name));
  await user.click(await screen.findByRole("option", { name: option }));
};
/** What the machine was started with, as its context has it. */
const given = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(tab("Context"));
  await user.click(screen.getByRole("tab", { name: "JSON" }));
  const text = (await screen.findByTestId("runtime-v2-panel-context")).textContent;
  await user.click(tab(/^Input/));
  return text;
};
const state = () => screen.getByTestId("playground-tabs-state").textContent;
const stored = () => JSON.parse(localStorage.getItem(INPUT_STORAGE_KEY) ?? "{}") as Record<string, unknown>;

/** jsdom lays nothing out: the form's width, as it would be measured. */
const stubWidth = (width: number) => vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(width);

describe("the Input tab", () => {
  afterEach(async () => {
    await i18n.changeLanguage("en");
  });

  it("is right after Code, at its own address, and in no part of the controls", async () => {
    const user = userEvent.setup();
    const { router } = await open({ job: JOB }, "job", "");
    await waitFor(() => expect(tabNames()).toEqual(["Code", "Input", "Graph", "Map", "Status", "Context", "Snapshot"]));
    expect(within(screen.getByTestId("playground-tabs-sidebar")).queryByText(/^Input/)).not.toBeInTheDocument();
    await user.click(tab("Input"));
    expect(router.state.location.search).toContain("tab=input");
    expect(within(screen.getByRole("tabpanel", { name: "Input" })).getByRole("form")).toBe(form());
  });

  it("has the plain values, then the roles as a table, each column named once, each field by its row and column", async () => {
    await open({ job: JOB });
    await formIn();
    expect(form()).toHaveTextContent(/^What the machine is given when it starts; what it remembers while it runs is on Context\./);
    expect(screen.getByTestId("runtime-v2-input-in-use")).toHaveTextContent("Started with the machine's defaults");
    expect(field("textbox", "Topic")).toHaveValue("Maps");
    expect(field("spinbutton", "Extra rounds")).toHaveAccessibleDescription("0 to 5");
    // None picked of several is said, not a blank box.
    expect(field("combobox", "Tools")).toHaveTextContent(/^none$/);
    // What the form can't draw is there as JSON, not left out.
    expect(field("textbox", "Hints")).toHaveAccessibleDescription("as JSON · optional");
    const table = within(field("group", "Roles")).getByRole("table");
    expect(within(table).getAllByRole("columnheader").map((x) => x.textContent)).toEqual(["Model", "Effort"]);
    expect(within(table).getAllByRole("rowheader").map((x) => x.textContent)).toEqual(["Planner", "Writer"]);
    expect(within(table).getByRole("combobox", { name: "Planner: Model" })).toHaveTextContent("opus");
    // The plain fields come first, whatever the order they were written in.
    expect(field("textbox", "Hints").compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("button", { name: "Start with the machine's defaults" })).toBeDisabled();
    await expectNoAxeViolations(screen.getByRole("tabpanel", { name: "Input" }));
  });

  it("stands the roles one under another where the table has no room", async () => {
    stubWidth(320);
    await open({ job: JOB });
    await formIn();
    expect(within(form()).queryByRole("table")).not.toBeInTheDocument();
    expect(within(field("group", "Planner")).getByRole("combobox", { name: "Model" })).toHaveTextContent("opus");
    await expectNoAxeViolations(form());
  });

  it("starts the run again with what is chosen, having said so, and stays; Reset and Back keep it, the defaults come back in one press", async () => {
    const user = userEvent.setup();
    const { router } = await open({ job: JOB });
    await formIn();
    await user.click(screen.getByRole("button", { name: "NEXT" }));
    expect(state()).toBe("writing");
    await pick(user, "Planner: Model", "fable");
    await pick(user, "Planner: Effort", "medium");
    expect(screen.getByTestId("runtime-v2-input-in-use")).toHaveTextContent("Started with the machine's defaults; your edits aren't in it yet");
    // Not yet: the mark is the run's.
    expect(tab("Input")).toBeInTheDocument();
    const start = screen.getByRole("button", { name: "Start again with this input" });
    expect(start).toHaveAccessibleDescription("Either one starts the run again from the beginning: the 1 event you sent is lost.");
    await user.click(start);

    // Told where the buttons are, which it leaves in sight.
    const told = screen.getByTestId("runtime-v2-input-started");
    expect(told).toHaveAttribute("role", "status");
    expect(told).toHaveTextContent("Started again with your values");
    expect(state()).toBe("planning");
    expect(router.state.location.search).toContain("tab=input");
    expect(field("combobox", "Planner: Model")).toHaveTextContent("fable");
    expect(screen.getByTestId("runtime-v2-input-in-use")).toHaveTextContent("Started with 2 values of yours");
    // Seen, and said, without opening the tab.
    expect(tab("Input (started with your values)")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "NEXT" }));
    // The run has gone on: no longer news.
    expect(told).toBeEmptyDOMElement();
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(await given(user)).toMatch(/fable[^]*medium/);
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(await given(user)).toMatch(/fable[^]*medium/);

    await user.click(screen.getByRole("button", { name: "Start with the machine's defaults" }));
    expect(screen.getByTestId("runtime-v2-input-started")).toHaveTextContent("Started again with the machine's defaults");
    expect(tab("Input")).toBeInTheDocument();
    expect(field("combobox", "Planner: Model")).toHaveTextContent("opus");
    // Its button is off: the focus isn't lost with it.
    expect(screen.getByRole("button", { name: "Start again with this input" })).toHaveFocus();
    expect(await given(user)).not.toContain("fable");
    expect(stored()).toEqual({});
  });

  it("starts nothing while a value is wrong: said at its field, the first of them focused", async () => {
    const user = userEvent.setup();
    await open({ job: JOB });
    await formIn();
    await user.click(screen.getByRole("button", { name: "NEXT" }));
    const rounds = field("spinbutton", "Extra rounds");
    await user.clear(field("textbox", "Topic"));
    await user.clear(rounds);
    // Enter in a field starts, as a form's does.
    await user.type(rounds, "9{Enter}");
    expect(within(form()).getByRole("alert")).toHaveTextContent("Not started: 2 fields need another look.");
    expect(rounds).toHaveAccessibleDescription("It must be 5 or less.");
    expect(field("textbox", "Topic")).toHaveAccessibleDescription("It needs a value.");
    await waitFor(() => expect(field("textbox", "Topic")).toHaveFocus());
    expect(state()).toBe("writing");
    await expectNoAxeViolations(form());
    await user.type(field("textbox", "Topic"), "Trains");
    await user.clear(rounds);
    await user.type(rounds, "0{Enter}");
    expect(state()).toBe("planning");
    expect(stored()).toEqual({ "mine:job": { topic: "Trains", rounds: 0, roles: { planner: { model: "opus", effort: "high" }, writer: { model: "opus", effort: "high" } } } });
  });

  it("keeps what is typed while another tab is open", async () => {
    const user = userEvent.setup();
    await open({ job: JOB });
    await formIn();
    await pick(user, "Writer: Effort", "low");
    await user.click(tab("Status"));
    await user.click(tab("Input"));
    expect(field("combobox", "Writer: Effort")).toHaveTextContent("low");
  });

  it("is unsaved work while something typed isn't in the run: a change of language asks first, and either button ends it", async () => {
    const user = userEvent.setup();
    await open({ job: JOB });
    await formIn();
    expect(hasUnsavedWork()).toBe(false);
    await user.type(field("textbox", "Topic"), " of trains");
    expect(hasUnsavedWork()).toBe(true);
    // Whatever tab is open.
    await user.click(tab("Status"));
    expect(hasUnsavedWork()).toBe(true);
    await user.click(screen.getByRole("combobox", { name: "Switch language" }));
    await user.click(await screen.findByRole("option", { name: "Hebrew" }));
    await screen.findByRole("dialog", { name: "Switch language?" });
    await user.click(screen.getByRole("button", { name: "Stay" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await user.click(tab("Input"));
    expect(field("textbox", "Topic")).toHaveValue("Maps of trains");

    await user.click(screen.getByRole("button", { name: "Start again with this input" }));
    expect(hasUnsavedWork()).toBe(false);
    await user.type(field("textbox", "Topic"), "!");
    expect(hasUnsavedWork()).toBe(true);
    await user.click(screen.getByRole("button", { name: "Start with the machine's defaults" }));
    expect(field("textbox", "Topic")).toHaveValue("Maps");
    expect(hasUnsavedWork()).toBe(false);
  });

  it("has nothing left unsaved once started, however a value was written", async () => {
    const user = userEvent.setup();
    await open({ job: JOB });
    await formIn();
    // JSON in one line, a number with a leading zero: the run has the same values, written its own way.
    await user.click(field("textbox", "Hints"));
    await user.paste('[{"a":1}]');
    await user.clear(field("spinbutton", "Extra rounds"));
    await user.type(field("spinbutton", "Extra rounds"), "02");
    expect(hasUnsavedWork()).toBe(true);
    await user.click(screen.getByRole("button", { name: "Start again with this input" }));
    expect(hasUnsavedWork()).toBe(false);
    expect(screen.getByTestId("runtime-v2-input-started")).toHaveTextContent("Started again with your values");
    expect(screen.getByTestId("runtime-v2-input-in-use")).toHaveTextContent(/^Started with 2 values of yours$/);
    expect(field("spinbutton", "Extra rounds")).toHaveValue(2);
    expect(JSON.parse((field("textbox", "Hints") as HTMLTextAreaElement).value)).toEqual([{ a: 1 }]);
    expect(stored()["mine:job"]).toMatchObject({ rounds: 2, hints: [{ a: 1 }] });
  });

  it("remembers the values per project, a move included", async () => {
    const user = userEvent.setup();
    const { router } = await open({ job: JOB, other: JOB });
    await formIn();
    await pick(user, "Planner: Model", "sonnet");
    await user.click(screen.getByRole("button", { name: "Start again with this input" }));
    await act(() => router.navigate("/projects/other/main.ts?tab=input"));
    await waitFor(() => expect(field("combobox", "Planner: Model")).toHaveTextContent("opus"));
    expect(tab("Input")).toBeInTheDocument();
    await act(() => router.navigate("/projects/job/main.ts?tab=input"));
    await waitFor(() => expect(field("combobox", "Planner: Model")).toHaveTextContent("sonnet"));
    await act(async () => {
      await myProjectsSpace().createFolder("team");
      await myProjectsSpace().moveProject("job", "team");
    });
    await waitFor(() => expect(router.state.location.pathname).toBe("/projects/team/job/main.ts"));
    expect(await given(user)).toContain("sonnet");
    expect(Object.keys(stored())).toEqual(["mine:team/job"]);
  });

  it("drops the values when they no longer fit the machine, says so whatever tab is open, and which in its own", async () => {
    const user = userEvent.setup();
    localStorage.setItem(INPUT_STORAGE_KEY, JSON.stringify({ "mine:job": { topic: "Maps", rounds: 0, roles: { planner: { model: "fable", effort: "low" }, writer: { model: "opus", effort: "high" } } } }));
    await open({ job: JOB }, "job", "?tab=code");
    await waitFor(() => expect(tab("Input (started with your values)")).toBeInTheDocument());
    const editor = fakeEditorOf(await screen.findByRole("textbox", { name: /main\.ts/ }));
    act(() => editor.type(JOB.replace('id: "job"', 'id: "job2"')));
    await waitFor(() => expect(screen.getByText("job2 (root)", { exact: false })).toBeInTheDocument());
    // An edit elsewhere in the code keeps them.
    expect(tab("Input (started with your values)")).toBeInTheDocument();
    act(() => editor.type(JOB.replace('"sonnet", "fable"', '"sonnet"')));
    expect(await screen.findByText("Your values no longer fit the machine and were dropped: see Input")).toBeInTheDocument();
    expect(stored()).toEqual({});
    await user.click(tab("Input (your values no longer fit)"));
    const notice = screen.getByTestId("runtime-v2-input-dropped");
    expect(within(notice).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Roles › Planner › Model: It must be one of: opus, sonnet."]);
    expect(screen.getByTestId("runtime-v2-input-in-use")).toHaveTextContent("Started with the machine's defaults");
    await user.click(within(notice).getByRole("button", { name: "Close" }));
    expect(screen.queryByTestId("runtime-v2-input-dropped")).not.toBeInTheDocument();
    expect(tab("Input")).toBeInTheDocument();
  });

  it("is not there for a machine that says nothing of its input; its address opens the first tab, as an unknown one's does", async () => {
    await open({ plain: PLAIN }, "plain");
    await waitFor(() => expect(tab("Code")).toHaveAttribute("aria-selected", "true"));
    expect(tabNames()).toEqual(["Code", "Graph", "Map", "Status", "Context", "Snapshot"]);
    expect(await screen.findByRole("textbox", { name: /main\.ts/ })).toBeInTheDocument();
  });

  it("starts a machine that says nothing of its input with none", async () => {
    await open({ plain: PLAIN }, "plain", "?tab=context");
    expect(await screen.findByTestId("runtime-v2-panel-context")).toHaveTextContent("nothing");
  });

  it("is in Hebrew too", async () => {
    await i18n.changeLanguage("he");
    resetMyProjects(memorySpaceBackend({ projects: { job: project(JOB) } }));
    renderApp("/projects/job/main.ts?tab=input");
    const it = await screen.findByRole("form", { name: "קלט" }, { timeout: 10000 });
    expect(it).toHaveTextContent("מה שהמכונה מקבלת כשהיא מתחילה");
    expect(within(it).getByRole("combobox", { name: "Tools" })).toHaveTextContent(/^ללא$/);
    expect(it).toHaveTextContent("התחיל עם ברירות המחדל של המכונה");
    expect(within(it).getByRole("button", { name: "התחלה מחדש עם הקלט הזה" })).toBeInTheDocument();
    expect(within(it).getByRole("combobox", { name: "Planner: Model" })).toBeInTheDocument();
  });
});
