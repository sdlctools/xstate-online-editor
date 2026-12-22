import { describe, expect, it } from "vitest";

import { eventButtonText, groupEvents, hasInternal, isInternal, namespaceOf } from "./eventGroups";

const summary = (events: readonly string[], showInternal: boolean) => {
  const { groups, hidden } = groupEvents(events, { showInternal });
  return { groups: groups.map((g) => [g.namespace, g.internal, g.events.map((e) => e.text)]), hidden };
};

describe("the controls' event groups", () => {
  it("reads an event's namespace, whether it is internal, and its button's text", () => {
    expect(namespaceOf("EVENTS.EXTERNAL.APPROVE")).toBe("EVENTS.EXTERNAL");
    expect(namespaceOf("EVENTS.API.RUN.START.RESULT")).toBe("EVENTS.API");
    expect(namespaceOf("EVENTS.FACTS.UPDATE")).toBe("EVENTS.FACTS");
    expect(namespaceOf("APPROVE")).toBeNull();
    expect(namespaceOf("EVENTS.")).toBeNull();
    expect(isInternal("EVENTS.RUN.FINISHED")).toBe(true);
    expect(isInternal("EVENTS.PERMISSION.ASK")).toBe(true);
    expect(isInternal("EVENTS.AGENT.ASKING")).toBe(true);
    expect(isInternal("EVENTS.SIM.RUN.FINISH")).toBe(false);
    expect(isInternal("run finishes")).toBe(false);
    expect(eventButtonText("EVENTS.EXTERNAL.PERMISSION.ALLOW_ONCE")).toBe("EXTERNAL.PERMISSION.ALLOW_ONCE");
    expect(eventButtonText("toggle qa")).toBe("toggle qa");
  });

  it("groups by namespace: the outside's, the world's and the sync's first, then others, then the un-namespaced; internal ones hidden and counted", () => {
    const events = [
      "EVENTS.FACTS.UPDATE",
      "EVENTS.API.READY",
      "EVENTS.AGENT.ASKING",
      "EVENTS.CUSTOM.PING",
      "retry",
      "EVENTS.EXTERNAL.SETTINGS.TOGGLE_QA",
      "EVENTS.SIM.CHECKS.GREEN",
      "EVENTS.EXTERNAL.APPROVE",
    ];
    expect(summary(events, false)).toEqual({
      groups: [
        ["EVENTS.EXTERNAL", false, ["EXTERNAL.SETTINGS.TOGGLE_QA", "EXTERNAL.APPROVE"]],
        ["EVENTS.SIM", false, ["SIM.CHECKS.GREEN"]],
        ["EVENTS.FACTS", false, ["FACTS.UPDATE"]],
        ["EVENTS.CUSTOM", false, ["CUSTOM.PING"]],
        [null, false, ["retry"]],
      ],
      hidden: 2,
    });
    // Shown, the internal ones come last, by first appearance.
    expect(summary(events, true).groups.slice(-2)).toEqual([
      ["EVENTS.API", true, ["API.READY"]],
      ["EVENTS.AGENT", true, ["AGENT.ASKING"]],
    ]);
    expect(summary(events, true).hidden).toBe(0);
  });

  it("gives the outside events' old name, EVENTS.USER, no place of its own: any other namespace, after the leading ones", () => {
    expect(isInternal("EVENTS.USER.APPROVE")).toBe(false);
    expect(summary(["EVENTS.CUSTOM.PING", "EVENTS.USER.APPROVE", "EVENTS.FACTS.UPDATE", "EVENTS.EXTERNAL.APPROVE"], false).groups).toEqual([
      ["EVENTS.EXTERNAL", false, ["EXTERNAL.APPROVE"]],
      ["EVENTS.FACTS", false, ["FACTS.UPDATE"]],
      ["EVENTS.CUSTOM", false, ["CUSTOM.PING"]],
      ["EVENTS.USER", false, ["USER.APPROVE"]],
    ]);
  });

  it("leaves a machine outside the convention as one group, and says whether a switch is worth showing", () => {
    expect(summary(["APPROVE", "toggle qa"], false)).toEqual({ groups: [[null, false, ["APPROVE", "toggle qa"]]], hidden: 0 });
    expect(summary([], false)).toEqual({ groups: [], hidden: 0 });
    expect(hasInternal(["APPROVE", "EVENTS.EXTERNAL.DONE"])).toBe(false);
    expect(hasInternal(["EVENTS.API.READY"])).toBe(true);
    // Only internal events: nothing to show while they are hidden.
    expect(summary(["EVENTS.RUN.FINISHED", "EVENTS.RUN.FAILED"], false)).toEqual({ groups: [], hidden: 2 });
  });
});
