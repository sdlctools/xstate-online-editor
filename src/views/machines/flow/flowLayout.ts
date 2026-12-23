/**
 * **Where the Flow view's arrows run**: the cards sit in a line, each the same width; an arrow past other cards (going
 * back, or skipping ahead) runs in a **lane** — below the line for back, above it for ahead — and touches each card at a
 * **port** of its own. Only the horizontal is worked out here, in px: a lane's height is its words', which the browser
 * lays out (`FlowDiagram.tsx`, a grid row per lane), so nothing is guessed about how wide or tall a text is.
 *
 * What it promises (`flowLayout.test.ts`):
 * - two arrows whose spans overlap are never in the same lane, the longer one always the further from the line, so a
 *   loop inside another is drawn inside it;
 * - no two verticals share a port, and at a card the ports are in the order that avoids needless crossings;
 * - an arrow's words sit in a stretch of its own line that no vertical passes through, at least as wide as the gap
 *   between two cards.
 */
import type { FlowArc } from "./flowModel";

export const CARD_W = 196;
export const GAP_W = 112;
/** Between an arrow's words and the verticals beside them. */
export const LABEL_PAD = 8;

/** A card's left edge. */
export const cardX = (step: number) => step * (CARD_W + GAP_W);
export const lineWidth = (steps: number) => (steps === 0 ? 0 : cardX(steps - 1) + CARD_W);

export type PlacedArc = {
  arc: FlowArc;
  /** 0 the nearest to the cards. */
  lane: number;
  /** The arrowhead's x, at its target. */
  targetX: number;
  /** Each leg's x, in the arc's order. */
  legX: number[];
  /** The stretch of its line free for its words. */
  label: { x: number; width: number };
};

export type FlowLanes = { count: number; arcs: PlacedArc[] };

const spanOf = (arc: FlowArc) => {
  const at = [arc.target, ...arc.legs.map((l) => l.step)];
  return { min: Math.min(...at), max: Math.max(...at) };
};

/** One side of the line: the arcs all back, or all ahead. */
export function placeArcs(arcs: readonly FlowArc[]): FlowLanes {
  // Lanes: the shortest first, each a lane past every one it overlaps. Meeting at a card is no overlap: the ports of
  // the arrows to a card's left are left of those to its right.
  const placed: { arc: FlowArc; min: number; max: number; lane: number }[] = [];
  const bySpan = arcs.map((arc) => ({ arc, ...spanOf(arc) })).sort((a, b) => a.max - a.min - (b.max - b.min) || a.min - b.min);
  for (const it of bySpan) {
    const lane = placed.reduce((n, p) => (p.min < it.max && it.min < p.max ? Math.max(n, p.lane + 1) : n), 0);
    placed.push({ ...it, lane });
  }

  // Ports: at each card, the arrows running to its left (the nearest lane leftmost), then those to its right (the
  // nearest lane rightmost).
  const x = new Map<string, number>();
  const touching = new Map<number, { key: string; left: boolean; lane: number }[]>();
  placed.forEach(({ arc, lane }, i) => {
    const touch = (step: number, left: boolean) => {
      if (!touching.has(step)) touching.set(step, []);
      touching.get(step)!.push({ key: `${i}@${step}`, left, lane });
    };
    touch(arc.target, arc.direction === "ahead");
    for (const leg of arc.legs) touch(leg.step, arc.direction === "back");
  });
  for (const [step, ports] of touching) {
    ports.sort((a, b) => (a.left !== b.left ? (a.left ? -1 : 1) : a.left ? a.lane - b.lane : b.lane - a.lane));
    ports.forEach((port, k) => x.set(port.key, Math.round(cardX(step) + ((k + 1) * CARD_W) / (ports.length + 1))));
  }

  const lines = placed.map(({ arc, lane }, i) => ({
    arc,
    lane,
    targetX: x.get(`${i}@${arc.target}`)!,
    legX: arc.legs.map((leg) => x.get(`${i}@${leg.step}`)!),
  }));
  return {
    count: placed.reduce((n, p) => Math.max(n, p.lane + 1), 0),
    arcs: lines.map((line) => {
      const ends = [line.targetX, ...line.legX];
      const [from, to] = [Math.min(...ends), Math.max(...ends)];
      // What passes through its lane between its ends: its own other legs, and every arrow of a further lane.
      const through = [...ends, ...lines.filter((l) => l.lane > line.lane).flatMap((l) => [l.targetX, ...l.legX])]
        .filter((at) => at > from && at < to)
        .sort((a, b) => a - b);
      const stops = [from, ...through, to];
      const middle = (from + to) / 2;
      const off = (s: { x: number; width: number }) => Math.abs(s.x + s.width / 2 - middle);
      const label = stops
        .slice(1)
        .map((stop, i) => ({ x: stops[i] + LABEL_PAD, width: stop - stops[i] - 2 * LABEL_PAD }))
        .reduce((best, s) => (s.width > best.width || (s.width === best.width && off(s) < off(best)) ? s : best));
      return { ...line, label };
    }),
  };
}
