import type { ReactNode } from "react";
import CheckRounded from "@mui/icons-material/CheckRounded";
import CloseRounded from "@mui/icons-material/CloseRounded";
import HourglassTopRounded from "@mui/icons-material/HourglassTopRounded";
import PriorityHighRounded from "@mui/icons-material/PriorityHighRounded";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

/** Where a stage is: finished, under way, failed, finished with something to look at, or not reached yet. */
export type StatusTimelineState = "done" | "running" | "failed" | "warning" | "waiting";

/** One stage: a stable id (its test id), its name, its state, and an optional line under it ("2 of 3 segments"). */
export type StatusTimelineItem = {
  id: string;
  label: ReactNode;
  state: StatusTimelineState;
  detail?: ReactNode;
};

export type StatusTimelineProps = {
  items: readonly StatusTimelineItem[];
  /** The words for each state, read after the stage's name ("Render — running"). */
  stateLabels: Record<StatusTimelineState, string>;
  /** The list's accessible name ("Pipeline stages"). */
  ariaLabel: string;
  /**
   * `vertical` (the default): the stages down the page. `horizontal`: the stages across, each
   * dot joined to the next by a line (green once the stage before it is done) and its words under it; the row
   * scrolls sideways when it doesn't fit.
   */
  orientation?: "vertical" | "horizontal";
  /** The list's test id; each stage is `<testId>-<id>`, with its state in `data-state`. */
  testId: string;
};

/**
 * The colour each state draws with — the palette keys every state-coloured
 * part of the library uses (done success, running info, failed error, warning
 * warning). A `waiting` stage is an outlined dot in the muted text colour,
 * which keeps 3:1 against the paper as a graphic should (`text.disabled` does
 * not). The colour is never the only signal: each dot carries its own mark,
 * and the state is in words beside it.
 */
const DOT_COLOR: Record<StatusTimelineState, string> = {
  done: "success.main",
  running: "info.main",
  failed: "error.main",
  warning: "warning.main",
  waiting: "text.secondary",
};

const DOT_ICON: Record<StatusTimelineState, ReactNode> = {
  done: <CheckRounded fontSize="inherit" />,
  running: <HourglassTopRounded fontSize="inherit" />,
  failed: <CloseRounded fontSize="inherit" />,
  warning: <PriorityHighRounded fontSize="inherit" />,
  waiting: null,
};

function StageDot({ state }: { state: StatusTimelineState }) {
  const waiting = state === "waiting";
  return (
    <Box
      aria-hidden
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flex: "none",
        width: 20,
        height: 20,
        borderRadius: "50%",
        boxSizing: "border-box",
        fontSize: 12,
        color: waiting ? DOT_COLOR[state] : "background.paper",
        bgcolor: waiting ? "transparent" : DOT_COLOR[state],
        border: waiting ? "2px solid" : undefined,
        borderColor: waiting ? DOT_COLOR[state] : undefined,
      }}
    >
      {DOT_ICON[state]}
    </Box>
  );
}

/**
 * **Stages as a timeline**: a dot per stage coloured and marked by its
 * state, joined by connectors, the stage's name with its state in words, and a
 * detail line. For a pipeline a reader follows while it runs. The vertical
 * layout is drawn with `Box`/`Stack` (no lab package); `horizontal` lays the
 * stages across with the same dots.
 */
function StatusTimeline({ items, stateLabels, ariaLabel, orientation = "vertical", testId }: StatusTimelineProps) {
  if (orientation === "horizontal") {
    return <HorizontalTimeline items={items} stateLabels={stateLabels} ariaLabel={ariaLabel} testId={testId} />;
  }
  return (
    <Box component="ul" aria-label={ariaLabel} data-testid={testId} sx={{ listStyle: "none", m: 0, p: 0 }}>
      {items.map((item, i) => (
        <Box component="li" key={item.id} data-testid={`${testId}-${item.id}`} data-state={item.state} sx={{ display: "flex", gap: 1.5, minHeight: 48 }}>
          <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <Box sx={{ py: 0.75, display: "flex" }}>
              <StageDot state={item.state} />
            </Box>
            {i < items.length - 1 && (
              <Box aria-hidden data-testid={`${testId}-${item.id}-connector`} sx={{ flex: 1, width: 2, minHeight: 8, bgcolor: "divider" }} />
            )}
          </Box>
          <Box sx={{ py: 0.5, pb: i < items.length - 1 ? 1.5 : 0.5 }}>
            <Typography variant="body2" component="p" sx={{ fontWeight: item.state === "running" ? 600 : 400 }}>
              {item.label}
              <Typography component="span" variant="body2" sx={{ color: "text.secondary" }}>
                {` — ${stateLabels[item.state]}`}
              </Typography>
            </Typography>
            {item.detail !== undefined && (
              <Typography variant="caption" component="p" sx={{ color: "text.secondary" }}>
                {item.detail}
              </Typography>
            )}
          </Box>
        </Box>
      ))}
    </Box>
  );
}

/** The stages across: a dot per stage on a line, the words centred under it. Logical layout, so it mirrors in RTL. */
function HorizontalTimeline({ items, stateLabels, ariaLabel, testId }: Omit<StatusTimelineProps, "orientation">) {
  const line = (done: boolean, hidden: boolean) => (
    <Box aria-hidden sx={{ flex: 1, height: 2, bgcolor: hidden ? "transparent" : done ? DOT_COLOR.done : "divider" }} />
  );
  return (
    <Box component="ul" aria-label={ariaLabel} data-testid={testId} sx={{ display: "flex", listStyle: "none", m: 0, p: 0, overflowX: "auto", pb: 0.5 }}>
      {items.map((item, i) => (
        <Box
          component="li"
          key={item.id}
          data-testid={`${testId}-${item.id}`}
          data-state={item.state}
          sx={{ flex: "1 1 0", minWidth: 96, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}
        >
          <Box sx={{ display: "flex", alignItems: "center", width: "100%", mb: 0.75 }}>
            {line(i > 0 && items[i - 1].state === "done", i === 0)}
            <StageDot state={item.state} />
            {line(item.state === "done", i === items.length - 1)}
          </Box>
          <Typography variant="body2" component="p" sx={{ fontWeight: item.state === "running" ? 700 : 600, px: 0.5, lineHeight: 1.3 }}>
            {item.label}
          </Typography>
          <Typography variant="caption" component="p" sx={{ color: "text.secondary", px: 0.5, lineHeight: 1.3 }}>
            {stateLabels[item.state]}
          </Typography>
          {item.detail !== undefined && (
            <Typography variant="caption" component="p" sx={{ color: "text.secondary", px: 0.5, lineHeight: 1.3 }}>
              {item.detail}
            </Typography>
          )}
        </Box>
      ))}
    </Box>
  );
}

export default StatusTimeline;
