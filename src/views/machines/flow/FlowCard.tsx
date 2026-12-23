import type { Ref } from "react";
import AccountTreeOutlined from "@mui/icons-material/AccountTreeOutlined";
import CheckRounded from "@mui/icons-material/CheckRounded";
import FastForwardRounded from "@mui/icons-material/FastForwardRounded";
import FlagOutlined from "@mui/icons-material/FlagOutlined";
import GroupsOutlined from "@mui/icons-material/GroupsOutlined";
import HistoryRounded from "@mui/icons-material/HistoryRounded";
import HourglassEmptyRounded from "@mui/icons-material/HourglassEmptyRounded";
import MemoryRounded from "@mui/icons-material/MemoryRounded";
import PauseRounded from "@mui/icons-material/PauseRounded";
import PersonOutlineRounded from "@mui/icons-material/PersonOutlineRounded";
import PlayArrowRounded from "@mui/icons-material/PlayArrowRounded";
import SmartToyOutlined from "@mui/icons-material/SmartToyOutlined";
import TerminalRounded from "@mui/icons-material/TerminalRounded";
import TimerOutlined from "@mui/icons-material/TimerOutlined";
import ViewColumnOutlined from "@mui/icons-material/ViewColumnOutlined";
import WorkOutlineRounded from "@mui/icons-material/WorkOutlineRounded";
import type { SvgIconComponent } from "@mui/icons-material";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";

import { visuallyHidden } from "../../../design-system/components/a11y";
import { paletteVar, seriesColor } from "../../../design-system/theme";
import { textOf } from "./flowMeta";
import { flowStatus, type FlowMark, type FlowSort, type FlowState, type FlowStatus } from "./flowModel";
import { say } from "./flowWords";

/** Each kind of worker: its icon, and its colour's slot among the theme's series (none: the muted text's). */
const SORTS: Record<FlowSort, { Icon: SvgIconComponent; slot: number | null }> = {
  agent: { Icon: SmartToyOutlined, slot: 6 },
  agents: { Icon: GroupsOutlined, slot: 6 },
  person: { Icon: PersonOutlineRounded, slot: 1 },
  script: { Icon: TerminalRounded, slot: 2 },
  job: { Icon: WorkOutlineRounded, slot: 0 },
  timer: { Icon: TimerOutlined, slot: 3 },
  runs: { Icon: PlayArrowRounded, slot: 0 },
  waits: { Icon: HourglassEmptyRounded, slot: 1 },
  passes: { Icon: FastForwardRounded, slot: null },
  inside: { Icon: AccountTreeOutlined, slot: null },
  parallel: { Icon: ViewColumnOutlined, slot: null },
  history: { Icon: HistoryRounded, slot: null },
  end: { Icon: FlagOutlined, slot: null },
  stays: { Icon: PauseRounded, slot: null },
};

const sortColour = (sort: FlowSort) => (theme: Theme) => {
  const { slot } = SORTS[sort];
  return slot === null ? paletteVar(theme, "text.secondary") : seriesColor(theme, slot);
};

/** A palette colour washed over the card's paper. */
const wash = (key: string, percent: number) => (theme: Theme) =>
  `color-mix(in srgb, ${paletteVar(theme, key)} ${percent}%, ${paletteVar(theme, "background.paper")})`;

/** The machine's own words (a name, a role, a result), each kept in its own direction inside the left-to-right drawing. */
export const Said = ({ children, title }: { children: string; title?: string }) => (
  <Box component="span" dir="auto" title={title} sx={{ unicodeBidi: "isolate", overflowWrap: "anywhere" }}>
    {children}
  </Box>
);

/** A state off the path, by its letter: on the card it is reached from, and on its own. */
export function MarkBadge({ letter, failure }: { letter: string; failure: boolean }) {
  return (
    <Box
      component="span"
      aria-hidden
      sx={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flex: "none",
        minWidth: 20,
        height: 20,
        boxSizing: "border-box",
        px: 0.5,
        borderRadius: 2.5,
        fontSize: 11,
        fontWeight: 700,
        lineHeight: 1,
        bgcolor: failure ? "error.main" : "text.secondary",
        color: failure ? "error.contrastText" : "background.paper",
      }}
    >
      {letter}
    </Box>
  );
}

/**
 * The model a state's agent runs on (`meta.flow.model`), as a chip: an icon and its words, "Model" in its name and its
 * tooltip. Filled, round and without an outline, where the words a reader can press are outlined boxes. It wraps rather
 * than being cut, and goes under the role when the two don't fit side by side.
 */
function ModelChip({ model, testId }: { model: string; testId: string }) {
  const { t } = useTranslation();
  const said = t("machines.flow.model", { model });
  return (
    <Tooltip title={said}>
      <Box
        component="span"
        role="img"
        aria-label={said}
        data-testid={testId}
        sx={{
          display: "inline-flex",
          alignItems: "center",
          gap: 0.5,
          maxWidth: "100%",
          boxSizing: "border-box",
          px: 0.75,
          py: 0.125,
          borderRadius: 2.5,
          fontSize: 12,
          fontWeight: 600,
          lineHeight: 1.4,
          color: "text.primary",
          bgcolor: wash("text.secondary", 18),
        }}
      >
        <MemoryRounded aria-hidden sx={{ fontSize: 14, flex: "none", color: "text.secondary" }} />
        <Box component="span" sx={{ minWidth: 0 }}>
          <Said>{model}</Said>
        </Box>
      </Box>
    </Tooltip>
  );
}

const DOT = { current: "primary.main", visited: "success.main", coming: "text.secondary" } as const;

/** Whether a state inside a card has something of its own to say: then it has a line of its own. */
const hasDetail = (s: FlowState) => s.inside.length > 0 || s.flow !== null || s.runs.length > 0;

/**
 * The states inside a card, compact: their names one after the other, each with a dot for where the machine is; one
 * that has states inside, says who works in it or runs an actor, on a line of its own.
 */
function Inside({ of, active, visited, snapshot, testId }: { of: FlowState; active: ReadonlySet<string>; visited: ReadonlySet<string>; snapshot: unknown; testId: string }) {
  const { t } = useTranslation();
  return (
    <Box
      component="ul"
      aria-label={t("machines.flow.inside", { state: of.key })}
      sx={{ listStyle: "none", m: 0, p: 0, display: "flex", flexWrap: "wrap", columnGap: 1, rowGap: 0.25 }}
    >
      {of.inside.map((s) => {
        const status = flowStatus(s.id, active, visited);
        const on = status === "current";
        const detail = [textOf(s.flow?.role, snapshot) ?? (s.flow === null ? s.runs.map((r) => r ?? t("machines.flow.inlineActor")).join(", ") : null), on ? textOf(s.flow?.progress, snapshot) : null]
          .filter((x) => x !== null && x !== "")
          .join(" · ");
        const model = textOf(s.flow?.model, snapshot);
        const own = hasDetail(s);
        const { Icon } = SORTS[s.sort];
        return (
          <Box
            component="li"
            key={s.id}
            aria-current={on ? "true" : undefined}
            data-testid={`${testId}-inside-${s.key}`}
            data-status={status}
            sx={{ flex: own ? "1 0 100%" : "none", maxWidth: "100%", fontSize: 12, lineHeight: 1.45 }}
          >
            <Box sx={{ display: "flex", alignItems: "baseline", gap: 0.5 }}>
              <Box
                aria-hidden
                sx={{
                  flex: "none",
                  width: 7,
                  height: 7,
                  borderRadius: "50%",
                  boxSizing: "border-box",
                  border: 1.5,
                  borderColor: DOT[status],
                  bgcolor: status === "coming" ? "transparent" : DOT[status],
                }}
              />
              <Box component="span" sx={{ color: on ? "primary.main" : "text.primary", fontWeight: on ? 700 : 500, minWidth: 0 }}>
                <Said>{s.key}</Said>
                {status === "visited" && <Box component="span" sx={visuallyHidden}>{` ${t("machines.flow.status.visited")}`}</Box>}
                {s.kind === "parallel" ? " ∥" : ""}
                {s.kind === "final" && <FlagOutlined titleAccess={t("machines.flow.who.end")} sx={{ fontSize: 12, ml: 0.25, verticalAlign: "-2px", color: "text.secondary" }} />}
              </Box>
            </Box>
            {(detail !== "" || model !== null) && (
              <Box sx={{ paddingInlineStart: 1.5, color: "text.secondary", overflowWrap: "anywhere" }}>
                <Icon titleAccess={t(`machines.flow.who.${s.sort}`)} sx={{ fontSize: 13, marginInlineEnd: 0.5, verticalAlign: "-2px", color: sortColour(s.sort) }} />
                {detail !== "" && <Said>{detail}</Said>}
                {model !== null && (
                  <>
                    {" "}
                    <ModelChip model={model} testId={`${testId}-model`} />
                  </>
                )}
              </Box>
            )}
            {s.inside.length > 0 && (
              <Box sx={{ paddingInlineStart: 1.5 }}>
                <Inside of={s} active={active} visited={visited} snapshot={snapshot} testId={testId} />
              </Box>
            )}
          </Box>
        );
      })}
    </Box>
  );
}

export type FlowCardProps = {
  state: FlowState;
  marks?: readonly FlowMark[];
  /** The names of the states the marks stand for, by id. */
  sideName?: (id: string) => string;
  /** Its own letter: a state off the path that cards carry the mark of. */
  letter?: string | null;
  failure?: boolean;
  status: FlowStatus;
  /** The machine ended here. */
  finished: boolean;
  active: ReadonlySet<string>;
  visited: ReadonlySet<string>;
  snapshot: unknown;
  ref?: Ref<HTMLDivElement>;
  testId: string;
};

/**
 * **A state's card**: who works there (an icon, a word and a colour along its edge, never the colour alone), its name,
 * the role, the model it runs on, what comes out, the states inside it, how far it is while the machine is in it, and the marks of the states
 * off the path it leads to. The machine's place is said by the border, a wash and a sign in the corner: a filled "Now"
 * where it is, a check where it was, nothing where it hasn't been.
 */
export function FlowCard({ state, marks = [], sideName, letter = null, failure = false, status, finished, active, visited, snapshot, ref, testId }: FlowCardProps) {
  const { t } = useTranslation();
  const { Icon } = SORTS[state.sort];
  const on = status === "current";
  const runs = state.flow === null ? state.runs.map((r) => r ?? t("machines.flow.inlineActor")).join(", ") : "";
  const role = textOf(state.flow?.role, snapshot) ?? (runs === "" ? null : runs);
  const model = textOf(state.flow?.model, snapshot);
  const gives = textOf(state.flow?.gives, snapshot);
  const progress = on ? textOf(state.flow?.progress, snapshot) : null;
  const ended = on && finished;
  const statusWord = t(`machines.flow.status.${ended ? "finished" : status}`);
  return (
    <Box
      ref={ref}
      data-testid={`${testId}-card-${state.key}`}
      data-status={status}
      data-sort={state.sort}
      sx={{
        position: "relative",
        height: "100%",
        minHeight: 104,
        boxSizing: "border-box",
        borderRadius: 1,
        border: on ? 3 : status === "visited" ? 2 : 1,
        borderColor: ended || status === "visited" ? "success.main" : on ? "primary.main" : "controlBorder",
        bgcolor: status === "coming" ? "background.paper" : ended || status === "visited" ? wash("success.main", 7) : wash("primary.main", 9),
        // The same room inside whatever the border's width.
        p: on ? "9px" : status === "visited" ? "10px" : "11px",
        paddingInlineStart: on ? "15px" : status === "visited" ? "16px" : "17px",
        display: "flex",
        flexDirection: "column",
        gap: 0.5,
        color: "text.primary",
        textAlign: "start",
      }}
    >
      <Box
        aria-hidden
        sx={{ position: "absolute", insetBlock: 10, insetInlineStart: on ? 0 : 1, width: 5, borderRadius: 1, bgcolor: sortColour(state.sort) }}
      />
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, minHeight: 20 }}>
        <Icon aria-hidden sx={{ fontSize: 16, flex: "none", color: sortColour(state.sort) }} />
        <Typography component="span" sx={{ fontSize: 11.5, fontWeight: 700, lineHeight: 1.2, flex: 1, minWidth: 0 }}>
          {t(`machines.flow.who.${state.sort}`)}
        </Typography>
        {ended || status === "visited" ? (
          <CheckRounded titleAccess={statusWord} sx={{ fontSize: 18, flex: "none", color: "success.main" }} />
        ) : on ? (
          <Box component="span" sx={{ flex: "none", px: 0.75, py: 0.25, borderRadius: 2, fontSize: 11, fontWeight: 700, lineHeight: 1.2, bgcolor: "primary.main", color: "primary.contrastText" }}>
            {statusWord}
          </Box>
        ) : (
          <Box component="span" sx={visuallyHidden}>
            {statusWord}
          </Box>
        )}
      </Box>
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
        {letter !== null && <MarkBadge letter={letter} failure={failure} />}
        <Typography component="span" sx={{ fontSize: 17, fontWeight: 700, lineHeight: 1.25, minWidth: 0 }}>
          <Said>{state.key}</Said>
        </Typography>
      </Box>
      {(role !== null || model !== null) && (
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 0.75, rowGap: 0.25, minWidth: 0 }}>
          {role !== null && (
            <Typography component="span" sx={{ fontSize: 13, lineHeight: 1.35, minWidth: 0 }} data-testid={`${testId}-role`}>
              <Said>{role}</Said>
            </Typography>
          )}
          {model !== null && <ModelChip model={model} testId={`${testId}-model`} />}
        </Box>
      )}
      {gives !== null && (
        <Typography component="span" sx={{ fontSize: 13, lineHeight: 1.35, color: "text.secondary" }} data-testid={`${testId}-gives`}>
          <Box component="span" sx={visuallyHidden}>
            {t("machines.flow.gives", { what: "" })}
          </Box>
          <Box component="span" aria-hidden>
            {"→ "}
          </Box>
          <Said>{gives}</Said>
        </Typography>
      )}
      {state.description !== null && (
        <Typography
          component="span"
          title={state.description}
          sx={{ fontSize: 12, lineHeight: 1.35, color: "text.secondary", display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden" }}
        >
          <Said>{state.description}</Said>
        </Typography>
      )}
      {state.inside.length > 0 && <Inside of={state} active={active} visited={visited} snapshot={snapshot} testId={testId} />}
      {(progress !== null || marks.length > 0) && (
        <Box sx={{ mt: "auto", pt: 0.25, display: "flex", alignItems: "flex-end", gap: 0.75 }}>
          <Typography component="span" sx={{ flex: 1, minWidth: 0, fontSize: 12.5, fontWeight: 700, lineHeight: 1.3 }} data-testid={progress === null ? undefined : `${testId}-progress`}>
            {progress !== null && <Said>{progress}</Said>}
          </Typography>
          {marks.map((mark) => {
            const said = t("machines.flow.mark", { words: mark.ways.map((w) => say(w.words, t)).join(", "), state: sideName?.(mark.side) ?? mark.side, letter: mark.letter });
            return (
              <Tooltip key={mark.side} title={said}>
                <Box component="span" role="img" aria-label={said} data-testid={`${testId}-mark-${mark.letter}`} sx={{ display: "inline-flex" }}>
                  <MarkBadge letter={mark.letter} failure={mark.failure} />
                </Box>
              </Tooltip>
            );
          })}
        </Box>
      )}
    </Box>
  );
}
