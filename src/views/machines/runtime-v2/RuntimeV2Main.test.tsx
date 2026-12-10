import { beforeAll, describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EditorView } from "@codemirror/view";

import { expectNoAxeViolations } from "../../../test/axe";
import { appRoutes } from "../../../routes";
import { renderApp } from "../../../test/renderApp";
import { STARTER_CODE } from "../playground/examples";
import { CODE_STORAGE_KEY, SNAPSHOT_STORAGE_KEY } from "./storage";

// CodeMirror measures text ranges, which jsdom lays out no more than anything else.
beforeAll(() => {
  const empty = () => ({ x: 0, y: 0, width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0, toJSON: () => ({}) }) as DOMRect;
  Range.prototype.getClientRects = () => ({ length: 0, item: () => null, [Symbol.iterator]: [][Symbol.iterator] }) as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = empty;
});

/** Runtime v2, the home page, at `search`, once its lazy screen is in. */
const openPage = async (search = "", path = "/") => {
  const view = renderApp(`${path}${search}`);
  await screen.findByRole("tablist", { name: "Runtime views" }, { timeout: 10000 });
  expect(screen.getByRole("heading", { level: 1, name: "Runtime v2" })).toBeInTheDocument();
  return view;
};

const controls = () => screen.getByRole("region", { name: "Controls" });
const sidebar = () => screen.getByRole("region", { name: "Controls sidebar" });
const nav = () => screen.getByRole("navigation", { name: "Main navigation" });
const code = () => screen.findByRole("textbox", { name: "The machine's code" });
const group = (name: string) => within(controls()).getByRole("group", { name });
const picker = () => screen.getByRole("combobox", { name: "Actor" });
const state = () => screen.getByTestId("playground-tabs-state");

/** Pick the actor whose option starts with `name`. */
const pickActor = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  await user.click(picker());
  await user.click(await screen.findByRole("option", { name: new RegExp(`^${name}`) }));
};

describe("Runtime v2", () => {
  it("is the home page and its examples' addresses: names its page, and no longer asks for the sidebar's rail", () => {
    const route = appRoutes[0].children!.find((r) => r.children?.some((child) => child.index === true))!;
    expect(route.handle).toEqual({ title: "pages.machinesRuntimeV2" });
    expect(route.children!.map((child) => child.path ?? "index")).toEqual(["index", "examples/:exampleId"]);
  });

  it("is still there at its old address, redirected home with its query", async () => {
    const { router } = await openPage("?tab=snapshot", "/machines/runtime-v2");
    expect(router.state.location.pathname).toBe("/");
    expect(router.state.location.search).toBe("?tab=snapshot");
    expect(screen.getByRole("tab", { name: "Snapshot" })).toHaveAttribute("aria-selected", "true");
  });

  it("opens on the v2 draft, under its own key, its controls grouped by namespace, the examples in the shell's sidebar", async () => {
    await openPage();
    await waitFor(() => expect(document.title).toBe("Runtime v2 — Settle"));
    expect(await code()).toHaveTextContent("Runtime v2: Runtime v1's issue flow, reworked");
    // The station was up at once: the issue has left connecting.
    expect(state()).toHaveTextContent("planned");
    expect(picker()).toHaveTextContent("issue (root)");
    // The page's own sidebar is the controls alone; the examples are the shell's, its sidebar wide.
    expect(within(sidebar()).queryByRole("region", { name: "Examples" })).not.toBeInTheDocument();
    expect(within(sidebar()).queryByRole("tree")).not.toBeInTheDocument();
    expect(screen.queryByTestId("playground-tabs-examples")).not.toBeInTheDocument();
    expect(screen.getByTestId("layout-sidebar-container")).not.toHaveAttribute("data-collapsed");
    expect(within(nav()).getByRole("link", { name: "Runtime v2" })).toHaveAttribute("aria-current", "page");
    expect(within(nav()).getByRole("button", { name: "Examples" })).toHaveAttribute("aria-expanded", "false");

    // The user's events under their namespace; the internal ones hidden, the switch off.
    expect(within(group("EVENTS.USER")).getByRole("button", { name: "USER.APPROVE" })).toBeEnabled();
    expect(within(controls()).getByRole("group", { name: "EVENTS.FACTS" })).toBeInTheDocument();
    expect(within(controls()).queryByRole("group", { name: "EVENTS.AGENT" })).not.toBeInTheDocument();
    const internal = within(controls()).getByRole("switch", { name: "Show internal events" });
    expect(internal).not.toBeChecked();

    await expectNoAxeViolations(screen.getByRole("main"));
  });

  it("moves the world from the station, and shows the internal events when asked", async () => {
    const user = userEvent.setup();
    await openPage();
    await user.click(within(group("EVENTS.USER")).getByRole("button", { name: "USER.APPROVE" }));
    expect(state()).toHaveTextContent('"start":"waiting"');
    await user.click(within(group("EVENTS.USER")).getByRole("button", { name: "USER.EXECUTE" }));
    expect(state()).toHaveTextContent("executing");

    // The station: the world's buttons, under EVENTS.SIM.
    await pickActor(user, "station");
    expect(state()).toHaveTextContent("ready");
    await user.click(within(group("EVENTS.SIM")).getByRole("button", { name: "SIM.RUN.FINISH" }));
    // The station outlives the run: the pick stays on it; the issue has moved on.
    expect(picker()).toHaveTextContent("station");
    await pickActor(user, "issue");
    expect(state()).toHaveTextContent("qa");

    // Internal events, when asked for: what the issue's agents tell it, listed last.
    expect(within(controls()).queryByRole("group", { name: "EVENTS.AGENT" })).not.toBeInTheDocument();
    await user.click(within(controls()).getByRole("switch", { name: "Show internal events" }));
    const groups = within(screen.getByTestId("playground-tabs-events")).getAllByRole("group");
    expect(groups.map((g) => g.getAttribute("data-testid"))).toEqual([
      "playground-tabs-events-group-EVENTS.USER",
      "playground-tabs-events-group-EVENTS.FACTS",
      "playground-tabs-events-group-EVENTS.AGENT",
    ]);
  });

  it("saves the snapshot under its own key", async () => {
    const user = userEvent.setup();
    await openPage("?tab=snapshot");
    await user.click(within(group("EVENTS.USER")).getByRole("button", { name: "USER.APPROVE" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(JSON.parse(localStorage.getItem(SNAPSHOT_STORAGE_KEY)!)).toMatchObject({ value: { approved: { start: "waiting" } } });
  });

  it("folds its sidebar to a rail with the controls alone", async () => {
    const user = userEvent.setup();
    await openPage();
    await user.click(within(sidebar()).getByRole("button", { name: "Collapse the sidebar" }));
    expect(sidebar()).toHaveAttribute("data-collapsed");
    expect(within(sidebar()).getAllByRole("button").map((button) => button.getAttribute("aria-label") ?? button.textContent)).toEqual(["Controls", "Expand the sidebar"]);
  });
});

describe("an example's address", () => {
  it("loads that example in place of the saved code, with a new session, the sidebar marking it, the page's query kept", async () => {
    localStorage.setItem(CODE_STORAGE_KEY, "// the user's own machine");
    await openPage("?tab=status", "/examples/starter");
    await waitFor(() => expect(localStorage.getItem(CODE_STORAGE_KEY)).toBe(STARTER_CODE));
    await waitFor(() => expect(state()).toHaveTextContent("Initial state"));
    expect(screen.getByRole("tab", { name: "Status" })).toHaveAttribute("aria-selected", "true");
    expect(document.title).toBe("Runtime v2 — Settle");
    const starter = within(nav()).getByRole("link", { name: "Starter: states, a guard, a parent" });
    expect(starter).toHaveAttribute("aria-current", "page");
    expect(within(nav()).getByRole("button", { name: "Basics" })).toHaveAttribute("aria-expanded", "true");
    expect(within(nav()).getByRole("link", { name: "Runtime v2" })).not.toHaveAttribute("aria-current");
    await expectNoAxeViolations(screen.getByRole("main"));
  });

  it("moves between examples by the sidebar's links and by Back and Forward, the page kept", async () => {
    const user = userEvent.setup();
    const { router } = await openPage("", "/examples/starter");
    await waitFor(() => expect(state()).toHaveTextContent("Initial state"));
    await user.click(within(nav()).getByRole("button", { name: "Runtime v2" }));
    await user.click(within(nav()).getByRole("link", { name: "Draft: the station, gates and runs by request" }));
    expect(router.state.location.pathname).toBe("/examples/runtime-v2-draft");
    await waitFor(() => expect(state()).toHaveTextContent("planned"));
    await router.navigate(-1);
    await waitFor(() => expect(state()).toHaveTextContent("Initial state"));
    expect(within(nav()).getByRole("link", { name: "Starter: states, a guard, a parent" })).toHaveAttribute("aria-current", "page");
    await router.navigate(1);
    await waitFor(() => expect(state()).toHaveTextContent("planned"));
  });

  it("goes back to the home page once the code is edited away from the example, so a reload keeps the edits", async () => {
    const { router } = await openPage("?tab=code", "/examples/starter");
    await waitFor(() => expect(localStorage.getItem(CODE_STORAGE_KEY)).toBe(STARTER_CODE));
    expect(router.state.location.pathname).toBe("/examples/starter");
    // Typed at the editor's end, as the reader would.
    const view = EditorView.findFromDOM(await code())!;
    view.dispatch({ changes: { from: view.state.doc.length, insert: "\n// mine" } });
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(router.state.location.search).toBe("?tab=code");
    await waitFor(() => expect(localStorage.getItem(CODE_STORAGE_KEY)).toBe(`${STARTER_CODE}\n// mine`));
    expect(within(nav()).queryByRole("link", { name: "Starter: states, a guard, a parent" })).not.toHaveAttribute("aria-current");
  });

  it("is where the Code tab's examples menu goes", async () => {
    const user = userEvent.setup();
    const { router } = await openPage("?tab=code");
    await user.click(within(screen.getByRole("main")).getByRole("button", { name: "Examples" }));
    await user.click(await screen.findByRole("menuitem", { name: "Basics / Starter: states, a guard, a parent" }));
    expect(router.state.location.pathname).toBe("/examples/starter");
    expect(router.state.location.search).toBe("?tab=code");
    await waitFor(() => expect(state()).toHaveTextContent("Initial state"));
  });

  it("goes back to the home page for an example it does not have", async () => {
    const { router } = await openPage("?tab=graph", "/examples/no-such-example");
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(router.state.location.search).toBe("?tab=graph");
  });
});
