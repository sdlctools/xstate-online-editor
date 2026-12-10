import { beforeAll, describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { expectNoAxeViolations } from "../../../test/axe";
import { appRoutes } from "../../../routes";
import { renderApp } from "../../../test/renderApp";
import { SNAPSHOT_STORAGE_KEY } from "./storage";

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
const group = (name: string) => within(controls()).getByRole("group", { name });
const picker = () => screen.getByRole("combobox", { name: "Actor" });
const state = () => screen.getByTestId("playground-tabs-state");

/** Pick the actor whose option starts with `name`. */
const pickActor = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  await user.click(picker());
  await user.click(await screen.findByRole("option", { name: new RegExp(`^${name}`) }));
};

describe("Runtime v2", () => {
  it("is the home page: asks for the sidebar's rail and names its page", () => {
    const route = appRoutes[0].children!.find((r) => r.index === true)!;
    expect(route.handle).toEqual({ title: "pages.machinesRuntimeV2", sidebar: "collapsed" });
  });

  it("is still there at its old address, redirected home with its query", async () => {
    const { router } = await openPage("?tab=snapshot", "/machines/runtime-v2");
    expect(router.state.location.pathname).toBe("/");
    expect(router.state.location.search).toBe("?tab=snapshot");
    expect(screen.getByRole("tab", { name: "Snapshot" })).toHaveAttribute("aria-selected", "true");
  });

  it("opens on the v2 draft, in its own folder, under its own key, its controls grouped by namespace", async () => {
    await openPage();
    await waitFor(() => expect(document.title).toBe("Runtime v2 — Settle"));
    expect(await screen.findByRole("textbox", { name: "The machine's code" })).toHaveTextContent("Runtime v2: Runtime v1's issue flow, reworked");
    // The station was up at once: the issue has left connecting.
    expect(state()).toHaveTextContent("planned");
    expect(picker()).toHaveTextContent("issue (root)");
    const tree = within(screen.getByRole("region", { name: "Examples" })).getByRole("tree", { name: "Example folders" });
    expect(within(tree).getByRole("treeitem", { name: "Draft: the station, gates and runs by request" })).toHaveAttribute("aria-current", "page");
    // v1's draft is still a pick away, in its own folder.
    expect(within(tree).getByRole("treeitem", { name: "Draft: the issue, its agents and the permission broker" })).toBeInTheDocument();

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
});
