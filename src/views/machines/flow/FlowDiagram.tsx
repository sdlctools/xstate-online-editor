import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import LoginRounded from "@mui/icons-material/LoginRounded";
import ReplyRounded from "@mui/icons-material/ReplyRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";

import { visuallyHidden } from "../../../design-system/components/a11y";
import { ForceLTR, paletteVar } from "../../../design-system/theme";
import { FlowCard, Said } from "./FlowCard";
import { CARD_W, FRAME, placeFlow, type PlacedArc, type Piece, type Stretch } from "./flowLayout";
import { textOf } from "./flowMeta";
import { flowStatus, type FlowModel, type FlowState, type FlowWay } from "./flowModel";
import { say } from "./flowWords";

/** What the view reads of the simulator's snapshot; `role`, `model`, `gives` and `progress` functions get it whole. */
export type FlowSnapshot = { status?: string; error?: unknown } | null;

export type FlowDiagramProps = {
  model: FlowModel;
  /** The active states' ids (`activeIds`: the root and every ancestor included). */
  active: ReadonlySet<string>;
  /** The states the machine has been in (`visitedStates`). */
  visited: ReadonlySet<string>;
  /** The transitions it took, by the chart's ids. */
  taken: ReadonlySet<string>;
  snapshot: FlowSnapshot;
  /** Whether the actor takes `event` now; words whose state is active and whose event it takes are a button. */
  canSend: (event: string) => boolean;
  onSend: (event: string) => void;
  /** Bring the current card into the viewport when the machine moves. */
  onReveal?: (card: HTMLElement) => void;
  /** Wrap the main path into rows that fit this width (`wrapRoom`); one line without it. */
  wrapWidth?: number | null;
  testId: string;
};

const plainList = { listStyle: "none", m: 0, p: 0 } as const;
const STROKE = 2;
const STROKE_TAKEN = 3;
/** The heights of the grid's tracks (`flowLayout.ts`): the room for an arrowhead beside the cards, and a lane at least. */
const TRACK = { cards: "auto", lane: "minmax(30px, auto)", head: "16px" } as const;
const lineColour = (taken: boolean) => (taken ? "success.main" : "text.secondary");

/** The names of a card's active states, from the card down: `working › running, waiting`. */
function placeOf(state: FlowState, active: ReadonlySet<string>): string {
  const leaves = (s: FlowState): string[] => s.inside.filter((x) => active.has(x.id)).flatMap((x) => (x.inside.some((y) => active.has(y.id)) ? leaves(x) : [x.key]));
  const inner = leaves(state);
  return inner.length === 0 ? state.key : `${state.key} › ${inner.join(", ")}`;
}

/**
 * **The Flow view**: a machine to understand at a glance (`flowModel.ts`) — the states of its main path in a line, each
 * a card saying who works there and what comes out; the words of each step's way forward on the arrow to the next; the
 * ways back under the line and the ways ahead over it, each in a lane of its own (`flowLayout.ts`); the states off the
 * path below, with what leads to them in words, the cards that lead there carrying their mark; and a list, closed at
 * first, of the transitions that have no place in the drawing. What a machine may say for it: `docs/flow-view.md`.
 *
 * The line can be wrapped into rows that fit a width (`wrapWidth`): the path then goes on from a row's end to the next
 * one's start, and an arrow between rows runs between them or along the diagram's edge.
 *
 * The cards and the words are HTML in CSS grids, so they wrap and grow by themselves; the arrows are borders between
 * them. The arrows taken in this run are thicker and in the success colour. Left to right whatever the language
 * (`ForceLTR`), each text in its own direction.
 */
export default function FlowDiagram({ model, active, visited, taken, snapshot, canSend, onSend, onReveal, wrapWidth = null, testId }: FlowDiagramProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const cards = [...model.steps, ...model.sides];
  const current = cards.find((c) => active.has(c.state.id))?.state ?? null;

  const placed = useMemo(() => placeFlow(model.steps.length, model.arcs, wrapWidth), [model, wrapWidth]);
  const currentCard = useRef<HTMLDivElement>(null);
  const reveal = useRef(onReveal);
  useEffect(() => {
    reveal.current = onReveal;
  });
  const currentId = current?.id;
  useEffect(() => {
    if (currentCard.current !== null) reveal.current?.(currentCard.current);
  }, [currentId, placed.perRow]);

  if (model.steps.length === 0) {
    return (
      <Typography sx={{ color: "text.secondary", p: 2 }} data-testid={`${testId}-none`}>
        {t("machines.flow.none")}
      </Typography>
    );
  }

  const finished = snapshot?.status === "done";
  const wasTaken = (ids: readonly string[]) => ids.some((id) => taken.has(id));
  const names = (list: readonly string[]) => list.join(", ");
  const nameOfSide = new Map(model.sides.map((s) => [s.state.id, s.state.key]));

  /** A way's words — a button when the actor takes its event now — and the states inside the cards it is between. */
  const words = (way: FlowWay) => {
    const text = say(way.words, t);
    const live = way.sends.find((s) => active.has(s.source) && canSend(s.event));
    const written = way.written.join("\n");
    const inside = [
      ...(way.from.length > 0 ? [t("machines.flow.fromInside", { states: names(way.from) })] : []),
      ...(way.into.length > 0 ? [t("machines.flow.into", { states: names(way.into) })] : []),
    ].join(" ");
    return (
      <>
        {live === undefined ? (
          <Box component="span" sx={{ fontWeight: 600 }}>
            <Said title={written}>{text}</Said>
          </Box>
        ) : (
          <ButtonBase
            onClick={() => onSend(live.event)}
            aria-label={t("machines.flow.send", { words: text, event: live.event })}
            title={written}
            data-testid={`${testId}-send`}
            sx={(theme) => ({
              display: "inline",
              font: "inherit",
              fontWeight: 600,
              textAlign: "inherit",
              minHeight: 24,
              px: 0.75,
              borderRadius: 0.5,
              border: 1,
              borderColor: "primary.main",
              color: "primary.main",
              bgcolor: "background.paper",
              "&:hover": { textDecoration: "underline" },
              "&:focus-visible": { ...theme.mixins.focusRing },
            })}
          >
            <Said>{text}</Said>
          </ButtonBase>
        )}
        {inside !== "" && (
          <Box component="span" sx={{ color: "text.secondary" }}>
            {" "}
            <Said>{inside}</Said>
          </Box>
        )}
      </>
    );
  };

  const card = (state: FlowState) => ({
    state,
    status: flowStatus(state.id, active, visited),
    finished,
    active,
    visited,
    snapshot,
    ref: state.id === currentId ? currentCard : undefined,
    testId,
  });

  const now = (() => {
    if (snapshot === null || current === null) return t("machines.flow.now.idle");
    const state = placeOf(current, active);
    if (snapshot.status === "error") return t("machines.flow.now.error", { state, error: snapshot.error instanceof Error ? snapshot.error.message : String(snapshot.error) });
    if (finished) return t("machines.flow.now.finished", { state });
    const progress = textOf(current.flow?.progress, snapshot);
    return `${t("machines.flow.now.running", { state })}${progress === null ? "" : ` · ${progress}`}`;
  })();

  const stepKey = (i: number) => model.steps[i].state.key;
  const turnAt = new Map(placed.turns.map((turn) => [turn.step, turn]));
  // Under the drawing, what is said in words is as wide as it, or as the pane it is wrapped in.
  const below = wrapWidth === null ? Math.max(placed.width, 480) : Math.max(placed.width, wrapWidth);

  const arrows = (direction: "back" | "ahead") => {
    const list = placed.arcs.filter((a) => a.arc.direction === direction);
    const back = direction === "back";
    const Icon = back ? ReplyRounded : ArrowForwardRounded;
    const icon = <Icon aria-hidden sx={{ fontSize: 14, verticalAlign: "-2px", marginInlineEnd: 0.5, color: "text.secondary" }} />;
    return list.length === 0 ? null : (
      <Box component="ul" aria-label={t(`machines.flow.${direction}`)} sx={{ ...plainList, display: "contents" }}>
        {list.map((it) => {
          const { arc, legs, crosses, arrival } = it;
          const on = legs.some((leg) => wasTaken(leg.ids));
          const from = names(legs.map((l) => stepKey(l.step)));
          return (
            <Box
              component="li"
              key={`${arc.target}-${legs.map((l) => l.step).join("-")}-${arc.ways[0].ids[0]}`}
              data-testid={`${testId}-arc-${stepKey(legs[0].step)}-${stepKey(arc.target)}`}
              data-taken={on || undefined}
              data-crosses={crosses || undefined}
              sx={{ display: "contents" }}
            >
              <ArcLines placed={it} taken={legs.map((leg) => wasTaken(leg.ids))} />
              <LaneWords at={it.label} testId={`${testId}-arc-words`}>
                <Box component="span" sx={visuallyHidden}>
                  {t(back ? "machines.flow.backTo" : "machines.flow.aheadTo", { target: stepKey(arc.target), states: from })}
                  {on ? ` (${t("machines.flow.taken")})` : ""}
                </Box>
                {arc.ways.map((way, i) => (
                  <Box key={way.ids[0]} component="span" sx={{ display: "block" }}>
                    {i === 0 && (back || crosses) && icon}
                    {words(way)}
                  </Box>
                ))}
                {/* Between rows its other end is out of the eye's line: named, as it is above for a screen reader. */}
                {crosses && (
                  <Box component="span" aria-hidden sx={{ display: "block", color: "text.secondary" }}>
                    <Said>{t("machines.flow.to", { states: stepKey(arc.target) })}</Said>
                  </Box>
                )}
              </LaneWords>
              {arrival !== null && (
                <LaneWords at={arrival} hidden testId={`${testId}-arc-arrival`}>
                  {icon}
                  <Box component="span" sx={{ color: "text.secondary" }}>
                    <Said>{t("machines.flow.from", { states: from })}</Said>
                  </Box>
                </LaneWords>
              )}
            </Box>
          );
        })}
      </Box>
    );
  };

  return (
    <ForceLTR>
      <Box
        data-testid={testId}
        data-per-row={placed.perRow}
        sx={{ minWidth: "100%", boxSizing: "border-box", bgcolor: "background.default", color: "text.primary" }}
        style={wrapWidth === null ? { width: "max-content", padding: 20 } : { width: below + 2 * FRAME, padding: `20px ${FRAME}px` }}
      >
        <Typography component="p" sx={{ fontSize: 14, fontWeight: 600, m: 0 }} data-testid={`${testId}-now`}>
          <Said>{now}</Said>
        </Typography>
        <Typography variant="caption" component="p" sx={{ color: "text.secondary", m: 0, mb: 2.5 }}>
          <Said>{t(`machines.linear.source.${model.source}`)}</Said>
        </Typography>

        {/* One column, a grid row per track; everything in it is placed by its track and its x. The lists are in the
            accessibility tree only (`display: contents`), so an arrow's box never covers a card's. */}
        <Box style={{ display: "grid", gridTemplateColumns: `${placed.width}px`, gridTemplateRows: placed.tracks.map((track) => TRACK[track.kind]).join(" ") }}>
          <Box component="ol" aria-label={t("machines.flow.label", { count: model.steps.length })} sx={{ ...plainList, display: "contents" }}>
            {model.steps.map((step, i) => {
              const at = placed.cards[i];
              const turn = turnAt.get(i);
              const ways = model.next[i];
              const forward = i === model.steps.length - 1 ? null : { ways, to: stepKey(i + 1), taken: ways.some((w) => wasTaken(w.ids)), words, testId: `${testId}-next-${step.state.key}` };
              return (
                <Box component="li" key={step.state.id} aria-current={step.state.id === currentId ? "step" : undefined} sx={{ display: "contents" }}>
                  <Box style={{ gridColumn: 1, gridRow: at.track + 1, marginInlineStart: at.x, width: CARD_W }}>
                    <FlowCard {...card(step.state)} marks={step.marks} sideName={(id) => nameOfSide.get(id) ?? id} />
                  </Box>
                  {forward !== null && turn === undefined && (
                    <Box style={{ gridColumn: 1, gridRow: at.track + 1, marginInlineStart: at.x + CARD_W, width: placed.gap, display: "grid" }}>
                      <Forward {...forward} />
                    </Box>
                  )}
                  {forward !== null && turn !== undefined && (
                    <>
                      <Lines pieces={turn.pieces} taken={forward.taken} dotted={ways.length === 0} />
                      {ways.length > 0 && (
                        <Box aria-hidden style={{ gridColumn: 1, gridRow: turn.head.track + 1, alignSelf: "center", marginInlineStart: turn.head.x - 12, width: 10, zIndex: 1 }}>
                          <Head pointing="end" taken={forward.taken} />
                        </Box>
                      )}
                      <LaneWords at={turn.label} testId={forward.testId} taken={forward.taken}>
                        <ForwardWords {...forward} />
                      </LaneWords>
                    </>
                  )}
                </Box>
              );
            })}
          </Box>
          {arrows("ahead")}
          {arrows("back")}
        </Box>

        {(model.sides.length > 0 || model.anywhere.length > 0) && (
          <Box sx={{ width: below, mt: 3, pt: 2, borderBlockStart: "1px solid", borderColor: "divider" }}>
            {model.anywhere.length > 0 && (
              <Box component="ul" sx={{ ...plainList, mb: 2, fontSize: 13, lineHeight: 1.6 }} data-testid={`${testId}-anywhere`}>
                {model.anywhere.map(({ way, to, in: around }) => (
                  <Box component="li" key={way.ids[0]}>
                    <Box component="span" sx={{ color: "text.secondary" }}>
                      {around === null ? t("machines.flow.anywhere") : t("machines.flow.anywhereIn", { state: around })}
                      {": "}
                    </Box>
                    {words(way)} <Target taken={wasTaken(way.ids)}>{t("machines.flow.to", { states: to })}</Target>
                  </Box>
                ))}
              </Box>
            )}
            {model.sides.length > 0 && (
              <>
                <Typography component="h3" sx={{ fontSize: 13, fontWeight: 700, color: "text.secondary", m: 0, mb: 1.5 }}>
                  {t("machines.flow.off")}
                </Typography>
                <Box component="ul" aria-label={t("machines.flow.off")} sx={{ ...plainList, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(470px, 100%), 1fr))", columnGap: 3, rowGap: 2 }}>
                  {model.sides.map((side) => (
                    <Box component="li" key={side.state.id} aria-current={side.state.id === currentId ? "step" : undefined} sx={{ display: "grid", gridTemplateColumns: below < 420 ? `${CARD_W}px` : `${CARD_W}px 1fr`, gap: below < 420 ? 1 : 2, alignItems: "center" }}>
                      <FlowCard {...card(side.state)} letter={side.letter} failure={side.failure} />
                      <Box component="ul" data-testid={`${testId}-ways-${side.state.key}`} sx={{ ...plainList, fontSize: 13, lineHeight: 1.5, display: "flex", flexDirection: "column", gap: 0.5 }}>
                        {side.entries.length === 0 && <Box component="li" sx={{ color: "text.secondary" }}>{t("machines.flow.unreached")}</Box>}
                        {side.entries.map(({ way, from }) => (
                          <SideLine key={way.ids[0]} Icon={LoginRounded} taken={wasTaken(way.ids)}>
                            {words(way)} <Target taken={wasTaken(way.ids)}>{from === null ? t("machines.flow.fromAny") : t("machines.flow.from", { states: names(from) })}</Target>
                          </SideLine>
                        ))}
                        {side.exits.map(({ way, to, back: goesBack }) => (
                          <SideLine key={way.ids[0]} Icon={goesBack ? ReplyRounded : ArrowForwardRounded} taken={wasTaken(way.ids)}>
                            {words(way)} <Target taken={wasTaken(way.ids)}>{t(goesBack ? "machines.flow.goesBack" : "machines.flow.to", { states: names(to) })}</Target>
                          </SideLine>
                        ))}
                      </Box>
                    </Box>
                  ))}
                </Box>
              </>
            )}
          </Box>
        )}

        {model.others.length > 0 && (
          <Box sx={{ width: below, mt: 2.5 }}>
            <Button
              size="small"
              color="inherit"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
              endIcon={<ExpandMoreRounded sx={{ transform: open ? "rotate(180deg)" : undefined }} />}
              data-testid={`${testId}-others-toggle`}
              sx={{ textTransform: "none", fontWeight: 600, color: "text.secondary", px: 0.5, marginInlineStart: -0.5, maxWidth: "100%", textAlign: "start" }}
            >
              {t("machines.flow.others", { count: model.otherCount })}
            </Button>
            {open && (
              <Box component="ul" data-testid={`${testId}-others`} sx={{ ...plainList, mt: 1, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(300px, 100%), 1fr))", columnGap: 3, rowGap: 1.5 }}>
                {model.others.map((other) => (
                  <Box component="li" key={other.state ?? ""} sx={{ fontSize: 12.5, lineHeight: 1.5 }}>
                    <Box sx={{ fontWeight: 700 }}>{other.state === null ? t("machines.flow.anyState") : <Said>{other.state}</Said>}</Box>
                    <Box component="ul" sx={{ ...plainList, display: "flex", flexDirection: "column", gap: 0.25 }}>
                      {other.ways.map(({ way, to }) => (
                        <Box component="li" key={way.ids[0]}>
                          {words(way)} <Target taken={wasTaken(way.ids)}>{to === null ? t("machines.flow.stays") : t("machines.flow.to", { states: to })}</Target>
                        </Box>
                      ))}
                    </Box>
                  </Box>
                ))}
              </Box>
            )}
          </Box>
        )}
      </Box>
    </ForceLTR>
  );
}

/** Where a way in words leads, or comes from; said to be taken when it was. */
function Target({ taken, children }: { taken: boolean; children: string }) {
  const { t } = useTranslation();
  return (
    <Box component="span" sx={{ color: "text.secondary" }}>
      <Said>{children}</Said>
      {taken && (
        <Box component="span" sx={visuallyHidden}>
          {` (${t("machines.flow.taken")})`}
        </Box>
      )}
    </Box>
  );
}

/** A line beside a state off the path: into it, or out of it; marked as the arrows are once taken. */
function SideLine({ Icon, taken, children }: { Icon: typeof LoginRounded; taken: boolean; children: ReactNode }) {
  return (
    <Box
      component="li"
      data-taken={taken || undefined}
      sx={{ display: "flex", alignItems: "flex-start", gap: 0.75, borderInlineStart: `${STROKE_TAKEN}px solid`, borderColor: taken ? "success.main" : "transparent", paddingInlineStart: 0.75 }}
    >
      <Icon aria-hidden sx={{ fontSize: 16, flex: "none", mt: "2px", color: lineColour(taken) }} />
      <Box sx={{ minWidth: 0 }}>{children}</Box>
    </Box>
  );
}

type ForwardProps = { ways: readonly FlowWay[]; to: string; taken: boolean; words: (way: FlowWay) => ReactNode; testId: string };

/** What leads from a step to the next, in words. */
function ForwardWords({ ways, to, taken, words }: ForwardProps) {
  const { t } = useTranslation();
  return (
    <>
      <Box component="span" sx={visuallyHidden}>
        {t(ways.length === 0 ? "machines.flow.noForward" : "machines.flow.forward", { state: to })}
        {taken ? ` (${t("machines.flow.taken")})` : ""}
      </Box>
      {ways.map((way) => (
        <Box key={way.ids[0]} component="span" sx={{ display: "block", "& + &": { mt: 0.5 } }}>
          {words(way)}
        </Box>
      ))}
    </>
  );
}

/** The arrow between two cards, at their middle, its words over it; a dotted line with no head when nothing leads on. */
function Forward(props: ForwardProps) {
  const { ways, taken, testId } = props;
  return (
    <Box data-testid={testId} data-taken={taken || undefined} sx={{ display: "grid", gridTemplateRows: "1fr auto 1fr", gridTemplateColumns: "minmax(0, 1fr)", minWidth: 0 }}>
      <Box sx={{ alignSelf: "end", textAlign: "center", fontSize: 12.5, lineHeight: 1.3, px: 0.75, pb: 0.25 }}>
        <ForwardWords {...props} />
      </Box>
      <Box aria-hidden sx={{ display: "flex", alignItems: "center", height: 12, px: "2px" }}>
        <Box sx={{ flex: 1, borderBlockStart: taken ? STROKE_TAKEN : STROKE, borderBlockStartStyle: ways.length === 0 ? "dotted" : "solid", borderColor: ways.length === 0 ? "divider" : lineColour(taken) }} />
        {ways.length > 0 && <Head pointing="end" taken={taken} />}
      </Box>
    </Box>
  );
}

/** Words on an arrow's lane, over its line, in the stretch no other line passes through. */
function LaneWords({ at, hidden = false, taken = false, children, testId }: { at: Stretch; hidden?: boolean; taken?: boolean; children: ReactNode; testId: string }) {
  return (
    <Box
      aria-hidden={hidden || undefined}
      data-testid={testId}
      data-taken={taken || undefined}
      sx={{ gridColumn: 1, alignSelf: "center", position: "relative", zIndex: 2, py: 0.5, textAlign: "center", fontSize: 12.5, lineHeight: 1.35 }}
      style={{ gridRow: at.track + 1, marginInlineStart: at.x, width: at.width }}
    >
      <Box component="span" sx={{ display: "inline-block", maxWidth: "100%", px: 0.75, bgcolor: "background.default" }}>
        {children}
      </Box>
    </Box>
  );
}

/** An arrow's head: a triangle of borders, all but one see-through. */
function Head({ pointing, taken }: { pointing: "up" | "down" | "end"; taken: boolean }) {
  return (
    <Box
      aria-hidden
      sx={(theme) => {
        // A side's own colour isn't one of `sx`'s palette keys: the variable itself.
        const long = `10px solid ${paletteVar(theme, lineColour(taken))}`;
        const side = "6px solid transparent";
        return {
          flex: "none",
          width: 0,
          height: 0,
          ...(pointing === "end" ? { borderBlock: side, borderInlineStart: long } : { borderInline: side, [pointing === "up" ? "borderBlockEnd" : "borderBlockStart"]: long }),
        };
      }}
    />
  );
}

/** An arrow's stretches (`Piece`), as boxes with a border where the line is: a corner is rounded, its line at the track's middle. */
function Lines({ pieces, taken, dotted = false }: { pieces: readonly Piece[]; taken: boolean; dotted?: boolean }) {
  const stroke = taken ? STROKE_TAKEN : STROKE;
  const line = `${stroke}px ${dotted ? "dotted" : "solid"}`;
  const borderColor = dotted ? "divider" : lineColour(taken);
  return pieces.map((p, i) => {
    if (p.kind === "vertical") {
      return p.through < p.from ? null : (
        <Box
          key={i}
          aria-hidden
          sx={{ gridColumn: 1, width: 0, borderInlineStart: line, borderColor }}
          style={{ gridRow: `${p.from + 1} / ${p.through + 2}`, marginInlineStart: p.x - stroke / 2, zIndex: taken ? 1 : 0 }}
        />
      );
    }
    const up = p.turns === "up";
    const start = p.x <= p.to;
    return (
      <Box
        key={i}
        aria-hidden
        sx={{
          gridColumn: 1,
          boxSizing: "border-box",
          alignSelf: up ? "start" : "end",
          [start ? "borderInlineStart" : "borderInlineEnd"]: line,
          [up ? "borderBlockEnd" : "borderBlockStart"]: line,
          [up ? (start ? "borderEndStartRadius" : "borderEndEndRadius") : start ? "borderStartStartRadius" : "borderStartEndRadius"]: `${Math.min(10, Math.abs(p.to - p.x))}px`,
          borderColor,
        }}
        style={{
          gridRow: p.track + 1,
          height: `calc(50% + ${stroke / 2}px)`,
          marginInlineStart: start ? p.x - stroke / 2 : p.to,
          width: Math.abs(p.to - p.x) + stroke / 2,
          zIndex: taken ? 1 : 0,
        }}
      />
    );
  });
}

/** An arrow past other cards: a line for each of its legs, those taken over the others, and one head at its target. */
function ArcLines({ placed, taken }: { placed: PlacedArc; taken: readonly boolean[] }) {
  const { legs, head } = placed;
  const below = head.pointing === "up";
  const order = legs.map((leg, i) => ({ leg, on: taken[i] })).sort((a, b) => Number(a.on) - Number(b.on));
  return (
    <>
      {order.map(({ leg, on }) => (
        <Lines key={leg.step} pieces={leg.pieces} taken={on} />
      ))}
      <Box
        aria-hidden
        sx={{ gridColumn: 1, alignSelf: below ? "start" : "end", width: 12, zIndex: 1, bgcolor: "background.default", pt: below ? "2px" : 0, pb: below ? 0 : "2px" }}
        style={{ gridRow: head.track + 1, marginInlineStart: head.x - 6 }}
      >
        <Head pointing={head.pointing} taken={taken.some(Boolean)} />
      </Box>
    </>
  );
}
