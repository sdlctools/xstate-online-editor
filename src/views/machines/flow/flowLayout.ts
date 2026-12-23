/**
 * **Where the Flow view's cards and arrows go**: the main path in one line, or wrapped into rows that fit a width. Only
 * the horizontal is worked out here, in px; the vertical is a list of **tracks** (rows of a CSS grid: the cards of a
 * row, a lane, the room for an arrowhead), whose heights are their contents', which the browser lays out
 * (`FlowDiagram.tsx`). So nothing is guessed about how wide or tall a text is, and all of it is tested as numbers.
 *
 * Between two rows of cards (and over the first, under the last) is a **channel** of lanes, a run of an arrow each:
 * - an arrow between two cards of one row runs as in one line: back under the row, ahead over it;
 * - the **turn**, the main path going on from a row's last card to the next row's first, leaves the card's side, runs
 *   back through the channel and comes in at the next one's side;
 * - an arrow between neighbouring rows runs in the channel between them;
 * - one between rows further apart runs from its card to the diagram's edge, along it (back on the left, ahead on the
 *   right) and in to the other card, its words where it leaves and its origin's name where it arrives.
 *
 * What it promises (`flowLayout.test.ts`), whatever the machine and the width: no line meets a card but at its own
 * ends; no two lines run over each other (they only cross); no line passes through words, and words have room.
 */
import type { FlowArc } from "./flowModel";

export const CARD_W = 196;
/** Between two cards: this, or as little as `GAP_MIN` when that puts one more card in a row. */
export const GAP_W = 112;
export const GAP_MIN = 88;
/** Between an arrow's words and the verticals beside them. */
export const LABEL_PAD = 8;
/** How far from the cards the main path turns, and the room beside the rows for it. */
const TURN = 15;
const MARGIN = 18;
/** The turn's line stops under its arrowhead, short of the card. */
const HEAD_LENGTH = 8;
/** The room around the wrapped drawing, on each side; and what a pane's own scrollbar may take. */
export const FRAME = 12;
const SCROLLBAR = 16;
/**
 * The width the wrapped drawing has in a pane `pane` wide at the scale `k`. The scrollbar's room is always left, so one
 * that appears as the rows grow doesn't change how many cards fit.
 */
export const wrapRoom = (pane: number, k: number): number => Math.floor((pane - SCROLLBAR) / k) - 2 * FRAME;
/** Between two arrows along the diagram's edge. */
const EDGE_STEP = 12;
/** Ports gathered at a card's two ends: how far in, and apart. */
const PORT_IN = 16;
const PORT_STEP = 12;

export type Track = { kind: "cards"; row: number } | { kind: "lane" } | { kind: "head" };

/**
 * A stretch of an arrow: a `corner` at the middle of a track, from its vertical at `x` (going `up` or `down` from there
 * to the track's edge) along to `to`; or a `vertical` through whole tracks, `from` one `through` another.
 */
export type Piece = { kind: "corner"; track: number; x: number; to: number; turns: "up" | "down" } | { kind: "vertical"; from: number; through: number; x: number };
/** Room for words: a stretch of a lane. */
export type Stretch = { track: number; x: number; width: number };

export type PlacedArc = {
  arc: FlowArc;
  /** The legs drawn here: an arrow from several rows is drawn once for each. */
  legs: { step: number; ids: string[]; pieces: Piece[] }[];
  head: { track: number; x: number; pointing: "up" | "down" };
  label: Stretch;
  /** Its ends are in different rows. */
  crosses: boolean;
  /** Where it comes in, when that is not in the channel its words are in. */
  arrival: Stretch | null;
};
/** The main path from a row's last step to the next one's first. */
export type PlacedTurn = { step: number; pieces: Piece[]; head: { track: number; x: number }; label: Stretch };

export type FlowPlacement = {
  perRow: number;
  gap: number;
  width: number;
  tracks: Track[];
  cards: { track: number; x: number }[];
  arcs: PlacedArc[];
  turns: PlacedTurn[];
};

type Going = "left" | "right";
/** Where a run meets a card: the one over the channel, or under it. */
type Port = { step: number; col: number; over: boolean; going: Going; x: number };
type Edge = { going: Going; x: number };
/** The channel's lanes, from the top: arrows of the row over it, those leaving it for the edge, those between the two rows, the turn, and the same for the row under it from the bottom. */
const GROUPS = ["overRow", "overEdge", "between", "turn", "underEdge", "underRow"] as const;
type Run = {
  channel: number;
  group: (typeof GROUPS)[number];
  target: Port | Edge;
  legs: (Port | Edge)[];
  /** The columns it spans; a column past either end for the diagram's edges. */
  min: number;
  max: number;
  /** Its place among the channel's lanes, from the top. */
  lane: number;
};
const isPort = (end: Port | Edge): end is Port => "step" in end;

/** The verticals' x over each track (a corner's is over half of its own). */
const verticalsAt = (pieces: readonly Piece[], track: number): number[] =>
  pieces.filter((p) => (p.kind === "corner" ? p.track === track : p.from <= track && track <= p.through)).map((p) => p.x);

function place(steps: number, arcs: readonly FlowArc[], perRow: number, width: number | null): FlowPlacement {
  const rows = Math.max(1, Math.ceil(steps / perRow));
  const inRow = Math.min(perRow, steps);
  const row = (step: number) => Math.floor(step / perRow);
  const col = (step: number) => step % perRow;

  // The arrows, each drawn once for every row it leaves from.
  const units = arcs.flatMap((arc) => {
    const from = [...new Set(arc.legs.map((l) => row(l.step)))];
    return from.map((r) => ({ arc, from: r, to: row(arc.target), legs: arc.legs.filter((l) => row(l.step) === r) }));
  });
  const isLong = (u: (typeof units)[number]) => Math.abs(u.from - u.to) > 1;

  // The edges' lanes: the arrows between rows further apart, the shortest nearest the cards.
  const edgeLane = new Map<(typeof units)[number], number>();
  const edgeCount = { left: 0, right: 0 };
  for (const u of units.filter(isLong).sort((a, b) => Math.abs(a.from - a.to) - Math.abs(b.from - b.to))) {
    const side = u.arc.direction === "back" ? "left" : "right";
    const meets = (o: (typeof units)[number]) =>
      o.arc.direction === u.arc.direction && Math.min(o.from, o.to) <= Math.max(u.from, u.to) && Math.min(u.from, u.to) <= Math.max(o.from, o.to);
    const lane = [...edgeLane].reduce((n, [o, at]) => (meets(o) ? Math.max(n, at + 1) : n), 0);
    edgeLane.set(u, lane);
    edgeCount[side] = Math.max(edgeCount[side], lane + 1);
  }
  const margin = (side: Going) => (rows === 1 ? 0 : MARGIN + EDGE_STEP * edgeCount[side]);
  const [left, right] = [margin("left"), margin("right")];
  const gap = inRow < 2 || width === null ? GAP_W : Math.max(GAP_MIN, Math.min(GAP_W, Math.floor((width - left - right - inRow * CARD_W) / (inRow - 1))));
  const colX = (c: number) => left + c * (CARD_W + gap);
  const cardsRight = colX(inRow - 1) + CARD_W;
  const edgeX = (side: Going, lane: number) => (side === "left" ? left - TURN - EDGE_STEP * (lane + 1) : cardsRight + TURN + EDGE_STEP * (lane + 1));

  // The runs: each in a channel, from its legs to its target.
  const runs: Run[] = [];
  const addRun = (channel: number, group: Run["group"], target: Port | Edge, legs: (Port | Edge)[]) => {
    const colOf = (end: Port | Edge) => (isPort(end) ? end.col : end.going === "left" ? -1 : inRow);
    const at = [target, ...legs].map(colOf);
    const run: Run = { channel, group, target, legs, min: Math.min(...at), max: Math.max(...at), lane: 0 };
    // Which way the run leaves each port. Within one column, in at the card's start and out at its end.
    const far = legs.map(colOf).reduce((a, b) => (Math.abs(b - colOf(target)) > Math.abs(a - colOf(target)) ? b : a));
    if (isPort(target)) target.going = far < target.col ? "left" : "right";
    for (const leg of legs) if (isPort(leg)) leg.going = colOf(target) > leg.col ? "right" : "left";
    runs.push(run);
    return run;
  };
  const port = (step: number, over: boolean): Port => ({ step, col: col(step), over, going: "right", x: 0 });
  const drawn = units.map((u) => {
    const back = u.arc.direction === "back";
    const { target } = u.arc;
    const legs = (over: boolean) => u.legs.map((l) => port(l.step, over));
    if (u.from === u.to) return { u, out: addRun(back ? u.from + 1 : u.from, back ? "overRow" : "underRow", port(target, back), legs(back)), in: null };
    // Between rows an arrow leaves its card on the side it goes to, and comes in as in one row: from under, or over.
    const leaves = back ? u.from : u.from + 1;
    const arrives = back ? u.to + 1 : u.to;
    if (!isLong(u)) return { u, out: addRun(leaves, "between", port(target, back), legs(!back)), in: null };
    const side: Going = back ? "left" : "right";
    const edge = { going: side, x: edgeX(side, edgeLane.get(u)!) };
    return {
      u,
      out: addRun(leaves, back ? "underEdge" : "overEdge", edge, legs(!back)),
      in: addRun(arrives, back ? "overEdge" : "underEdge", port(target, back), [edge]),
    };
  });
  const turns = Array.from({ length: rows - 1 }, (_, r) => ({
    row: r,
    run: addRun(r + 1, "turn", { going: "left", x: left - TURN }, [{ going: "right", x: cardsRight + TURN }]),
  }));

  // A run that crosses no gap between cards has its words over or under a card: there the ports are gathered at the
  // card's two ends, which leaves its middle free. Elsewhere they are spread, and the words fit in a gap.
  const gathered = new Set<string>();
  for (const run of runs) {
    const [first, ...rest] = [run.target, ...run.legs].filter(isPort).map((p) => p.col);
    if (first === undefined || rest.some((c) => c !== first)) continue;
    if (run.min < 0 ? first === 0 : run.max >= inRow ? first === inRow - 1 : true) gathered.add(`${run.channel}:${first}`);
  }

  // Lanes: within a group the shortest first, each past every one it overlaps. Two that only meet at a card share a
  // lane where its ports are spread, those going left being left of those going right.
  const laneCount = Array.from({ length: rows + 1 }, () => 0);
  for (let channel = 0; channel <= rows; channel++) {
    let above = 0;
    for (const group of GROUPS) {
      const own = runs.filter((r) => r.channel === channel && r.group === group).sort((a, b) => a.max - a.min - (b.max - b.min) || a.min - b.min);
      const inOneRow = group === "overRow" || group === "underRow";
      own.forEach((run, i) => {
        run.lane = own.slice(0, i).reduce((n, o) => {
          const touch = o.max === run.min ? run.min : run.max === o.min ? run.max : null;
          const apart = o.max < run.min || run.max < o.min || (touch !== null && inOneRow && !gathered.has(`${channel}:${touch}`));
          return apart ? n : Math.max(n, o.lane + 1);
        }, 0);
      });
      const count = own.reduce((n, r) => Math.max(n, r.lane + 1), 0);
      // Nearest the row it belongs to: from the bottom for the row under the channel.
      const fromBottom = group === "underEdge" || group === "underRow";
      for (const run of own) run.lane = above + (fromBottom ? count - 1 - run.lane : run.lane);
      above += count;
    }
    laneCount[channel] = above;
  }

  // The tracks, top to bottom.
  const tracks: Track[] = [];
  const firstLane: number[] = [];
  const cardsTrack: number[] = [];
  for (let channel = 0; channel <= rows; channel++) {
    if (laneCount[channel] > 0) {
      if (channel > 0) tracks.push({ kind: "head" });
      firstLane.push(tracks.length);
      for (let i = 0; i < laneCount[channel]; i++) tracks.push({ kind: "lane" });
      if (channel < rows) tracks.push({ kind: "head" });
    } else firstLane.push(tracks.length);
    if (channel < rows) {
      cardsTrack.push(tracks.length);
      tracks.push({ kind: "cards", row: channel });
    }
  }
  const trackOf = (run: Run) => firstLane[run.channel] + run.lane;

  // Ports: every one in a channel at a column has an x of its own, over it and under it alike, so no two verticals are
  // ever one line. In order of how far their lanes are, so those going the same way don't cross.
  const ports = new Map<string, { port: Port; far: number }[]>();
  for (const run of runs) {
    for (const end of [run.target, ...run.legs]) {
      if (!isPort(end)) continue;
      const key = `${run.channel}:${end.col}`;
      if (!ports.has(key)) ports.set(key, []);
      ports.get(key)!.push({ port: end, far: end.over ? run.lane : laneCount[run.channel] - 1 - run.lane });
    }
  }
  for (const [key, list] of ports) {
    const lefts = list.filter((p) => p.port.going === "left").sort((a, b) => a.far - b.far);
    const rights = list.filter((p) => p.port.going === "right").sort((a, b) => b.far - a.far);
    const at = colX(list[0].port.col);
    if (gathered.has(key)) {
      rights.forEach((p, i) => (p.port.x = at + PORT_IN + PORT_STEP * i));
      lefts.forEach((p, i) => (p.port.x = at + CARD_W - PORT_IN - PORT_STEP * (lefts.length - 1 - i)));
    } else [...lefts, ...rights].forEach((p, i) => (p.port.x = Math.round(at + ((i + 1) * CARD_W) / (list.length + 1))));
  }

  /** From a run's lane to the card at a port: the corner, and the vertical through the lanes between. */
  const toCard = (run: Run, p: Port, to: number): Piece[] => {
    const track = trackOf(run);
    const edge = cardsTrack[p.over ? run.channel - 1 : run.channel];
    return [
      { kind: "corner", track, x: p.x, to, turns: p.over ? "up" : "down" },
      { kind: "vertical", ...(p.over ? { from: edge + 1, through: track - 1 } : { from: track + 1, through: edge - 1 }), x: p.x },
    ];
  };
  const middle = (a: number, b: number) => (a + b) / 2;
  const between = (a: number, b: number, x: number): Piece[] => (Math.abs(a - b) < 2 ? [] : [{ kind: "vertical", from: Math.min(a, b) + 1, through: Math.max(a, b) - 1, x }]);

  const arcPieces = drawn.map(({ u, out, in: arrive }) =>
    u.legs.map((_, i) => {
      const leg = out.legs[i] as Port;
      const mid = middle(leg.x, out.target.x);
      if (arrive === null) return [...toCard(out, leg, mid), ...toCard(out, out.target as Port, mid)];
      const [a, b] = [trackOf(out), trackOf(arrive)];
      const { x } = out.target;
      const target = arrive.target as Port;
      const inMid = middle(x, target.x);
      return [
        ...toCard(out, leg, mid),
        { kind: "corner" as const, track: a, x, to: mid, turns: b < a ? ("up" as const) : ("down" as const) },
        ...between(a, b, x),
        { kind: "corner" as const, track: b, x, to: inMid, turns: b < a ? ("down" as const) : ("up" as const) },
        ...toCard(arrive, target, inMid),
      ];
    }),
  );
  const turnPieces = turns.map(({ row: r, run }): Piece[] => {
    const track = trackOf(run);
    const [outX, inX] = [run.legs[0].x, run.target.x];
    const mid = middle(outX, inX);
    return [
      { kind: "corner", track: cardsTrack[r], x: outX, to: cardsRight, turns: "down" },
      ...between(cardsTrack[r], track, outX),
      { kind: "corner", track, x: outX, to: mid, turns: "up" },
      { kind: "corner", track, x: inX, to: mid, turns: "down" },
      ...between(track, cardsTrack[r + 1], inX),
      { kind: "corner", track: cardsTrack[r + 1], x: inX, to: left - HEAD_LENGTH, turns: "up" },
    ];
  });

  // The words of a run: the widest stretch of it that no vertical passes through, the nearest to its middle.
  const every = [...arcPieces.flat(2), ...turnPieces.flat()];
  const wordsOn = (run: Run): Stretch => {
    const track = trackOf(run);
    const ends = [run.target.x, ...run.legs.map((l) => l.x)];
    const [from, to] = [Math.min(...ends), Math.max(...ends)];
    const stops = [from, ...verticalsAt(every, track).filter((x) => x > from && x < to).sort((a, b) => a - b), to];
    const off = (s: { x: number; width: number }) => Math.abs(s.x + s.width / 2 - middle(from, to));
    const best = stops
      .slice(1)
      .map((stop, i) => ({ x: stops[i] + LABEL_PAD, width: stop - stops[i] - 2 * LABEL_PAD }))
      .reduce((a, s) => (s.width > a.width || (s.width === a.width && off(s) < off(a)) ? s : a));
    return { track, ...best };
  };

  return {
    perRow: inRow,
    gap,
    width: steps === 0 ? 0 : cardsRight + right,
    tracks,
    cards: Array.from({ length: steps }, (_, i) => ({ track: cardsTrack[row(i)], x: colX(col(i)) })),
    arcs: drawn.map(({ u, out, in: arrive }, i) => {
      const target = (arrive ?? out).target as Port;
      return {
        arc: u.arc,
        legs: u.legs.map((leg, j) => ({ ...leg, pieces: arcPieces[i][j] })),
        head: { track: cardsTrack[u.to] + (target.over ? 1 : -1), x: target.x, pointing: target.over ? "up" : "down" },
        label: wordsOn(out),
        crosses: u.from !== u.to,
        arrival: arrive === null ? null : wordsOn(arrive),
      };
    }),
    turns: turns.map(({ row: r, run }, i) => ({
      step: (r + 1) * perRow - 1,
      pieces: turnPieces[i],
      head: { track: cardsTrack[r + 1], x: left },
      label: wordsOn(run),
    })),
  };
}

/**
 * The main path's `steps` and its arrows placed: in one line, or — given a `width` — in rows of as many cards as fit
 * in it, one at least.
 */
export function placeFlow(steps: number, arcs: readonly FlowArc[], width: number | null = null): FlowPlacement {
  if (width === null || steps < 2) return place(steps, arcs, Math.max(1, steps), null);
  for (let perRow = steps; perRow > 1; perRow--) {
    const placed = place(steps, arcs, perRow, width);
    if (placed.width <= width) return placed;
  }
  return place(steps, arcs, 1, width);
}
