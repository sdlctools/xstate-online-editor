import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import i18n from "../../../i18n";
import { expectNoAxeViolations } from "../../../test/axe";
import { renderApp } from "../../../test/renderApp";
import { resetMyProjects } from "../projects/myProjects";
import { memorySpaceBackend } from "../projects/spaceBackend";

vi.mock("../projects/monacoHost", () => import("../../../test/fakeMonacoHost"));

const LONG = "word ".repeat(100).trim();
const JOB = `import { assign, createMachine } from "xstate";
const helper = createMachine({ id: "helper", initial: "on", states: { on: {} } });
const keeper = createMachine({ id: "keeper", context: { kept: ["x"] }, initial: "on", states: { on: {} } });
export const machine = createMachine({
  id: "job",
  context: {
    zeta: "Maps", count: 3, digits: "3", off: false, note: null, blank: "", none: [], nothing: {}, long: ${JSON.stringify(LONG)},
    roles: { planner: { model: "opus", effort: "high", tools: ["web"] }, writer: { model: "sonnet" } },
    found: [{ id: "q1", text: "one" }],
  },
  invoke: [{ id: "helper", src: helper }, { id: "keeper", src: keeper }],
  on: {
    FIND: { actions: assign({ count: ({ context }) => context.count + 1, found: ({ context }) => [...context.found, { id: "q2", text: "two" }] }) },
    CLEAR: { actions: assign({ found: [] }) },
    NOTHING: { actions: () => {} },
  },
  initial: "a", states: { a: {} },
});`;
/** Holds itself: no JSON of it. */
const LOOP = `import { createMachine } from "xstate";
const loop = { name: "loop" }; loop.self = loop;
export const machine = createMachine({ id: "loop", context: { loop }, initial: "a", states: { a: {} } });`;

const open = async (code = JOB, search = "?tab=context") => {
  resetMyProjects(memorySpaceBackend({ projects: { job: { meta: { title: "Job" }, files: { "main.ts": code } } } }));
  const view = renderApp(`/projects/job/main.ts${search}`);
  await screen.findByTestId("playground-tabs-context-views", {}, { timeout: 10000 });
  return view;
};
const row = (path: string) => screen.getByTestId(`playground-tabs-context-tree/${path}`);
const tree = () => screen.findByTestId("playground-tabs-context-tree");
const views = () => within(screen.getByRole("tablist", { name: "Views of the context" }));
const key = (name: string) => screen.getByRole("button", { name });
const send = async (user: ReturnType<typeof userEvent.setup>, name: string) => user.click(screen.getByRole("button", { name }));
const pickActor = async (user: ReturnType<typeof userEvent.setup>, name: RegExp) => {
  await user.click(screen.getByRole("combobox", { name: "Actor" }));
  await user.click(await screen.findByRole("option", { name }));
};

describe("the Context tab", () => {
  afterEach(async () => {
    await i18n.changeLanguage("en");
  });

  it("opens on Key-value: a row per key in the machine's order, a closed value saying what is in it, plain values told apart from text", async () => {
    await open();
    const rows = within(await tree()).getAllByRole("term").map((x) => x.textContent);
    expect(rows).toEqual(["zeta", "count", "digits", "off", "note", "blank", "none", "nothing", "long", "roles", "found"]);
    expect(views().getAllByRole("tab").map((x) => x.textContent)).toEqual(["Key-value", "JSON"]);
    expect(views().getByRole("tab", { name: "Key-value" })).toHaveAttribute("aria-selected", "true");
    expect(within(row("roles")).getByRole("definition")).toHaveTextContent(/^planner · writer$/);
    expect(within(row("found")).getByRole("definition")).toHaveTextContent(/^1 item$/);
    const said = (path: string) => within(row(path)).getByRole("definition").textContent;
    expect(["zeta", "count", "digits", "off", "note", "blank", "none", "nothing"].map(said)).toEqual(["Maps", "3", '"3"', "false", "null", "empty text", "empty list", "empty object"]);
    // Nothing to open in them.
    expect(screen.queryByRole("button", { name: "none" })).not.toBeInTheDocument();
    expect(screen.getByTestId("playground-tabs-context-changed")).toHaveTextContent("As it started.");
    await expectNoAxeViolations(screen.getByTestId("runtime-v2-panel-context"));
  });

  it("opens and closes by the key, from the keyboard too, and shows a long text whole", async () => {
    const user = userEvent.setup();
    await open();
    await tree();
    key("roles").focus();
    await user.keyboard("{Enter}");
    expect(key("roles")).toHaveAttribute("aria-expanded", "true");
    expect(within(row("roles/planner")).getByRole("definition")).toHaveTextContent("model · effort · tools");
    await user.click(key("planner"));
    expect(row("roles/planner/effort")).toHaveTextContent("efforthigh");
    await expectNoAxeViolations(screen.getByTestId("runtime-v2-panel-context"));
    await user.click(key("roles"));
    expect(screen.queryByTestId("playground-tabs-context-tree/roles/planner")).not.toBeInTheDocument();

    expect(row("long")).not.toHaveTextContent(LONG);
    await user.click(screen.getByRole("button", { name: `Show all (${LONG.length - 160} more characters): long` }));
    expect(row("long")).toHaveTextContent(LONG);
    await user.click(screen.getByRole("button", { name: "Show less: long" }));
    expect(row("long")).not.toHaveTextContent(LONG);
  });

  it("follows the run: what the last event changed is said in words, and what was opened stays open, in another tab and through Back too", async () => {
    const user = userEvent.setup();
    await open();
    await tree();
    const changed = () => screen.getByTestId("playground-tabs-context-changed").textContent;
    await send(user, "FIND");
    expect(changed()).toBe("Changed with the last event: count · found");
    expect(row("count")).toHaveTextContent("count4changed");
    expect(row("found")).toHaveTextContent("found2 itemschanged");
    expect(row("zeta")).not.toHaveAttribute("data-change");
    // Open, the new one in it says so itself.
    await user.click(key("found"));
    expect(row("found")).not.toHaveAttribute("data-change");
    expect(row("found/0")).not.toHaveAttribute("data-change");
    expect(row("found/1")).toHaveTextContent("1id · textnew");

    await user.click(screen.getByRole("tab", { name: "Status" }));
    await user.click(screen.getByRole("tab", { name: "Context" }));
    expect(row("found/1")).toBeInTheDocument();
    await send(user, "NOTHING");
    expect(changed()).toBe("The last event changed nothing here.");
    expect(row("found/1")).not.toHaveAttribute("data-change");
    await send(user, "CLEAR");
    expect(row("found")).toHaveTextContent("foundempty listchanged");
    await user.click(screen.getByRole("button", { name: "Back" }));
    await waitFor(() => expect(row("found/1")).toBeInTheDocument());
  });

  it("has the JSON beside it, kept in the address, which key-value leaves as it was; copied whole", async () => {
    const user = userEvent.setup();
    const { router } = await open();
    await tree();
    await user.click(views().getByRole("tab", { name: "JSON" }));
    expect(router.state.location.search).toBe("?tab=context&context=json");
    const code = screen.getByTestId("playground-tabs-context-code");
    expect(JSON.parse(code.textContent)).toMatchObject({ zeta: "Maps", digits: "3", note: null });
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    await user.click(screen.getByRole("button", { name: "Copy as JSON" }));
    expect(writeText).toHaveBeenCalledWith(code.textContent);
    expect(await screen.findByText("Context copied")).toBeInTheDocument();
    await expectNoAxeViolations(screen.getByTestId("runtime-v2-panel-context"));
    await user.click(views().getByRole("tab", { name: "Key-value" }));
    expect(router.state.location.search).toBe("?tab=context");
  });

  it("is the picked actor's, each with its own rows open; one with no context says so", async () => {
    const user = userEvent.setup();
    await open();
    await tree();
    await user.click(key("roles"));
    await pickActor(user, /^helper/);
    expect(await screen.findByText("This actor has no context: its machine keeps nothing while it runs.")).toBeInTheDocument();
    await pickActor(user, /^keeper/);
    expect(within(row("kept")).getByRole("definition")).toHaveTextContent("1 item");
    await pickActor(user, /^job/);
    expect(row("roles/writer")).toBeInTheDocument();
  });

  it("shows a context that can't be written as JSON, and says so there", async () => {
    const user = userEvent.setup();
    await open(LOOP);
    await tree();
    await user.click(key("loop"));
    expect(row("loop/self")).toHaveTextContent("name · self");
    await user.click(views().getByRole("tab", { name: "JSON" }));
    expect(screen.getByTestId("playground-tabs-context-not-json")).toHaveTextContent("This context can't be written as JSON");
  });

  it("is in Hebrew too, its keys left to right", async () => {
    await i18n.changeLanguage("he");
    await open(JOB, "?tab=context");
    await tree();
    expect(screen.getByRole("tab", { name: "מפתח־ערך" })).toHaveAttribute("aria-selected", "true");
    expect(row("found")).toHaveTextContent("פריט אחד");
    expect(within(row("found")).getByText("found")).toHaveAttribute("dir", "ltr");
    await expectNoAxeViolations(screen.getByTestId("runtime-v2-panel-context"));
  });
});
