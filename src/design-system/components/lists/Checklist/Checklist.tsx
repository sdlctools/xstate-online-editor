import { useId, useState, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";

import type { VisibleLabel } from "../../a11y";
import { STATE_ICON, STATE_PALETTE, StateBadge, type StateBadgeState } from "../../feedback";
import { linkProps, type LinkTarget } from "../../link";

/** What a step offers the reader: a link to where they act, or a button that acts. */
export type ChecklistAction = { label: VisibleLabel; link: LinkTarget; onClick?: undefined } | { label: VisibleLabel; onClick: () => void; link?: undefined };

/** One step: its words, its state (as `StateBadge` draws it) and the state's word, a line on what it means now, an action. */
export type ChecklistStep = {
  id: string;
  title: VisibleLabel;
  state: StateBadgeState;
  /** The state's word ("Done", "To do"). */
  stateLabel: string;
  /** A line under the title: what the step means now, what is left to do. */
  detail?: ReactNode;
  /** Shown under the detail — the host gives one only where the reader has something to do. */
  action?: ChecklistAction;
};

export type ChecklistProps = {
  steps: readonly ChecklistStep[];
  /** The summary line's words, from the finished steps and all of them ("3 of 5 done", "All set"). */
  summary: (finished: number, total: number) => VisibleLabel;
  /** Whether a step counts as finished. Absent, a `done` one does. */
  isFinished?: (step: ChecklistStep) => boolean;
  /** The list's accessible name ("Steps"). */
  ariaLabel: string;
  /** The steps' titles' heading level (default 3). */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  /**
   * Once every step is finished, the summary stands alone and the steps fold
   * behind a button with these words, so what comes after is in view. Absent,
   * the steps always show.
   */
  foldWhenFinished?: { showLabel: string; hideLabel: string };
  /** The root; `-summary`, `-toggle`, `-list`, each step `-<id>` with `-<id>-state` and `-<id>-action`. */
  testId: string;
};

const finishedByDefault = (step: ChecklistStep) => step.state === "done";

/**
 * **A checklist of steps**: a summary line ("3 of 5 done", a live
 * `status`), then the steps in order, each with its state (`StateBadge` —
 * the states' one palette and icons), a line saying what it means now and,
 * where the host gives one, an action (a link or a button). Once all are
 * finished the steps can fold behind a Show button (`foldWhenFinished`). Its
 * words are the host's: it knows no step.
 */
function Checklist({ steps, summary, isFinished = finishedByDefault, ariaLabel, headingLevel = 3, foldWhenFinished, testId }: ChecklistProps) {
  const listId = useId();
  const [shown, setShown] = useState(false);
  const finished = steps.filter(isFinished).length;
  const complete = steps.length > 0 && finished === steps.length;
  const foldable = complete && foldWhenFinished !== undefined;
  const folded = foldable && !shown;
  const SummaryIcon = STATE_ICON[complete ? "done" : "idle"];
  return (
    <Box data-testid={testId} sx={{ display: "grid", gap: 1.5 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
        <SummaryIcon fontSize="small" aria-hidden sx={{ color: STATE_PALETTE[complete ? "done" : "idle"] }} />
        <Typography variant="subtitle2" component="p" role="status" data-testid={`${testId}-summary`} sx={{ flexGrow: 1 }}>
          {summary(finished, steps.length)}
        </Typography>
        {foldable && (
          <Button
            size="small"
            onClick={() => setShown(!shown)}
            aria-expanded={shown}
            aria-controls={shown ? listId : undefined}
            data-testid={`${testId}-toggle`}
          >
            {shown ? foldWhenFinished.hideLabel : foldWhenFinished.showLabel}
          </Button>
        )}
      </Box>
      {!folded && (
        <Box
          component="ol"
          id={listId}
          aria-label={ariaLabel}
          data-testid={`${testId}-list`}
          sx={{ m: 0, p: 0, listStyle: "none", display: "grid", gap: 1.5 }}
        >
          {steps.map((step, index) => (
            <Box
              component="li"
              key={step.id}
              data-testid={`${testId}-${step.id}`}
              data-state={step.state}
              sx={{
                border: 1,
                borderColor: "divider",
                borderRadius: 1,
                p: 1.5,
                display: "grid",
                gridTemplateColumns: "auto minmax(0, 1fr)",
                columnGap: 1.5,
                alignItems: "start",
              }}
            >
              {/* The list numbers its items for a screen reader already. */}
              <Typography variant="body2" aria-hidden sx={{ color: "text.secondary", fontWeight: 600, pt: 0.25 }}>
                {index + 1}
              </Typography>
              <Box sx={{ display: "grid", gap: 0.5, minWidth: 0 }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                  <Typography variant="subtitle2" component={`h${headingLevel}`} dir="auto" sx={{ flexGrow: 1, overflowWrap: "anywhere" }}>
                    {step.title}
                  </Typography>
                  <StateBadge state={step.state} label={step.stateLabel} size="small" testId={`${testId}-${step.id}-state`} />
                </Box>
                {step.detail !== undefined && (
                  <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    {step.detail}
                  </Typography>
                )}
                {step.action !== undefined && (
                  <Box>
                    <Button
                      size="small"
                      onClick={step.action.onClick}
                      {...linkProps(step.action.link)}
                      data-testid={`${testId}-${step.id}-action`}
                    >
                      {step.action.label}
                    </Button>
                  </Box>
                )}
              </Box>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}

export default Checklist;
