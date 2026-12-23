import { describe, expect, it } from "vitest";

import { exampleFiles } from "../../../test/exampleFiles";
import { researchJob } from "../../../test/researchJob";
import { linearModel, mainPathMeta } from "../linear/linearModel";
import { chartOf } from "../playground/chartModel";
import { compileProject } from "../playground/compile";
import { CARD_W, GAP_MIN, GAP_W, LABEL_PAD, placeFlow, type FlowPlacement, type Piece } from "./flowLayout";
import { flowModel, type FlowArc } from "./flowModel";

const arc = (target: number, ...from: number[]): FlowArc => ({ direction: target < from[0] ? "back" : "ahead", target, legs: from.map((step) => ({ step, ids: [] })), ways: [] });
const arcsOf = (id: string | null) => {
  const compiled = id === null ? null : compileProject(exampleFiles(id));
  const machine = compiled === null ? researchJob : compiled.ok ? compiled.value.machine : null;
  const chart = chartOf(machine!);
  const model = flowModel(machine!, chart, linearModel(chart, { mainPath: mainPathMeta(machine!) }));
  return { steps: model.steps.length, arcs: model.arcs };
};
/** A width that takes `n` cards in a row, with room at the edges. */
const widthOf = (n: number, edges = 160) => n * CARD_W + (n - 1) * GAP_MIN + edges;
const rowsOf = (p: FlowPlacement) => p.tracks.filter((t) => t.kind === "cards").length;

type Line = { owner: string; x: number; to: number; y0: number; y1: number };
/** The lines as drawn, a track one unit high: a horizontal at its middle, a vertical over the part it covers. */
const linesOf = (owner: string, pieces: readonly Piece[]): Line[] =>
  pieces.flatMap((p) => {
    if (p.kind === "vertical") return p.through < p.from ? [] : [{ owner, x: p.x, to: p.x, y0: p.from, y1: p.through + 1 }];
    const mid = p.track + 0.5;
    return [
      { owner, x: Math.min(p.x, p.to), to: Math.max(p.x, p.to), y0: mid, y1: mid },
      { owner, x: p.x, to: p.x, y0: p.turns === "up" ? p.track : mid, y1: p.turns === "up" ? mid : p.track + 1 },
    ];
  });

/** What the layout promises, checked on the drawing's own numbers. */
function check(p: FlowPlacement, room = GAP_MIN - 2 * LABEL_PAD) {
  const lines = [
    // An arrow's legs meet in one line on purpose: one owner.
    ...p.arcs.flatMap((a, i) => a.legs.flatMap((l) => linesOf(`arc ${i}`, l.pieces))),
    ...p.turns.flatMap((t) => linesOf(`turn ${t.step}`, t.pieces)),
  ];
  for (const line of lines) {
    // Inside the drawing, and in a row of cards only beside them.
    expect(line.x).toBeGreaterThanOrEqual(0);
    expect(line.to).toBeLessThanOrEqual(p.width);
    for (const card of p.cards) if (line.y0 < card.track + 1 && line.y1 > card.track) expect(line.to <= card.x || line.x >= card.x + CARD_W, `${line.owner} meets a card`).toBe(true);
  }
  // No two run over each other: neither along one track, nor one x.
  for (const a of lines) {
    for (const b of lines) {
      if (a.owner >= b.owner) continue;
      if (a.y0 === a.y1 && b.y0 === b.y1 && a.y0 === b.y0) expect(a.to < b.x || b.to < a.x, `${a.owner} and ${b.owner} along a lane`).toBe(true);
      if (a.x === a.to && b.x === b.to && a.x === b.x) expect(a.y1 <= b.y0 || b.y1 <= a.y0, `${a.owner} and ${b.owner} at one x`).toBe(true);
    }
  }
  const words = [...p.arcs.flatMap((a) => (a.arrival === null ? [a.label] : [a.label, a.arrival])), ...p.turns.map((t) => t.label)];
  words.forEach((w, i) => {
    expect(p.tracks[w.track].kind).toBe("lane");
    expect(w.width).toBeGreaterThanOrEqual(room);
    for (const l of lines) if (l.x === l.to && l.y0 < w.track + 1 && l.y1 > w.track) expect(l.x <= w.x - LABEL_PAD || l.x >= w.x + w.width + LABEL_PAD, `${l.owner} through words`).toBe(true);
    for (const o of words.slice(i + 1)) if (o.track === w.track) expect(o.x >= w.x + w.width || w.x >= o.x + o.width).toBe(true);
  });
  // Each head is at its card's edge, off its corners.
  for (const a of p.arcs) {
    const card = p.cards[a.arc.target];
    expect(a.head.track).toBe(card.track + (a.head.pointing === "up" ? 1 : -1));
    expect(a.head.x).toBeGreaterThan(card.x + 8);
    expect(a.head.x).toBeLessThan(card.x + CARD_W - 8);
  }
}

describe("the Flow view in one line", () => {
  it("puts loops side by side in one lane, two meeting at a card too", () => {
    const p = placeFlow(6, [arc(0, 1), arc(1, 2), arc(3, 5)]);
    expect(p.tracks.map((t) => t.kind)).toEqual(["cards", "head", "lane"]);
    expect(p.width).toBe(6 * CARD_W + 5 * GAP_W);
    check(p);
  });

  it("draws a loop inside a longer one inside it, in a nearer lane", () => {
    const p = placeFlow(4, [arc(0, 3), arc(1, 2), arc(0, 1)]);
    const [long, , short] = p.arcs;
    expect(p.arcs.map((a) => a.label.track)).toEqual([3, 2, 2]);
    // At the card both come back to, the longer's end is the outer one.
    expect(long.head.x).toBeLessThan(short.head.x);
    check(p);
  });

  it("draws the ways ahead over the cards, several steps' to the same one joined", () => {
    const p = placeFlow(5, [arc(4, 1, 2, 3), arc(3, 1)]);
    expect(p.tracks.map((t) => t.kind)).toEqual(["lane", "lane", "head", "cards"]);
    expect(p.arcs[0].legs).toHaveLength(3);
    check(p);
  });

  it("keeps every pair of ways back and ahead between six steps apart, all at once", () => {
    check(placeFlow(6, ALL(6)));
  });

  it("takes no steps, and one", () => {
    expect(placeFlow(0, [])).toMatchObject({ width: 0, cards: [], arcs: [], turns: [] });
    expect(placeFlow(1, [], 100)).toMatchObject({ width: CARD_W, perRow: 1, turns: [] });
  });
});

/** Every way back, and every way ahead past the next step, between `n` steps. */
const ALL = (n: number) => {
  const out: FlowArc[] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (j < i || j > i + 1) out.push(arc(j, i));
  return out;
};

describe("the Flow view wrapped into rows", () => {
  it("puts as many cards in a row as fit, a tighter gap taking one more, and one at least", () => {
    const at = (width: number) => {
      const p = placeFlow(7, [], width);
      return [p.perRow, rowsOf(p), p.gap];
    };
    expect(at(5000)).toEqual([7, 1, GAP_W]);
    expect(at(7 * CARD_W + 6 * GAP_MIN)).toEqual([7, 1, GAP_MIN]);
    expect(at(1000)).toEqual([3, 3, GAP_W]);
    expect(at(516)).toEqual([2, 4, GAP_MIN]);
    expect(at(515)).toEqual([1, 7, GAP_W]);
    expect(at(50)).toEqual([1, 7, GAP_W]);
    for (let width = 300; width < 2300; width += 7) expect(placeFlow(7, [], width).width).toBeLessThanOrEqual(width);
  });

  it("is the one line, to the pixel, when all of it fits", () => {
    const { steps, arcs } = arcsOf(null);
    expect(placeFlow(steps, arcs, 5000)).toEqual(placeFlow(steps, arcs));
  });

  it("goes on from a row's end to the next one's start", () => {
    const p = placeFlow(7, [], 1000);
    expect(p.turns.map((t) => t.step)).toEqual([2, 5]);
    // Out at the side of a row's last card, in at the side of the next one's first, where every forward arrow is.
    expect(p.turns[0].pieces[0]).toMatchObject({ track: p.cards[2].track, to: p.cards[2].x + CARD_W, turns: "down" });
    expect(p.turns[0].head).toEqual({ track: p.cards[3].track, x: p.cards[3].x });
    check(p);
  });

  it("keeps a loop inside a row as it is in one line, and routes one between two rows between them", () => {
    // planning planReady searching / checking writing reportReady / done
    const { steps, arcs } = arcsOf(null);
    const p = placeFlow(steps, arcs, 1000);
    expect(p.arcs.map((a) => a.crosses)).toEqual([false, true, false]);
    const gaps = p.arcs[1];
    // From over checking to under searching, its words between the two rows.
    expect(gaps.head).toMatchObject({ track: p.cards[2].track + 1, pointing: "up" });
    expect(gaps.label.track).toBeGreaterThan(p.cards[2].track);
    expect(gaps.label.track).toBeLessThan(p.cards[3].track);
    expect(gaps.arrival).toBeNull();
    check(p);
  });

  it("takes one between rows further apart along the edge, named where it comes in too", () => {
    const p = placeFlow(6, [arc(0, 5), arc(5, 1)], widthOf(2));
    expect(p.perRow).toBe(2);
    const [back, ahead] = p.arcs;
    const edge = (a: typeof back) => a.legs[0].pieces.filter((x) => x.kind === "vertical" && x.from <= p.cards[2].track && x.through >= p.cards[2].track).map((x) => x.x);
    // Back on the left of the cards, ahead on their right, past the rows between.
    expect(edge(back)).toEqual([expect.any(Number)]);
    expect(edge(back)[0]).toBeLessThan(p.cards[2].x);
    expect(edge(ahead)[0]).toBeGreaterThan(p.cards[3].x + CARD_W);
    expect(back.arrival!.track).toBeLessThan(p.cards[2].track);
    check(p);
  });

  it("draws an arrow from several rows once for each", () => {
    const p = placeFlow(8, [arc(7, 1, 3, 4)], widthOf(3));
    expect(p.arcs.map((a) => a.legs.map((l) => l.step))).toEqual([[1], [3, 4]]);
    check(p);
  });

  it.each([["the research job", null], ["the starter", "basics/starter"], ["the orchestrator", "orchestration/orchestrator"], ["Runtime v1", "runtime-v1/draft"], ["Runtime v2", "runtime-v2/draft"]])(
    "keeps its promises for %s, at every width",
    (_, id) => {
      const { steps, arcs } = arcsOf(id);
      const seen = new Set<number>();
      for (let width = 200; width < 3200; width += 40) {
        const p = placeFlow(steps, arcs, width);
        seen.add(p.perRow);
        check(p);
      }
      expect(seen.has(1) && seen.has(steps)).toBe(true);
    },
  );

  it("keeps its promises for any one arrow, and any two, of six steps in rows of any length", () => {
    const all = ALL(6);
    for (let n = 1; n <= 6; n++) for (const a of all) for (const b of all) check(placeFlow(6, a === b ? [a] : [a, b], widthOf(n)));
  });

  it("never runs a line over a card, a line or words, even with every arrow there can be", () => {
    for (let n = 1; n <= 5; n++) check(placeFlow(5, ALL(5), widthOf(n, 400)), 1);
  });
});
