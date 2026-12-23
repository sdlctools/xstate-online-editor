import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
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
import { CARD_W, GAP_W, lineWidth, placeArcs, type FlowLanes, type PlacedArc } from "./flowLayout";
import { textOf } from "./flowMeta";
import { flowStatus, type FlowModel, type FlowState, type FlowWay } from "./flowModel";
import { say } from "./flowWords";

/** What the view reads of the simulator's snapshot; `role`, `gives` and `progress` functions get it whole. */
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
  testId: string;
};

const plainList = { listStyle: "none", m: 0, p: 0 } as const;
const STROKE = 2;
const STROKE_TAKEN = 3;
/** The first bit of a lane's verticals, beside the cards: room for an arrowhead. */
const HEAD_ROOM = 16;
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
 * The cards and the words are HTML in CSS grids, so they wrap and grow by themselves; the arrows are borders between
 * them. The arrows taken in this run are thicker and in the success colour. Left to right whatever the language
 * (`ForceLTR`), each text in its own direction.
 */
export default function FlowDiagram({ model, active, visited, taken, snapshot, canSend, onSend, onReveal, testId }: FlowDiagramProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const cards = [...model.steps, ...model.sides];
  const current = cards.find((c) => active.has(c.state.id))?.state ?? null;

  const currentCard = useRef<HTMLDivElement>(null);
  const reveal = useRef(onReveal);
  useEffect(() => {
    reveal.current = onReveal;
  });
  const currentId = current?.id;
  useEffect(() => {
    if (currentCard.current !== null) reveal.current?.(currentCard.current);
  }, [currentId]);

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

  const width = lineWidth(model.steps.length);
  const back = placeArcs(model.arcs.filter((a) => a.direction === "back"));
  const ahead = placeArcs(model.arcs.filter((a) => a.direction === "ahead"));
  const stepKey = (i: number) => model.steps[i].state.key;
  const lanes = (of: FlowLanes, below: boolean) =>
    of.count === 0 ? null : (
      <Box
        component="ul"
        aria-label={t(below ? "machines.flow.back" : "machines.flow.ahead")}
        sx={{
          ...plainList,
          gridColumn: 1,
          gridRow: below ? 3 : 1,
          position: "relative",
          display: "grid",
          gridTemplateColumns: "100%",
          gridTemplateRows: below ? `${HEAD_ROOM}px repeat(${of.count}, minmax(30px, auto))` : `repeat(${of.count}, minmax(30px, auto)) ${HEAD_ROOM}px`,
        }}
      >
        {of.arcs.map((placed) => {
          const { arc } = placed;
          const on = arc.legs.some((leg) => wasTaken(leg.ids));
          return (
            <Box component="li" key={`${arc.target}-${arc.legs.map((l) => l.step).join("-")}`} data-testid={`${testId}-arc-${stepKey(arc.legs[0].step)}-${stepKey(arc.target)}`} data-taken={on || undefined} sx={{ display: "contents" }}>
              <ArcLines placed={placed} count={of.count} below={below} taken={arc.legs.map((leg) => wasTaken(leg.ids))} />
              <Box
                data-testid={`${testId}-arc-words`}
                sx={{
                  gridColumn: 1,
                  gridRow: laneRow(placed.lane, of.count, below),
                  alignSelf: "center",
                  marginInlineStart: `${placed.label.x}px`,
                  width: placed.label.width,
                  zIndex: 2,
                  py: 0.5,
                  textAlign: "center",
                  fontSize: 12.5,
                  lineHeight: 1.35,
                }}
              >
                <Box component="span" sx={visuallyHidden}>
                  {t(below ? "machines.flow.backTo" : "machines.flow.aheadTo", { target: stepKey(arc.target), states: names(arc.legs.map((l) => stepKey(l.step))) })}
                  {on ? ` (${t("machines.flow.taken")})` : ""}
                </Box>
                <Box component="span" sx={{ display: "inline-block", maxWidth: "100%", px: 0.75, bgcolor: "background.default" }}>
                  {arc.ways.map((way, i) => (
                    <Box key={way.ids[0]} component="span" sx={{ display: "block" }}>
                      {i === 0 && below && <ReplyRounded aria-hidden sx={{ fontSize: 14, verticalAlign: "-2px", marginInlineEnd: 0.5, color: "text.secondary" }} />}
                      {words(way)}
                    </Box>
                  ))}
                </Box>
              </Box>
            </Box>
          );
        })}
      </Box>
    );

  return (
    <ForceLTR>
      <Box data-testid={testId} sx={{ width: "max-content", minWidth: "100%", boxSizing: "border-box", p: 2.5, bgcolor: "background.default", color: "text.primary" }}>
        <Typography component="p" sx={{ fontSize: 14, fontWeight: 600, m: 0 }} data-testid={`${testId}-now`}>
          <Said>{now}</Said>
        </Typography>
        <Typography variant="caption" component="p" sx={{ color: "text.secondary", m: 0, mb: 2.5 }}>
          <Said>{t(`machines.linear.source.${model.source}`)}</Said>
        </Typography>

        <Box sx={{ display: "grid", gridTemplateColumns: `${width}px` }}>
          <Box
            component="ol"
            aria-label={t("machines.flow.label", { count: model.steps.length })}
            sx={{
              ...plainList,
              gridColumn: 1,
              gridRow: 2,
              display: "grid",
              gridTemplateColumns: model.steps.map((_, i) => (i === 0 ? `${CARD_W}px` : `${GAP_W}px ${CARD_W}px`)).join(" "),
            }}
          >
            {model.steps.map((step, i) => {
              const last = i === model.steps.length - 1;
              return (
                <Box
                  component="li"
                  key={step.state.id}
                  aria-current={step.state.id === currentId ? "step" : undefined}
                  sx={{ gridColumn: `span ${last ? 1 : 2}`, display: "grid", gridTemplateColumns: "subgrid" }}
                >
                  <FlowCard {...card(step.state)} marks={step.marks} sideName={(id) => nameOfSide.get(id) ?? id} />
                  {!last && <Forward ways={model.next[i]} to={stepKey(i + 1)} taken={model.next[i].some((w) => wasTaken(w.ids))} words={words} testId={`${testId}-next-${step.state.key}`} />}
                </Box>
              );
            })}
          </Box>
          {lanes(ahead, false)}
          {lanes(back, true)}
        </Box>

        {(model.sides.length > 0 || model.anywhere.length > 0) && (
          <Box sx={{ width: Math.max(width, 480), mt: 3, pt: 2, borderBlockStart: "1px solid", borderColor: "divider" }}>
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
                <Box component="ul" aria-label={t("machines.flow.off")} sx={{ ...plainList, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(470px, 1fr))", columnGap: 3, rowGap: 2 }}>
                  {model.sides.map((side) => (
                    <Box component="li" key={side.state.id} aria-current={side.state.id === currentId ? "step" : undefined} sx={{ display: "grid", gridTemplateColumns: `${CARD_W}px 1fr`, gap: 2, alignItems: "center" }}>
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
          <Box sx={{ width: Math.max(width, 480), mt: 2.5 }}>
            <Button
              size="small"
              color="inherit"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
              endIcon={<ExpandMoreRounded sx={{ transform: open ? "rotate(180deg)" : undefined }} />}
              data-testid={`${testId}-others-toggle`}
              sx={{ textTransform: "none", fontWeight: 600, color: "text.secondary", px: 0.5, mx: -0.5 }}
            >
              {t("machines.flow.others", { count: model.otherCount })}
            </Button>
            {open && (
              <Box component="ul" data-testid={`${testId}-others`} sx={{ ...plainList, mt: 1, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", columnGap: 3, rowGap: 1.5 }}>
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

/** The arrow between two cards, at their middle, its words over it; a dotted line with no head when nothing leads on. */
function Forward({ ways, to, taken, words, testId }: { ways: readonly FlowWay[]; to: string; taken: boolean; words: (way: FlowWay) => ReactNode; testId: string }) {
  const { t } = useTranslation();
  return (
    <Box data-testid={testId} data-taken={taken || undefined} sx={{ display: "grid", gridTemplateRows: "1fr auto 1fr", minWidth: 0 }}>
      <Box sx={{ alignSelf: "end", textAlign: "center", fontSize: 12.5, lineHeight: 1.3, px: 0.75, pb: 0.25 }}>
        <Box component="span" sx={visuallyHidden}>
          {t(ways.length === 0 ? "machines.flow.noForward" : "machines.flow.forward", { state: to })}
          {taken ? ` (${t("machines.flow.taken")})` : ""}
        </Box>
        {ways.map((way) => (
          <Box key={way.ids[0]} component="span" sx={{ display: "block", "& + &": { mt: 0.5 } }}>
            {words(way)}
          </Box>
        ))}
      </Box>
      <Box aria-hidden sx={{ display: "flex", alignItems: "center", height: 12, px: "2px" }}>
        <Box sx={{ flex: 1, borderBlockStart: taken ? STROKE_TAKEN : STROKE, borderBlockStartStyle: ways.length === 0 ? "dotted" : "solid", borderColor: ways.length === 0 ? "divider" : lineColour(taken) }} />
        {ways.length > 0 && <Head pointing="end" taken={taken} />}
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

/** A lane's grid row: the lanes go down from the cards below the line, up from them above it. */
const laneRow = (lane: number, count: number, below: boolean) => (below ? lane + 2 : count - lane);

/**
 * An arrow's lines: for each leg, a frame — from the card down (or up) through the nearer lanes, along its own lane, and
 * back to the target's card — the taken ones over the others; and one head at the target.
 */
function ArcLines({ placed, count, below, taken }: { placed: PlacedArc; count: number; below: boolean; taken: readonly boolean[] }) {
  const { lane, targetX, legX } = placed;
  const row = laneRow(lane, count, below);
  const nearer = below ? `1 / ${row}` : `${row + 1} / ${count + 2}`;
  const legs = legX.map((x, i) => ({ x, on: taken[i] })).sort((a, b) => Number(a.on) - Number(b.on));
  return (
    <>
      {legs.map(({ x, on }) => {
        const stroke = on ? STROKE_TAKEN : STROKE;
        const from = Math.min(x, targetX);
        const borderColor = lineColour(on);
        const corner = below ? { borderEndStartRadius: 10, borderEndEndRadius: 10 } : { borderStartStartRadius: 10, borderStartEndRadius: 10 };
        const vertical = (at: number) => (
          <Box aria-hidden sx={{ gridColumn: 1, gridRow: nearer, marginInlineStart: `${at - stroke / 2}px`, width: stroke, bgcolor: borderColor, zIndex: on ? 1 : 0 }} />
        );
        return (
          <Fragment key={x}>
            {vertical(x)}
            {vertical(targetX)}
            <Box
              aria-hidden
              sx={{
                gridColumn: 1,
                gridRow: row,
                alignSelf: below ? "start" : "end",
                height: "50%",
                boxSizing: "border-box",
                marginInlineStart: `${from - stroke / 2}px`,
                width: Math.abs(x - targetX) + stroke,
                borderInline: stroke,
                [below ? "borderBlockEnd" : "borderBlockStart"]: stroke,
                borderStyle: "solid",
                [below ? "borderBlockStartWidth" : "borderBlockEndWidth"]: 0,
                borderColor,
                ...corner,
                zIndex: on ? 1 : 0,
              }}
            />
          </Fragment>
        );
      })}
      <Box aria-hidden sx={{ gridColumn: 1, gridRow: below ? 1 : count + 1, alignSelf: below ? "start" : "end", marginInlineStart: `${targetX - 6}px`, width: 12, zIndex: 1, bgcolor: "background.default", pt: below ? "2px" : 0, pb: below ? 0 : "2px" }}>
        <Head pointing={below ? "up" : "down"} taken={taken.some(Boolean)} />
      </Box>
    </>
  );
}
