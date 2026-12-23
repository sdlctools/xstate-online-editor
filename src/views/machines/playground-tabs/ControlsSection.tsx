import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";

import { StateBadge } from "../../../design-system/components/feedback";
import { TextInputField } from "../../../design-system/components/forms";
import { valueText } from "../playground/chartModel";
import { controlsOf, type ControlsInput } from "./controlsModel";
import { BADGE } from "./status";

/**
 * The current state (monospace, left to right, wrapping in a narrow column) and the actor's status. In one line
 * (`nowrap`), the state is cut short with an ellipsis, the whole of it in its tooltip.
 */
function StateLine({ controls, nowrap = false }: { controls: ControlsInput; nowrap?: boolean }) {
  const { t } = useTranslation();
  const { snapshot, status } = controlsOf(controls);
  const text = snapshot === null ? t("machines.playground.panel.noState") : valueText(snapshot.value);
  return (
    <>
      <Box
        component="span"
        dir="ltr"
        title={nowrap && snapshot !== null ? text : undefined}
        sx={{
          fontFamily: "fontFamilyMonospace",
          fontSize: 13,
          minWidth: 0,
          ...(nowrap ? { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } : { display: "block", overflowWrap: "anywhere" }),
        }}
        data-testid="playground-tabs-state"
      >
        {text}
      </Box>
      <StateBadge state={BADGE[status]} label={t(`machines.playground.panel.status.${status}`)} variant="text" size="small" testId="playground-tabs-controls-status" />
    </>
  );
}

/** The state over the status, the top of the open section and of the rail's popover. */
export function ControlsState({ controls }: { controls: ControlsInput }) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 0.5, minWidth: 0 }}>
      <StateLine controls={controls} />
    </Box>
  );
}

/** The folded section's line: the state, the status, and how many events the actor would take now. */
export function ControlsSummary({ controls }: { controls: ControlsInput }) {
  const { t } = useTranslation();
  const { available } = controlsOf(controls);
  return (
    <Box sx={{ display: "flex", alignItems: "center", columnGap: 1, flexWrap: "wrap", minWidth: 0 }}>
      <StateLine controls={controls} nowrap />
      <Typography variant="body2" sx={{ color: "text.secondary", whiteSpace: "nowrap" }} data-testid="playground-tabs-controls-summary">
        {t("machines.playgroundTabs.controls.eventsCount", { count: available.length })}
      </Typography>
    </Box>
  );
}

/** A button per event the active states take, wrapping; each enabled when `snapshot.can` says the actor would take it now. */
export function ControlsEvents({ controls, testId }: { controls: ControlsInput; testId: string }) {
  const { t } = useTranslation();
  const { session, events } = controls;
  const { eventOf } = controlsOf(controls);
  if (session === null) return null;
  return (
    <Box>
      <Typography variant="caption" component="h3" sx={{ display: "block", color: "text.secondary", mb: 0.5 }}>
        {t("machines.playground.panel.events")}
      </Typography>
      {events.length === 0 ? (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {t("machines.playground.panel.noEvents")}
        </Typography>
      ) : (
        <Box dir="ltr" sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }} data-testid={testId}>
          {events.map((type) => (
            <Button
              key={type}
              variant="outlined"
              size="small"
              disabled={!session.can(eventOf(type))}
              onClick={() => session.send(eventOf(type))}
              sx={{ textTransform: "none", fontFamily: "fontFamilyMonospace", minWidth: 0 }}
            >
              {type}
            </Button>
          ))}
        </Box>
      )}
    </Box>
  );
}

/** Back (the last event undone: the rest replayed into a new actor) and Reset, on one row. */
export function ControlsHistory({ controls }: { controls: ControlsInput }) {
  const { t } = useTranslation();
  const { session, onReplace } = controls;
  if (session === null) return null;
  return (
    <Box sx={{ display: "flex", gap: 1 }}>
      <Button variant="outlined" size="small" disabled={session.eventsSent.length === 0} onClick={() => onReplace(session.back())}>
        {t("machines.playground.panel.back")}
      </Button>
      <Button variant="outlined" size="small" onClick={() => onReplace(session.reset())}>
        {t("machines.playground.panel.reset")}
      </Button>
    </Box>
  );
}

/** Draws the events part of the controls in place of `ControlsEvents` (Runtime v2 groups them); `testId` is the one `ControlsEvents` would take. */
export type RenderEvents = (testId: string) => ReactNode;
/** Draws what the machine is started with (Runtime v2's Start with…), under the state; `testId` its own. */
export type RenderStart = (testId: string) => ReactNode;

/**
 * **The controls**, laid out for the sidebar's narrow column: the state and the actor's status at the top, a button
 * per event (wrapping), the JSON payload for the next event (full width, a few lines), Back and Reset on one row.
 * Its frame — the heading and the fold — is the sidebar's (`PlaygroundSidebar`). A page may draw the events its own
 * way (`renderEvents`); without it they are `ControlsEvents`. It may draw what the machine starts with, too
 * (`renderStart`), between the state and the events.
 */
export default function ControlsSection({ controls, renderEvents, renderStart }: { controls: ControlsInput; renderEvents?: RenderEvents; renderStart?: RenderStart }) {
  const { t } = useTranslation();
  const { payload } = controlsOf(controls);
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0 }} data-testid="playground-tabs-controls-body">
      <ControlsState controls={controls} />
      {renderStart?.("playground-tabs-start")}
      {controls.session !== null && (
        <>
          {renderEvents === undefined ? <ControlsEvents controls={controls} testId="playground-tabs-events" /> : renderEvents("playground-tabs-events")}
          <TextInputField
            label={t("machines.playground.panel.payload")}
            value={controls.payloadText}
            onChange={controls.onPayloadText}
            monospace
            multiline
            rows={3}
            dir="ltr"
            error={payload === null}
            helperText={payload === null ? t("machines.playground.panel.payloadInvalid") : t("machines.playground.panel.payloadHint")}
            testId="playground-tabs-payload"
          />
          <ControlsHistory controls={controls} />
        </>
      )}
    </Box>
  );
}
