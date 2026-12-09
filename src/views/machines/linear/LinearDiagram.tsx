import { useState, type ReactNode } from "react";
import ArrowDownwardRounded from "@mui/icons-material/ArrowDownwardRounded";
import CheckRounded from "@mui/icons-material/CheckRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";

import { ForceLTR } from "../../../design-system/theme";
import type { ChartRow } from "../playground/chartModel";
import { stepStatus, type LinearBranch, type LinearEdge, type LinearModel, type LinearStatus, type LinearStep, type LinearSub } from "./linearModel";


/** A step's column is this wide; the connector between two at least this. */
const STEP_W = 176;
const CONNECTOR_W = 104;
const DOT = 24;
/** A step lists this many of its other ways out before a "more" button. */
const EXITS_SHOWN = 3;

export type LinearDiagramProps = {
  model: LinearModel;
  /** The active states' ids (`activeIds`: the root and every ancestor included). */
  active: ReadonlySet<string>;
  /** The states seen in this session's log. */
  visited: ReadonlySet<string>;
  /** The actor reached a final state: its step is done. */
  finished: boolean;
  /** Whether the actor takes `event` now; a label whose state is active and whose event it takes is a button. */
  canSend: (event: string) => boolean;
  onSend: (event: string) => void;
  testId: string;
};

const mono = (theme: { typography: { fontFamilyMonospace?: string } }) => theme.typography.fontFamilyMonospace;

function StepDot({ status, finished }: { status: LinearStatus; finished: boolean }) {
  const done = status === "done" || (status === "current" && finished);
  return (
    <Box
      aria-hidden
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flex: "none",
        width: DOT,
        height: DOT,
        boxSizing: "border-box",
        borderRadius: "50%",
        bgcolor: done ? "success.main" : status === "current" ? "primary.main" : "background.paper",
        color: done ? "success.contrastText" : "primary.contrastText",
        border: status === "pending" ? 2 : 0,
        borderColor: "text.secondary",
        outline: status === "current" ? "2px solid" : undefined,
        outlineColor: "primary.main",
        outlineOffset: 2,
      }}
    >
      {done ? (
        <CheckRounded sx={{ fontSize: 16 }} />
      ) : status === "current" ? (
        <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: "primary.contrastText" }} />
      ) : null}
    </Box>
  );
}

/** The line the steps sit on: the success colour as far as the machine has gone. */
const Line = ({ reached, hidden = false }: { reached: boolean; hidden?: boolean }) => (
  <Box aria-hidden sx={{ flex: 1, height: 2, bgcolor: hidden ? "transparent" : reached ? "success.main" : "divider" }} />
);

/** A transition's label (`next`, then `IF guard` / `ELSE`): a button when the actor can take it now. */
function EventLabel({
  label,
  event,
  live,
  onSend,
}: {
  label: readonly string[];
  event?: string;
  live: boolean;
  onSend: (event: string) => void;
}) {
  const { t } = useTranslation();
  const [first, ...rest] = label;
  const words = (
    <>
      <Box component="span" sx={{ fontWeight: 600, color: live ? "primary.main" : "text.primary" }}>
        {first}
      </Box>
      {rest.map((line) => (
        <Box component="span" key={line} sx={{ color: "text.secondary" }}>
          {` ${line}`}
        </Box>
      ))}
    </>
  );
  const sx = { fontSize: 12, fontFamily: mono, lineHeight: 1.4, overflowWrap: "anywhere" } as const;
  if (!live || event === undefined) {
    return (
      <Box component="span" sx={sx}>
        {words}
      </Box>
    );
  }
  return (
    <ButtonBase
      onClick={() => onSend(event)}
      aria-label={t("machines.linear.send", { event })}
      data-testid="linear-send"
      sx={(theme) => ({
        ...sx,
        display: "inline",
        textAlign: "inherit",
        px: 0.5,
        borderRadius: 0.5,
        border: 1,
        borderColor: "primary.main",
        bgcolor: "action.selected",
        "&:hover": { bgcolor: "action.hover" },
        "&:focus-visible": { ...theme.mixins.focusRing },
      })}
    >
      {words}
    </ButtonBase>
  );
}

/** A small caption line: a transition's label and where it goes. */
function TransitionLine({ children }: { children: ReactNode }) {
  return (
    <Box component="li" sx={{ fontSize: 12, lineHeight: 1.4, color: "text.secondary", overflowWrap: "anywhere" }}>
      {children}
    </Box>
  );
}

const plainList = { listStyle: "none", m: 0, p: 0, display: "flex", flexDirection: "column", gap: 0.25 } as const;

/**
 * **The Linear view**: a machine along its success path (`linearModel.ts`) — a line of steps left to right, as the
 * jira-sdlc web app's stage strip draws an issue's stages (a dot each — a check once passed, primary and ringed where
 * the machine is, outlined still to come — the name and a status line under it, joined by a line that turns green as
 * far as the machine has gone), each connector labelled with the events to the next step.
 *
 * A grid: a column per step and per connector, a row per level — the main path (each step's dot, name, status, its
 * actions-only events and its other ways out, ↩ back / → ahead), then a row per depth of substates that any step has
 * (level 1 a compound step's children or a parallel step's regions; level 2 their children, each group under its
 * parent's name, "run ▸"; …), then the branches — states off the path, each under a short arrow labelled with the
 * events into it, its own transitions listed, a return to a main step as "↩ to …" — so a depth lines up across
 * steps. Dashed lines mark the rows (labelled at the inline start, kept in view when the diagram scrolls) and,
 * lighter, each step's territory. An active substate or branch is highlighted in place, and its step is current. A
 * label the actor can take now is a button that sends its event.
 *
 * Left to right whatever the language (`ForceLTR`); a long path scrolls sideways, labels wrap.
 */
export default function LinearDiagram({ model, active, visited, finished, canSend, onSend, testId }: LinearDiagramProps) {
  const { t } = useTranslation();
  const live = (event: string | undefined, source: string) => event !== undefined && active.has(source) && canSend(event);
  const statuses = model.steps.map((s) => stepStatus(model, s, active, visited));
  const keys = new Map<string, string>();
  for (const step of model.steps) {
    keys.set(step.id, step.key);
    for (const b of step.branches) keys.set(b.id, b.key);
  }
  const keyOf = (id: string) => keys.get(id) ?? id;

  const label = (e: LinearEdge) => <EventLabel label={e.label} event={e.sendable} live={live(e.sendable, e.source)} onSend={onSend} />;
  const actionLine = (row: ChartRow, source: string, i: number) => (
    <TransitionLine key={`a-${row.text}-${i}`}>
      <EventLabel label={[row.text]} event={row.event} live={live(row.event, source)} onSend={onSend} />
    </TransitionLine>
  );

  /** A substate: its dot and name, highlighted when active, its transitions listed under it; indented by `indent`. */
  const subItem = (sub: LinearSub, indent: number) => {
    const on = active.has(sub.id);
    const seen = visited.has(sub.id);
    return (
      <Box
        component="li"
        key={sub.id}
        aria-current={on ? "true" : undefined}
        data-testid={`${testId}-sub-${sub.key}`}
        data-active={on || undefined}
        sx={{ paddingInlineStart: indent * 1.5 }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
          <Box
            aria-hidden
            sx={{
              flex: "none",
              width: 10,
              height: 10,
              borderRadius: "50%",
              boxSizing: "border-box",
              border: 2,
              borderColor: on ? "primary.main" : seen ? "success.main" : "text.secondary",
              bgcolor: on ? "primary.main" : seen ? "success.main" : "transparent",
            }}
          />
          <Typography variant="body2" component="span" sx={{ fontWeight: on ? 700 : 500, color: on ? "primary.main" : "text.primary", overflowWrap: "anywhere" }}>
            {sub.key}
            {sub.kind === "parallel" ? " ∥" : ""}
          </Typography>
        </Box>
        {(sub.transitions.length > 0 || sub.actions.length > 0) && (
          <Box component="ul" sx={{ ...plainList, paddingInlineStart: 2.25 }}>
            {sub.transitions.map((e) => (
              <TransitionLine key={e.id}>
                {label(e)} {t("machines.linear.to", { state: e.targetKey })}
              </TransitionLine>
            ))}
            {sub.actions.map((row, i) => actionLine(row, sub.id, i))}
          </Box>
        )}
      </Box>
    );
  };

  /** The states inside `owner` (a branch's, nested ones indented), or one level's group of a step's. */
  const subList = (ownerKey: string, subs: readonly LinearSub[], nested: boolean) =>
    subs.length === 0 ? null : (
      <Box
        component="ul"
        aria-label={t("machines.linear.inside", { state: ownerKey })}
        sx={{ ...plainList, gap: 0.5, width: "100%", textAlign: "start", borderInlineStart: 2, borderColor: "divider", paddingInlineStart: 1 }}
      >
        {subs.map((sub) => subItem(sub, nested ? sub.depth - 1 : 0))}
      </Box>
    );

  const branchBox = (branch: LinearBranch) => {
    // An active substate's ancestors are active too, so the branch is lit whenever anything in it is.
    const on = active.has(branch.id);
    const seen = visited.has(branch.id);
    return (
      <Box component="li" key={branch.id} sx={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, minHeight: 28 }}>
          <ArrowDownwardRounded aria-hidden sx={{ fontSize: 16, color: on ? "primary.main" : "text.secondary" }} />
          <Box sx={{ display: "flex", flexDirection: "column", textAlign: "start" }}>
            {branch.entries.map((e) => (
              <Box key={e.id} component="span" sx={{ fontSize: 12, lineHeight: 1.4 }}>
                {label(e)}
                {e.source !== (branch.via ?? model.column[branch.id]) && (
                  <Box component="span" sx={{ color: "text.secondary" }}>
                    {" "}
                    {t("machines.linear.from", { state: e.sourceKey })}
                  </Box>
                )}
              </Box>
            ))}
          </Box>
        </Box>
        <Box
          aria-current={on ? "true" : undefined}
          data-testid={`${testId}-branch-${branch.key}`}
          data-active={on || undefined}
          sx={{
            width: "100%",
            boxSizing: "border-box",
            textAlign: "start",
            border: on ? 2 : 1,
            borderColor: on ? "primary.main" : "divider",
            borderStyle: "solid",
            borderRadius: 1,
            bgcolor: on ? "action.selected" : "background.paper",
            px: 1,
            py: 0.75,
            display: "flex",
            flexDirection: "column",
            gap: 0.5,
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
            {seen && !on && <CheckRounded aria-hidden sx={{ fontSize: 14, color: "success.main" }} />}
            <Typography variant="body2" component="span" sx={{ fontWeight: 600, color: on ? "primary.main" : "text.primary", overflowWrap: "anywhere" }}>
              {branch.key}
            </Typography>
            {branch.via !== null && (
              <Typography variant="caption" component="span" sx={{ color: "text.secondary" }}>
                {t("machines.linear.via", { state: keyOf(branch.via) })}
              </Typography>
            )}
          </Box>
          {subList(branch.key, branch.subs, true)}
          {(branch.transitions.length > 0 || branch.actions.length > 0) && (
            <Box component="ul" sx={plainList}>
              {branch.transitions.map((e) => (
                <TransitionLine key={e.id}>
                  {label(e)}{" "}
                  {e.returnTo !== undefined ? t("machines.linear.returnTo", { state: keyOf(e.returnTo) }) : t("machines.linear.to", { state: e.targetKey })}
                </TransitionLine>
              ))}
              {branch.actions.map((row, i) => actionLine(row, branch.id, i))}
            </Box>
          )}
        </Box>
      </Box>
    );
  };

  if (model.steps.length === 0) {
    return (
      <Typography sx={{ color: "text.secondary", p: 2 }} data-testid={`${testId}-none`}>
        {t("machines.linear.none")}
      </Typography>
    );
  }

  // The grid's rows: the main path, a row per level of substates, the branches when any step has one.
  const hasBranches = model.steps.some((s) => s.branches.length > 0);
  const levelRows = Array.from({ length: model.depth }, (_, d) => d + 1);
  const rows: { id: string; label: string }[] = [
    { id: "main", label: t("machines.linear.rows.main") },
    ...levelRows.map((depth) => ({ id: `level-${depth}`, label: t("machines.linear.rows.level", { depth }) })),
    ...(hasBranches ? [{ id: "branches", label: t("machines.linear.rows.branches") }] : []),
  ];
  const branchRow = 2 + model.depth;
  // The row labels' column, then each step's and the connector after it.
  const columns = ["auto", ...model.steps.flatMap((_, i) => (i === model.steps.length - 1 ? [`${STEP_W}px`] : [`${STEP_W}px`, "auto"]))].join(" ");

  return (
    <ForceLTR>
      <Box data-testid={testId} sx={{ overflowX: "auto", height: "100%", bgcolor: "background.default", p: 2, boxSizing: "border-box" }}>
        <Typography variant="caption" component="p" sx={{ color: "text.secondary", m: 0, mb: 1.5 }} data-testid={`${testId}-source`}>
          {t(`machines.linear.source.${model.source}`)}
        </Typography>
        <Box sx={{ display: "grid", gridTemplateColumns: columns, gridTemplateRows: `repeat(${rows.length}, auto)`, width: "max-content" }}>
          {/* The rows' dashed separators, full width, under everything else. */}
          {rows.slice(1).map((row, r) => (
            <Box
              key={`line-${row.id}`}
              aria-hidden
              sx={{ gridColumn: "1 / -1", gridRow: r + 2, borderBlockStart: "1px dashed", borderColor: "divider" }}
            />
          ))}
          {/* The rows' labels, at the inline start, kept in view when the diagram scrolls sideways. */}
          {rows.map((row, r) => (
            <Box
              key={`label-${row.id}`}
              aria-hidden
              data-testid={`${testId}-row-${row.id}`}
              sx={{
                gridColumn: 1,
                gridRow: r + 1,
                position: "sticky",
                insetInlineStart: 0,
                zIndex: 1,
                bgcolor: "background.default",
                borderBlockStart: r === 0 ? 0 : "1px dashed",
                borderColor: "divider",
                paddingInlineEnd: 1.5,
                pt: r === 0 ? 0 : 1,
                alignSelf: "stretch",
              }}
            >
              {/* The path's label on its line; the others at their row's top, beside the first item. */}
              <Box sx={{ display: "flex", alignItems: "center", minHeight: r === 0 ? DOT + 8 : undefined }}>
                <Typography variant="caption" component="span" sx={{ color: "text.secondary", whiteSpace: "nowrap", lineHeight: 1.3 }}>
                  {row.label}
                </Typography>
              </Box>
            </Box>
          ))}
          <Box
            component="ol"
            aria-label={t("machines.linear.label", { count: model.steps.length })}
            sx={{
              gridColumn: "2 / -1",
              gridRow: `1 / span ${rows.length}`,
              display: "grid",
              gridTemplateColumns: "subgrid",
              gridTemplateRows: "subgrid",
              listStyle: "none",
              m: 0,
              p: 0,
            }}
          >
            {model.steps.map((step, i) => {
              const status = statuses[i];
              const last = i === model.steps.length - 1;
              const reachedIn = i > 0 && statuses[i - 1] === "done" && status !== "pending";
              const reachedOut = !last && status === "done" && statuses[i + 1] !== "pending";
              const statusWord =
                status === "current" && finished ? t("machines.linear.status.finished") : t(`machines.linear.status.${status}`);
              return (
                <Box
                  component="li"
                  key={step.id}
                  aria-current={status === "current" ? "step" : undefined}
                  sx={{
                    gridColumn: `span ${last ? 1 : 2}`,
                    gridRow: "1 / -1",
                    display: "grid",
                    gridTemplateColumns: "subgrid",
                    gridTemplateRows: "subgrid",
                  }}
                >
                  {/* The step's territory: dashed at both its edges, through every row, lighter than the rows' lines. */}
                  <Box
                    aria-hidden
                    sx={{ gridColumn: 1, gridRow: "1 / -1", borderInline: "1px dashed", borderColor: "divider", opacity: 0.55, pointerEvents: "none" }}
                  />
                  <Box
                    data-testid={`${testId}-step-${step.key}`}
                    data-status={status}
                    sx={{ gridColumn: 1, gridRow: 1, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 1, pb: 1.5 }}
                  >
                    <Box sx={{ display: "flex", alignItems: "center", width: "100%", height: DOT + 8 }}>
                      <Line reached={reachedIn} hidden={i === 0} />
                      <StepDot status={status} finished={finished} />
                      <Line reached={reachedOut} hidden={last} />
                    </Box>
                    <Box>
                      <Typography
                        variant="body2"
                        component="span"
                        sx={{ display: "block", fontWeight: status === "current" ? 700 : 600, lineHeight: 1.3, overflowWrap: "anywhere" }}
                      >
                        {step.key}
                        {step.kind === "parallel" ? " ∥" : ""}
                      </Typography>
                      <Typography variant="caption" component="span" sx={{ display: "block", color: status === "current" ? "primary.main" : "text.secondary", lineHeight: 1.3 }}>
                        {statusWord}
                      </Typography>
                    </Box>
                    {step.actions.length > 0 && (
                      <Box component="ul" sx={{ ...plainList, px: 1 }}>
                        {step.actions.map((row, j) => actionLine(row, step.id, j))}
                      </Box>
                    )}
                    <Exits step={step} keyOf={keyOf} label={label} />
                  </Box>
                  {step.levels.map((level) => (
                    <Box
                      key={level.depth}
                      data-testid={`${testId}-level-${level.depth}-${step.key}`}
                      sx={{ gridColumn: 1, gridRow: 1 + level.depth, display: "flex", flexDirection: "column", gap: 1, px: 1, py: 1 }}
                    >
                      {level.groups.map((group) =>
                        level.depth === 1 ? (
                          <Box key={group.parent}>{subList(group.parentKey, group.subs, false)}</Box>
                        ) : (
                          <Box key={group.parent} sx={{ display: "flex", flexDirection: "column", gap: 0.25 }}>
                            <Typography variant="caption" component="span" sx={{ color: "text.secondary", fontWeight: 600, fontFamily: mono, lineHeight: 1.3 }}>
                              {group.parentKey}{" "}
                              <Box component="span" aria-hidden>
                                ▸
                              </Box>
                            </Typography>
                            {subList(group.parentKey, group.subs, false)}
                          </Box>
                        ),
                      )}
                    </Box>
                  ))}
                  {step.branches.length > 0 && (
                    <Box
                      component="ul"
                      aria-label={t("machines.linear.branches", { state: step.key })}
                      sx={{ ...plainList, gridColumn: 1, gridRow: branchRow, gap: 1, px: 1, py: 1 }}
                    >
                      {step.branches.map(branchBox)}
                    </Box>
                  )}
                  {!last && (
                    <Box
                      data-testid={`${testId}-connector-${step.key}`}
                      data-reached={String(reachedOut)}
                      sx={{ gridColumn: 2, gridRow: 1, minWidth: CONNECTOR_W, maxWidth: 160, display: "flex", flexDirection: "column", alignItems: "stretch", pb: 1.5 }}
                    >
                      <Box aria-hidden sx={{ display: "flex", alignItems: "center", height: DOT + 8 }}>
                        <Line reached={reachedOut} />
                        <Box
                          sx={{
                            width: 0,
                            height: 0,
                            borderBlock: "5px solid transparent",
                            borderInlineStart: "8px solid",
                            borderInlineStartColor: reachedOut ? "success.main" : "text.secondary",
                          }}
                        />
                      </Box>
                      <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 0.25, px: 0.5 }}>
                        {step.next.map((e) => (
                          <Box key={e.id} component="span">
                            {label(e)}
                            {e.source !== step.id && (
                              <Box component="span" sx={{ display: "block", fontSize: 11, color: "text.secondary" }}>
                                {t("machines.linear.from", { state: e.sourceKey })}
                              </Box>
                            )}
                          </Box>
                        ))}
                      </Box>
                    </Box>
                  )}
                </Box>
              );
            })}
          </Box>
        </Box>
        {(model.global.length > 0 || model.globalActions.length > 0) && (
          <Box sx={{ mt: 2 }}>
            <Typography variant="caption" component="h3" sx={{ color: "text.secondary", m: 0, fontWeight: 600 }}>
              {t("machines.linear.anyState")}
            </Typography>
            <Box component="ul" sx={plainList}>
              {model.global.map((e) => (
                <TransitionLine key={e.id}>
                  {label(e)} {t("machines.linear.to", { state: e.targetKey })}
                </TransitionLine>
              ))}
              {model.globalActions.map((row, i) => (
                <TransitionLine key={`g-${row.text}-${i}`}>
                  <EventLabel label={[row.text]} event={row.event} live={row.event !== undefined && canSend(row.event)} onSend={onSend} />
                </TransitionLine>
              ))}
            </Box>
          </Box>
        )}
        {model.unplaced.length > 0 && (
          <Box sx={{ mt: 2 }}>
            <Typography variant="caption" component="h3" sx={{ color: "text.secondary", m: 0, fontWeight: 600 }}>
              {t("machines.linear.unplaced")}
            </Typography>
            <Box component="ul" sx={{ ...plainList, flexDirection: "row", flexWrap: "wrap", gap: 1.5, "& > li": { width: STEP_W } }}>
              {model.unplaced.map(branchBox)}
            </Box>
          </Box>
        )}
      </Box>
    </ForceLTR>
  );
}

/** A step's other ways out to main steps, and to branches drawn elsewhere: the first few, then a "more" button. */
function Exits({ step, keyOf, label }: { step: LinearStep; keyOf: (id: string) => string; label: (e: LinearEdge) => ReactNode }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const lines = [
    ...step.exits.map((e) => ({
      edge: e as LinearEdge,
      where:
        e.to === "back"
          ? t("machines.linear.returnTo", { state: keyOf(e.mainId) })
          : t("machines.linear.to", { state: e.to === "self" ? e.targetKey : keyOf(e.mainId) }),
    })),
    ...step.elsewhere.map((e) => ({ edge: e, where: t("machines.linear.to", { state: e.targetKey }) })),
  ];
  if (lines.length === 0) return null;
  const shown = open ? lines : lines.slice(0, EXITS_SHOWN);
  return (
    <Box sx={{ width: "100%", boxSizing: "border-box", px: 1, textAlign: "start" }}>
      <Box component="ul" aria-label={t("machines.linear.exits", { state: step.key })} sx={plainList}>
        {shown.map(({ edge, where }) => (
          <TransitionLine key={edge.id}>
            {label(edge)} {where}
          </TransitionLine>
        ))}
      </Box>
      {lines.length > EXITS_SHOWN && (
        <Button size="small" onClick={() => setOpen(!open)} sx={{ minHeight: 24, py: 0, textTransform: "none" }}>
          {open ? t("machines.linear.fewer") : t("machines.linear.more", { count: lines.length - EXITS_SHOWN })}
        </Button>
      )}
    </Box>
  );
}
