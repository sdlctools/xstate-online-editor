import { useId } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";

import { SwitchField } from "../../../design-system/components/forms";
import { controlsOf, type ControlsInput } from "../playground-tabs/controlsModel";
import { groupEvents, hasInternal } from "./eventGroups";

/**
 * **Runtime v2's events in the controls**: in place of the tabbed Playground's flat row (`ControlsEvents`), a group
 * per namespace (`eventGroups.ts`) under its heading — `EVENTS.EXTERNAL`, `EVENTS.SIM`, `EVENTS.FACTS`, … — each button
 * enabled when `snapshot.can` says the actor would take it now. The events only machines send each other are
 * hidden behind the **Show internal events** switch (the page's state, so the sidebar and the rail's popover agree);
 * the switch shows when the actor has any. A namespace is code: its heading is written as is, left to right.
 */
export default function GroupedControlsEvents({
  controls,
  testId,
  showInternal,
  onShowInternal,
}: {
  controls: ControlsInput;
  testId: string;
  showInternal: boolean;
  onShowInternal: (show: boolean) => void;
}) {
  const { t } = useTranslation();
  const baseId = useId();
  const { session, events } = controls;
  const { eventOf } = controlsOf(controls);
  if (session === null) return null;
  const { groups, hidden } = groupEvents(events, { showInternal });
  // The un-namespaced group needs a heading only beside others.
  const headed = groups.length > 1 || groups.some((group) => group.namespace !== null);
  return (
    <Box>
      <Typography variant="caption" component="h3" sx={{ display: "block", color: "text.secondary", mb: 0.5 }}>
        {t("machines.playground.panel.events")}
      </Typography>
      {(hasInternal(events) || showInternal) && (
        <Box sx={{ mb: 0.75 }}>
          <SwitchField
            label={t("machines.runtimeV2.controls.showInternal")}
            checked={showInternal}
            onChange={onShowInternal}
            size="small"
            help={hidden > 0 ? t("machines.runtimeV2.controls.internalHidden", { count: hidden }) : undefined}
            testId={`${testId}-internal`}
          />
        </Box>
      )}
      {groups.length === 0 ? (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {t("machines.playground.panel.noEvents")}
        </Typography>
      ) : (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }} data-testid={testId}>
          {groups.map((group, index) => {
            const headingId = `${baseId}-${index}`;
            return (
              <Box
                key={group.namespace ?? ""}
                role="group"
                aria-labelledby={headed ? headingId : undefined}
                data-testid={`${testId}-group-${group.namespace ?? "other"}`}
              >
                {headed && (
                  <Typography
                    variant="caption"
                    component="h4"
                    id={headingId}
                    dir={group.namespace === null ? undefined : "ltr"}
                    sx={{ display: "block", fontFamily: group.namespace === null ? undefined : "fontFamilyMonospace", fontWeight: 600, mb: 0.5 }}
                  >
                    {group.namespace ?? t("machines.runtimeV2.controls.other")}
                  </Typography>
                )}
                <Box dir="ltr" sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
                  {group.events.map(({ type, text }) => (
                    <Button
                      key={type}
                      variant="outlined"
                      size="small"
                      disabled={!session.can(eventOf(type))}
                      onClick={() => session.send(eventOf(type))}
                      title={type}
                      sx={{ textTransform: "none", fontFamily: "fontFamilyMonospace", minWidth: 0, overflowWrap: "anywhere", textAlign: "start" }}
                    >
                      {text}
                    </Button>
                  ))}
                </Box>
              </Box>
            );
          })}
        </Box>
      )}
    </Box>
  );
}
