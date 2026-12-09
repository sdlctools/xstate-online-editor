import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Step from "@mui/material/Step";
import StepLabel from "@mui/material/StepLabel";
import Stepper from "@mui/material/Stepper";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";

import { visuallyHidden, type VisibleLabel } from "../../a11y";

/** One step: its name, maybe a word under it ("Optional"), and whether it went wrong. */
export type FormStep = { id: string; label: VisibleLabel; note?: ReactNode; error?: boolean };

export type FormStepsProps = {
  steps: readonly FormStep[];
  /** The step the reader is on (its index); the ones before it are done. */
  active: number;
  /** The list's accessible name ("Steps"). */
  ariaLabel: string;
  /** The word a screen reader hears after a step done ("done"); the step the reader is on says so itself (`aria-current`). */
  doneLabel: string;
  /** The list's test id; a step `<testId>-step-<id>`. */
  testId: string;
};

/**
 * **Where a form of several steps is: the steps in a row, those done ticked,
 * the one on lit** — a wizard's header (Details — Members — Review over the
 * form, a line between the steps); on a narrow window the words go under the
 * dots. An ordered list, the step the reader is on `aria-current="step"`, each
 * step done followed by a hidden word ("done").
 */
function FormSteps({ steps, active, ariaLabel, doneLabel, testId }: FormStepsProps) {
  const theme = useTheme();
  const narrow = useMediaQuery(theme.breakpoints.down("md"));
  return (
    <Stepper
      component="ol"
      aria-label={ariaLabel}
      activeStep={active}
      alternativeLabel={narrow}
      data-testid={testId}
      sx={{ m: 0, p: 0, width: "100%", "& > li": { listStyle: "none" } }}
    >
      {steps.map((step, index) => (
        <Step key={step.id} component="li" aria-current={index === active ? "step" : undefined} data-testid={`${testId}-step-${step.id}`}>
          <StepLabel
            error={step.error}
            optional={step.note === undefined ? undefined : <Typography variant="caption">{step.note}</Typography>}
          >
            {step.label}
            {index < active ? (
              <Box component="span" sx={visuallyHidden}>
                {` (${doneLabel})`}
              </Box>
            ) : null}
          </StepLabel>
        </Step>
      ))}
    </Stepper>
  );
}

export default FormSteps;
