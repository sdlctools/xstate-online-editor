import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { expectNoAxeViolations } from "../../../test/axe";
import { renderApp } from "../../../test/renderApp";
import { STARTER_CODE } from "../playground/examples";
import { CODE_STORAGE_KEY } from "../runtime-v2/storage";

/** Runtime v2 (the home page) on its Graph tab (Linear by default), over the starter machine, once the diagram is in. */
const openGraph = async (search = "") => {
  localStorage.setItem(CODE_STORAGE_KEY, STARTER_CODE);
  renderApp(`/?tab=graph${search}`);
  await screen.findByRole("tablist", { name: "Runtime views" }, { timeout: 10000 });
};

const zoomButtons = () => within(screen.getByRole("group", { name: "Zoom" }));
const percent = () => screen.getByTestId("playground-tabs-zoom");
const viewport = () => screen.getByRole("group", { name: /^The diagram:/ });
const scale = () => Number(screen.getByTestId("playground-tabs-zoom-content").dataset.scale);
const transform = () => screen.getByTestId("playground-tabs-zoom-content").style.transform;
const fit = () => zoomButtons().getByRole("button", { name: "Fit the whole diagram in the pane" });

/**
 * jsdom lays nothing out: the diagram and the pane are given sizes, by test id — what the zoom measures
 * (`offsetWidth` / `offsetHeight` of the diagram, `clientWidth` / `clientHeight` of the viewport).
 */
const stubSizes = (diagram: { width: number; height: number }, pane: { width: number; height: number }) => {
  const of = (el: Element, key: "width" | "height", from: "diagram" | "pane") => {
    const id = el.getAttribute("data-testid");
    if (from === "diagram" && id === "playground-tabs-zoom-content") return diagram[key];
    if (from === "pane" && id === "playground-tabs-viewport") return pane[key];
    return 0;
  };
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
    return of(this, "width", "diagram");
  });
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
    return of(this, "height", "diagram");
  });
  vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(function (this: Element) {
    return of(this, "width", "pane");
  });
  vi.spyOn(Element.prototype, "clientHeight", "get").mockImplementation(function (this: Element) {
    return of(this, "height", "pane");
  });
};

describe("the Graph tab's zoom", () => {
  it("has its buttons beside the view's toggle, named with their keys, at 100% for the Linear view", async () => {
    await openGraph();
    expect(await screen.findByTestId("playground-tabs-linear")).toBeInTheDocument();
    expect(zoomButtons().getByRole("button", { name: "Zoom out (-)" })).toBeEnabled();
    expect(zoomButtons().getByRole("button", { name: "Zoom 100%: back to 100% (0)" })).toHaveTextContent("100%");
    expect(zoomButtons().getByRole("button", { name: "Zoom in (+)" })).toBeEnabled();
    expect(fit()).toHaveAttribute("aria-pressed", "false");
    expect(viewport()).toHaveAttribute("tabindex", "0");
    expect(scale()).toBe(1);
    await expectNoAxeViolations(screen.getByRole("tabpanel", { name: "Graph" }));
  });

  it("zooms in and out by steps, scaling the diagram, and resets to 100% from the percentage", async () => {
    const user = userEvent.setup();
    await openGraph();
    await screen.findByTestId("playground-tabs-linear");

    await user.click(zoomButtons().getByRole("button", { name: "Zoom in (+)" }));
    expect(percent()).toHaveTextContent("125%");
    expect(scale()).toBe(1.25);
    expect(transform()).toBe("scale(1.25)");
    await user.click(zoomButtons().getByRole("button", { name: "Zoom in (+)" }));
    expect(percent()).toHaveTextContent("156%");

    await user.click(zoomButtons().getByRole("button", { name: "Zoom 156%: back to 100% (0)" }));
    expect(percent()).toHaveTextContent("100%");
    await user.click(zoomButtons().getByRole("button", { name: "Zoom out (-)" }));
    expect(percent()).toHaveTextContent("80%");
    expect(transform()).toBe("scale(0.8)");
  });

  it("zooms from the keyboard while the viewport has the focus: + and - step, 0 resets", async () => {
    const user = userEvent.setup();
    await openGraph();
    await screen.findByTestId("playground-tabs-linear");
    viewport().focus();
    await user.keyboard("+");
    expect(percent()).toHaveTextContent("125%");
    await user.keyboard("--");
    expect(percent()).toHaveTextContent("80%");
    await user.keyboard("0");
    expect(percent()).toHaveTextContent("100%");
  });

  it("zooms with Ctrl or ⌘ and the wheel, and only scrolls with a plain wheel", async () => {
    await openGraph();
    await screen.findByTestId("playground-tabs-linear");
    // user-event has no wheel: the event itself, which the viewport's own listener takes.
    expect(fireEvent.wheel(viewport(), { deltaY: 100 })).toBe(true);
    expect(percent()).toHaveTextContent("100%");
    expect(fireEvent.wheel(viewport(), { deltaY: -100, ctrlKey: true })).toBe(false);
    expect(percent()).toHaveTextContent("116%");
    expect(fireEvent.wheel(viewport(), { deltaY: 100, metaKey: true })).toBe(false);
    expect(percent()).toHaveTextContent("100%");
  });

  it("fits the whole diagram in the pane, never above 100%, and back to its size from the same toggle", async () => {
    const user = userEvent.setup();
    stubSizes({ width: 2000, height: 600 }, { width: 1000, height: 500 });
    await openGraph();
    await screen.findByTestId("playground-tabs-linear");

    await user.click(fit());
    expect(fit()).toHaveAttribute("aria-pressed", "true");
    expect(percent()).toHaveTextContent("50%");
    // The box around it is the scaled size: the viewport's scroll extents.
    expect(screen.getByTestId("playground-tabs-zoom-box")).toHaveStyle({ width: "1000px", height: "300px" });

    // A zoom leaves the fit, from its scale.
    await user.click(zoomButtons().getByRole("button", { name: "Zoom in (+)" }));
    expect(fit()).toHaveAttribute("aria-pressed", "false");
    expect(percent()).toHaveTextContent("63%");

    await user.click(fit());
    await user.click(fit());
    expect(fit()).toHaveAttribute("aria-pressed", "false");
    expect(percent()).toHaveTextContent("100%");
  });

  it("keeps each view's zoom: the statechart fitted, the Linear view where it was left", async () => {
    const user = userEvent.setup();
    await openGraph();
    await screen.findByTestId("playground-tabs-linear");
    await user.click(zoomButtons().getByRole("button", { name: "Zoom in (+)" }));
    expect(percent()).toHaveTextContent("125%");

    await user.click(screen.getByRole("button", { name: "Statechart" }));
    expect(await screen.findByTestId("playground-chart", {}, { timeout: 10000 })).toBeInTheDocument();
    expect(fit()).toHaveAttribute("aria-pressed", "true");
    // Never fitted above its own size (jsdom measures nothing: its own size).
    expect(percent()).toHaveTextContent("100%");

    await user.click(screen.getByRole("button", { name: "Linear" }));
    expect(percent()).toHaveTextContent("125%");
    expect(fit()).toHaveAttribute("aria-pressed", "false");
  });

  it("still sends an event from its label once zoomed, but not at the end of a drag", async () => {
    const user = userEvent.setup();
    await openGraph();
    await screen.findByTestId("playground-tabs-linear");
    await user.click(zoomButtons().getByRole("button", { name: "Zoom in (+)" }));

    // A drag that starts on the label pans: no event sent.
    const label = screen.getByRole("button", { name: "Send next" });
    await user.pointer([{ keys: "[MouseLeft>]", target: label, coords: { clientX: 10, clientY: 10 } }, { coords: { clientX: 60, clientY: 40 } }, { keys: "[/MouseLeft]" }]);
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("Initial state");

    // A press that barely moves is a click.
    await user.pointer([{ keys: "[MouseLeft>]", target: label, coords: { clientX: 10, clientY: 10 } }, { coords: { clientX: 12, clientY: 11 } }, { keys: "[/MouseLeft]" }]);
    expect(screen.getByTestId("playground-tabs-state")).toHaveTextContent("Another state");
    expect(screen.getByTestId("playground-tabs-linear-step-Another state")).toHaveAttribute("data-status", "current");
  });
});
