import ExpandLessRoundedIcon from "@mui/icons-material/ExpandLessRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";

import { StateBadge } from "../../../design-system/components/feedback";
import { TextInputField } from "../../../design-system/components/forms";
import { IconAction } from "../../../design-system/components/toolbars";
import { valueText } from "../playground/chartModel";
import { parsePayload, type PlaygroundSession } from "../playground/session";
import { BADGE, type StatusWord } from "./status";

/**
 * **The controls**, a bar under the tabs' strip, there whichever tab is open: its heading, the current state and
 * the actor's status on the first line, the collapse button at its end; open, a button per event the active states
 * take (enabled when `snapshot.can` says the actor would take it now), the JSON payload for the next event, Back and
 * Reset. Collapsed, only the first line stays, the number of events the actor can take now in place of the buttons.
 */
export default function ControlsBar({
  session,
  events,
  payloads,
  payloadText,
  onPayloadText,
  onReplace,
  open,
  onToggle,
}: {
  session: PlaygroundSession | null;
  /** The events the active states take, in order. */
  events: readonly string[];
  /** The module's sample payload per event type. */
  payloads: Record<string, Record<string, unknown>>;
  payloadText: string;
  onPayloadText: (text: string) => void;
  /** Back and Reset hand over a new session. */
  onReplace: (next: PlaygroundSession) => void;
  open: boolean;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  const snapshot = session?.snapshot ?? null;
  const status: StatusWord = snapshot?.status ?? "stopped";
  const payload = parsePayload(payloadText);
  const eventOf = (type: string) => ({ type, ...(payloadText.trim() === "" ? (payloads[type] ?? {}) : (payload ?? {})) });
  const available = session === null ? [] : events.filter((type) => session.can(eventOf(type)));

  return (
    <Box
      component="section"
      aria-labelledby="playground-tabs-controls-heading"
      data-testid="playground-tabs-controls"
      sx={{ flexShrink: 0, borderBottom: 1, borderColor: "divider", bgcolor: "background.sunken", px: 1.5, py: 0.75 }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, minHeight: 36, minWidth: 0 }}>
        <Typography variant="subtitle2" component="h2" id="playground-tabs-controls-heading" sx={{ flexShrink: 0 }}>
          {t("machines.playgroundTabs.controls.label")}
        </Typography>
        <Box
          component="span"
          dir="ltr"
          title={snapshot === null ? undefined : valueText(snapshot.value)}
          sx={{ fontFamily: "fontFamilyMonospace", fontSize: 13, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
          data-testid="playground-tabs-state"
        >
          {snapshot === null ? t("machines.playground.panel.noState") : valueText(snapshot.value)}
        </Box>
        <StateBadge
          state={BADGE[status]}
          label={t(`machines.playground.panel.status.${status}`)}
          variant="text"
          size="small"
          testId="playground-tabs-controls-status"
        />
        {!open && (
          <Typography variant="body2" sx={{ color: "text.secondary", whiteSpace: "nowrap" }} data-testid="playground-tabs-controls-summary">
            {t("machines.playgroundTabs.controls.eventsCount", { count: available.length })}
          </Typography>
        )}
        <Box sx={{ flex: 1 }} />
        <IconAction
          label={open ? t("machines.playgroundTabs.controls.collapse") : t("machines.playgroundTabs.controls.expand")}
          expanded={open}
          onClick={onToggle}
          testId="playground-tabs-controls-toggle"
        >
          {open ? <ExpandLessRoundedIcon fontSize="small" /> : <ExpandMoreRoundedIcon fontSize="small" />}
        </IconAction>
      </Box>
      {open && session !== null && (
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: 1.5, pt: 1, pb: 0.5 }} data-testid="playground-tabs-controls-body">
          <Box sx={{ flex: "1 1 280px", minWidth: 0 }}>
            <Typography variant="caption" component="h3" sx={{ display: "block", color: "text.secondary", mb: 0.5 }}>
              {t("machines.playground.panel.events")}
            </Typography>
            {events.length === 0 ? (
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {t("machines.playground.panel.noEvents")}
              </Typography>
            ) : (
              <Box dir="ltr" sx={{ display: "flex", flexWrap: "wrap", gap: 1 }} data-testid="playground-tabs-events">
                {events.map((type) => (
                  <Button
                    key={type}
                    variant="outlined"
                    size="small"
                    disabled={!session.can(eventOf(type))}
                    onClick={() => session.send(eventOf(type))}
                    sx={{ textTransform: "none", fontFamily: "fontFamilyMonospace" }}
                  >
                    {type}
                  </Button>
                ))}
              </Box>
            )}
          </Box>
          <Box sx={{ flex: "1 1 280px", minWidth: 0 }}>
            <TextInputField
              label={t("machines.playground.panel.payload")}
              value={payloadText}
              onChange={onPayloadText}
              monospace
              dir="ltr"
              error={payload === null}
              helperText={payload === null ? t("machines.playground.panel.payloadInvalid") : t("machines.playground.panel.payloadHint")}
              testId="playground-tabs-payload"
            />
          </Box>
          <Box sx={{ display: "flex", gap: 1, pt: 2.5 }}>
            <Button variant="outlined" size="small" disabled={session.eventsSent.length === 0} onClick={() => onReplace(session.back())}>
              {t("machines.playground.panel.back")}
            </Button>
            <Button variant="outlined" size="small" onClick={() => onReplace(session.reset())}>
              {t("machines.playground.panel.reset")}
            </Button>
          </Box>
        </Box>
      )}
    </Box>
  );
}
