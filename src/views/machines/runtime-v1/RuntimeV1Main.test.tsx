import { beforeAll, describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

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

/** Runtime v1 at `search`, once its lazy screen is in. */
const openPage = async (search = "") => {
  const view = renderApp(`/machines/runtime-v1${search}`);
  await screen.findByRole("tablist", { name: "Runtime views" }, { timeout: 10000 });
  expect(screen.getByRole("heading", { level: 1, name: "Runtime v1" })).toBeInTheDocument();
  return view;
};

const controls = () => screen.getByRole("region", { name: "Controls" });
const tabButton = (name: string) => within(screen.getByRole("tablist", { name: "Runtime views" })).getByRole("tab", { name });
const picker = () => screen.getByRole("combobox", { name: "Actor" });
const mainPath = (steps: number) => screen.getByRole("list", { name: `The machine's main path: ${steps} steps` });

/** Pick the actor whose option starts with `name`. */
const pickActor = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  await user.click(picker());
  await user.click(await screen.findByRole("option", { name: new RegExp(`^${name}`) }));
};

describe("Runtime v1", () => {
  it("asks for the sidebar's rail and names its page", () => {
    const route = appRoutes[0].children!.find((r) => r.path === "/machines/runtime-v1")!;
    expect(route.handle).toEqual({ title: "pages.machinesRuntimeV1", sidebar: "collapsed" });
  });

  it("opens on the draft runtime machine, in its own folder, under its own key", async () => {
    await openPage();
    await waitFor(() => expect(document.title).toBe("Runtime v1 — My App"));
    expect(await screen.findByRole("textbox", { name: "The machine's code" })).toHaveTextContent("Runtime v1: the issue flow as a statechart");
    expect(screen.getByTestId("playground-compiled")).toHaveTextContent("TypeScript module");
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("planned");
    expect(picker()).toHaveTextContent("issue (root)");
    const tree = within(screen.getByRole("region", { name: "Examples" })).getByRole("tree", { name: "Example folders" });
    const draft = within(tree).getByRole("treeitem", { name: "Draft: the issue, its agents and the permission broker" });
    expect(draft).toHaveAttribute("aria-current", "page");
    // Nothing of the Playground's is read or written.
    expect(localStorage.getItem(PLAYGROUND_CODE_KEY)).toBeNull();
    expect(CODE_STORAGE_KEY).not.toBe(PLAYGROUND_CODE_KEY);
    expect(SNAPSHOT_STORAGE_KEY).not.toBe(PLAYGROUND_SNAPSHOT_KEY);
    await expectNoAxeViolations(screen.getByRole("main"));
  });

  it("charts and drives the picked actor, and falls back to the root when its state is left", async () => {
    const user = userEvent.setup();
    await openPage("?tab=graph");
    // The issue's success line.
    expect(await screen.findByTestId("playground-tabs-linear")).toBeInTheDocument();
    expect(mainPath(10)).toBeInTheDocument();
    await user.click(within(controls()).getByRole("button", { name: "APPROVE" }));
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("executing");

    // The executor: its own chart, its own state, its own events.
    await pickActor(user, "executor");
    expect(picker()).toHaveTextContent("executor");
    expect(mainPath(2)).toBeInTheDocument();
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("working");
    expect(within(controls()).queryByRole("button", { name: "APPROVE" })).not.toBeInTheDocument();
    await user.click(within(controls()).getByRole("button", { name: "run asks permission" }));
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("asking");

    // The issue waits on you without moving: its context says so.
    await pickActor(user, "issue");
    await user.click(tabButton("Context"));
    expect(screen.getByTestId("playground-tabs-context")).toHaveTextContent('"tool": "Bash"');
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("executing");

    // The broker shows the card; allowed once, the executor works again.
    await pickActor(user, "permissions");
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("waitingOnUser");
    await user.click(within(controls()).getByRole("button", { name: "allow once" }));
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("idle");

    // Its Status tab is its own: the broker's log.
    await user.click(tabButton("Status"));
    const log = within(screen.getByRole("list", { name: "Event log" })).getAllByRole("listitem").map((li) => li.textContent);
    expect(log).toEqual(["init → idle", "ASK → waitingOnUser", "allow once → idle"]);

    // The executor finishes: its state is left, so the pick goes back to the root.
    await pickActor(user, "executor");
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("working");
    await user.click(within(controls()).getByRole("button", { name: "run finishes" }));
    await waitFor(() => expect(picker()).toHaveTextContent("issue (root)"));
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("qa");

    // Back undoes the child's event too: the executor is there again, still picked from the root.
    await user.click(within(controls()).getByRole("button", { name: "Back" }));
    await waitFor(() => expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("executing"));
    await pickActor(user, "executor");
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("working");
  });

  it("saves the snapshot under its own key", async () => {
    const user = userEvent.setup();
    await openPage("?tab=snapshot");
    await user.click(within(controls()).getByRole("button", { name: "APPROVE" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(JSON.parse(localStorage.getItem(SNAPSHOT_STORAGE_KEY)!)).toMatchObject({ value: "executing" });
    expect(localStorage.getItem(PLAYGROUND_SNAPSHOT_KEY)).toBeNull();
  });
});
