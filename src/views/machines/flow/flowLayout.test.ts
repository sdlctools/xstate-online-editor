import { describe, expect, it } from "vitest";

import { CARD_W, GAP_W, LABEL_PAD, cardX, lineWidth, placeArcs, type FlowLanes } from "./flowLayout";
import type { FlowArc } from "./flowModel";

const arc = (target: number, ...from: number[]): FlowArc => ({ direction: target < from[0] ? "back" : "ahead", target, legs: from.map((step) => ({ step, ids: [] })), ways: [] });
const spanOf = (a: FlowLanes["arcs"][number]) => {
  const ends = [a.targetX, ...a.legX];
  return { from: Math.min(...ends), to: Math.max(...ends) };
};

/** What the layout promises, checked on the drawing's own numbers. */
function check({ arcs }: FlowLanes) {
  for (const a of arcs) {
    const span = spanOf(a);
    // Every end is on its card, off its corners.
    [[a.targetX, a.arc.target], ...a.legX.map((x, i) => [x, a.arc.legs[i].step])].forEach(([x, step]) => {
      expect(x).toBeGreaterThan(cardX(step) + 8);
      expect(x).toBeLessThan(cardX(step) + CARD_W - 8);
    });
    // The words are over its own line, with room to read them.
    expect(a.label.width).toBeGreaterThanOrEqual(GAP_W - 2 * LABEL_PAD);
    expect(a.label.x).toBeGreaterThan(span.from);
    expect(a.label.x + a.label.width).toBeLessThan(span.to);
    for (const b of arcs) {
      if (a === b) continue;
      const other = spanOf(b);
      // Two in one lane are side by side.
      if (a.lane === b.lane) expect(span.to < other.from || other.to < span.from).toBe(true);
      // No vertical of a further arrow goes through the words, and no two verticals are one.
      if (b.lane >= a.lane) for (const x of [b.targetX, ...b.legX]) expect(x > a.label.x - 1 && x < a.label.x + a.label.width + 1).toBe(false);
      for (const x of [b.targetX, ...b.legX]) expect([a.targetX, ...a.legX]).not.toContain(x);
    }
  }
}

describe("the Flow view's lanes", () => {
  it("puts loops side by side in one lane, two meeting at a card too", () => {
    const lanes = placeArcs([arc(0, 1), arc(1, 2), arc(3, 5)]);
    expect(lanes.count).toBe(1);
    check(lanes);
  });

  it("draws a loop inside a longer one inside it, in a nearer lane, with no crossing", () => {
    const lanes = placeArcs([arc(0, 3), arc(1, 2), arc(0, 1)]);
    expect(lanes.arcs.map((a) => [a.arc.target, a.arc.legs[0].step, a.lane])).toEqual([
      [0, 1, 0],
      [1, 2, 0],
      [0, 3, 1],
    ]);
    // At the card both come back to, the longer's end is the outer one.
    expect(lanes.arcs[2].targetX).toBeLessThan(lanes.arcs[0].targetX);
    check(lanes);
  });

  it("keeps the words of loops that cross clear of each other's lines", () => {
    const lanes = placeArcs([arc(0, 2), arc(1, 3), arc(2, 4)]);
    expect(lanes.count).toBe(3);
    check(lanes);
  });

  it("joins several steps' way to the same one, the words between two of its own verticals", () => {
    const lanes = placeArcs([arc(4, 1, 2, 3), arc(3, 1)]);
    expect(lanes.arcs.find((a) => a.arc.legs.length === 3)!.legX).toHaveLength(3);
    check(lanes);
  });

  it("holds for every pair of ways back, and ahead, between six steps, all at once", () => {
    const back: FlowArc[] = [];
    const ahead: FlowArc[] = [];
    for (let i = 0; i < 6; i++) for (let j = 0; j < i; j++) back.push(arc(j, i));
    for (let i = 0; i < 6; i++) for (let j = i + 2; j < 6; j++) ahead.push(arc(j, i));
    check(placeArcs(back));
    check(placeArcs(ahead));
  });

  it("measures the line", () => {
    expect(placeArcs([])).toEqual({ count: 0, arcs: [] });
    expect([0, 1, 2].map(lineWidth)).toEqual([0, CARD_W, 2 * CARD_W + GAP_W]);
  });
});
