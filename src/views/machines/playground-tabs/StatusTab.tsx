import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";

import { InlineAlert, StateBadge } from "../../../design-system/components/feedback";
import { valueText } from "../playground/chartModel";
import type { PlaygroundSession } from "../playground/session";
import { BADGE, statusWord, type StatusWord } from "./status";

/**
 * **The Status tab**: the actor's state value (its name, or JSON for a nested or parallel one) and its status, the
 * error it stopped on if any, the numbered event log (`init → …` first) and its child actors with their status.
 */
export default function StatusTab({ session }: { session: PlaygroundSession }) {
  const { t } = useTranslation();
  const snapshot = session.snapshot;
  const status: StatusWord = snapshot?.status ?? "stopped";
  const children = session.children();

  return (
    <Stack spacing={2.5} sx={{ p: 2, maxWidth: 960 }}>
      <Box component="dl" sx={{ display: "grid", gridTemplateColumns: "max-content 1fr", columnGap: 3, rowGap: 1, m: 0, alignItems: "center" }}>
        <Typography component="dt" variant="body2" sx={{ color: "text.secondary" }}>
          {t("machines.playgroundTabs.status.state")}
        </Typography>
        <Box component="dd" sx={{ m: 0 }}>
          <Box component="span" dir="ltr" sx={{ fontFamily: "fontFamilyMonospace", overflowWrap: "anywhere" }} data-testid="playground-tabs-status-value">
            {snapshot === null ? t("machines.playground.panel.noState") : valueText(snapshot.value)}
          </Box>
        </Box>
        <Typography component="dt" variant="body2" sx={{ color: "text.secondary" }}>
          {t("machines.playgroundTabs.status.status")}
        </Typography>
        <Box component="dd" sx={{ m: 0 }}>
          <StateBadge state={BADGE[status]} label={t(`machines.playground.panel.status.${status}`)} testId="playground-tabs-status" />
        </Box>
      </Box>
      {status === "error" && (
        <InlineAlert severity="error" title={t("machines.playground.panel.error")} dense testId="playground-tabs-actor-error">
          <Box component="span" dir="auto">
            {snapshot?.error instanceof Error ? snapshot.error.message : String(snapshot?.error)}
          </Box>
        </InlineAlert>
      )}
      {session.startError !== null && (
        <InlineAlert severity="error" title={t("machines.playground.panel.snapshot.restoreFailed")} dense testId="playground-tabs-start-error">
          <Box component="span" dir="auto">
            {session.startError}
          </Box>
        </InlineAlert>
      )}
      <Box>
        <Typography variant="subtitle2" component="h2" id="playground-tabs-log-heading" sx={{ mb: 0.5 }}>
          {t("machines.playground.panel.log")}
        </Typography>
        <Box
          component="ol"
          // Machine text: numbered and read left to right whatever the language.
          dir="ltr"
          aria-labelledby="playground-tabs-log-heading"
          sx={{ m: 0, paddingInlineStart: 4, fontFamily: "fontFamilyMonospace", fontSize: 13, "& li": { py: 0.25 } }}
        >
          {session.entries.map((entry) => (
            <li key={entry.n}>
              {entry.event} → {entry.value === null ? entry.status : valueText(entry.value)}
            </li>
          ))}
        </Box>
      </Box>
      <Box>
        <Typography variant="subtitle2" component="h2" id="playground-tabs-children-heading" sx={{ mb: 0.5 }}>
          {t("machines.playground.panel.children")}
        </Typography>
        {children.length === 0 ? (
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {t("machines.playground.panel.noChildren")}
          </Typography>
        ) : (
          <Box component="ul" aria-labelledby="playground-tabs-children-heading" sx={{ listStyle: "none", m: 0, p: 0 }}>
            {children.map((child) => (
              <Box component="li" key={child.id} sx={{ display: "flex", alignItems: "center", gap: 2, py: 0.5 }}>
                <Box component="span" dir="ltr" sx={{ fontFamily: "fontFamilyMonospace", fontSize: 13 }}>
                  {child.id} ({child.src})
                </Box>
                <StateBadge
                  state={BADGE[statusWord(child.status)]}
                  label={t(`machines.playground.panel.status.${statusWord(child.status)}`)}
                  variant="text"
                  testId={`playground-tabs-child-${child.id}`}
                />
              </Box>
            ))}
          </Box>
        )}
      </Box>
    </Stack>
  );
}
