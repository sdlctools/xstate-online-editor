import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";

import { CodeBlock } from "../../../design-system/components/content";
import { InlineAlert, StateBadge, useSnackbar } from "../../../design-system/components/feedback";
import { TextInputField } from "../../../design-system/components/forms";
import { InspectorPanel } from "../../../design-system/patterns/layout";
import { valueText } from "./chartModel";
import { parsePayload, type PlaygroundSession } from "./session";

/** Where a saved snapshot is kept (one, for whatever machine is in the editor). */
export const SNAPSHOT_STORAGE_KEY = "app.machines.playground.snapshot";

type StatusWord = "active" | "done" | "error" | "stopped";
/** An actor's status as the design system's state badge shows it. */
const BADGE = { active: "running", done: "done", error: "failed", stopped: "cancelled" } as const;
const statusWord = (status: string): StatusWord => (status in BADGE ? (status as StatusWord) : "active");

function readSaved(): unknown {
  try {
    const raw = localStorage.getItem(SNAPSHOT_STORAGE_KEY);
    return raw === null ? undefined : (JSON.parse(raw) as unknown);
  } catch {
    return undefined;
  }
}

const json = (value: unknown) => JSON.stringify(value, null, 2) ?? "undefined";

/**
 * **The simulation panel**, after Stately's Simulate mode: the current state (its name, or JSON for a nested or
 * parallel one) and the actor's status in the header; then three tabs —
 * - *Simulate*: a button per event the active states take (enabled when `snapshot.can` says the actor would take
 *   it now), a JSON payload for the next event, Back (the same events less the last, replayed) and Reset, and the
 *   numbered event log (`init → …` first);
 * - *Context*: the context as JSON, and the child actors (invoked or spawned) with their status;
 * - *Snapshot*: the persisted snapshot — Save (to `localStorage`), Restore (a new actor from it), Copy as JSON —
 *   the backend's question in miniature: what must be stored for the machine to survive a restart.
 */
export default function SimulationPanel({
  session,
  events,
  payloads,
  onSend,
  onReplace,
  onClose,
}: {
  session: PlaygroundSession;
  /** The events the active states take, in order. */
  events: readonly string[];
  /** The module's sample payload per event type. */
  payloads: Record<string, Record<string, unknown>>;
  onSend: (event: { type: string } & Record<string, unknown>) => void;
  /** Back, Reset and Restore hand over a new session. */
  onReplace: (next: PlaygroundSession) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { show } = useSnackbar();
  const [payloadText, setPayloadText] = useState("");
  const [saved, setSaved] = useState<unknown>(readSaved);
  const snapshot = session.snapshot;
  const status: StatusWord = snapshot?.status ?? "stopped";
  const payload = parsePayload(payloadText);
  const eventOf = (type: string) => ({ type, ...(payloadText.trim() === "" ? (payloads[type] ?? {}) : (payload ?? {})) });

  const save = () => {
    const persisted = session.persisted();
    try {
      localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(persisted));
    } catch {
      // Storage unavailable: the snapshot is still held for this visit.
    }
    setSaved(persisted);
    show({ message: t("machines.playground.panel.snapshot.savedToast"), severity: "success" });
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(json(session.persisted()));
      show({ message: t("machines.playground.panel.snapshot.copied"), severity: "success" });
    } catch {
      show({ message: t("machines.playground.panel.snapshot.copyFailed"), severity: "error" });
    }
  };

  const savedValue = (saved as { value?: unknown } | undefined)?.value;
  const children = session.children();

  const simulate = (
    <Stack spacing={2}>
      <Box>
        <Typography variant="subtitle2" component="h3" sx={{ mb: 1 }}>
          {t("machines.playground.panel.events")}
        </Typography>
        {events.length === 0 ? (
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {t("machines.playground.panel.noEvents")}
          </Typography>
        ) : (
          <Box dir="ltr" sx={{ display: "flex", flexWrap: "wrap", gap: 1 }} data-testid="playground-events">
            {events.map((type) => (
              <Button
                key={type}
                variant="outlined"
                size="small"
                disabled={!session.can(eventOf(type))}
                onClick={() => onSend(eventOf(type))}
                sx={{ textTransform: "none", fontFamily: "fontFamilyMonospace" }}
              >
                {type}
              </Button>
            ))}
          </Box>
        )}
      </Box>
      <TextInputField
        label={t("machines.playground.panel.payload")}
        value={payloadText}
        onChange={setPayloadText}
        multiline
        rows={3}
        monospace
        dir="ltr"
        error={payload === null}
        helperText={payload === null ? t("machines.playground.panel.payloadInvalid") : t("machines.playground.panel.payloadHint")}
        testId="playground-payload"
      />
      <Stack direction="row" spacing={1}>
        <Button variant="outlined" size="small" disabled={session.eventsSent.length === 0} onClick={() => onReplace(session.back())}>
          {t("machines.playground.panel.back")}
        </Button>
        <Button variant="outlined" size="small" onClick={() => onReplace(session.reset())}>
          {t("machines.playground.panel.reset")}
        </Button>
      </Stack>
      {status === "error" && (
        <InlineAlert severity="error" title={t("machines.playground.panel.error")} dense testId="playground-actor-error">
          <Box component="span" dir="auto">
            {snapshot?.error instanceof Error ? snapshot.error.message : String(snapshot?.error)}
          </Box>
        </InlineAlert>
      )}
      <Box>
        <Typography variant="subtitle2" component="h3" id="playground-log-heading" sx={{ mb: 0.5 }}>
          {t("machines.playground.panel.log")}
        </Typography>
        <Box
          component="ol"
          // Machine text: numbered and read left to right whatever the language.
          dir="ltr"
          aria-labelledby="playground-log-heading"
          sx={{ m: 0, paddingInlineStart: 4, fontFamily: "fontFamilyMonospace", fontSize: 13, "& li": { py: 0.25 } }}
        >
          {session.entries.map((entry) => (
            <li key={entry.n}>
              {entry.event} → {entry.value === null ? entry.status : valueText(entry.value)}
            </li>
          ))}
        </Box>
      </Box>
    </Stack>
  );

  const context = (
    <Stack spacing={2}>
      <CodeBlock language="json" label={t("machines.playground.panel.contextLabel")} testId="playground-context">
        {json(snapshot?.context)}
      </CodeBlock>
      <Box>
        <Typography variant="subtitle2" component="h3" id="playground-children-heading" sx={{ mb: 0.5 }}>
          {t("machines.playground.panel.children")}
        </Typography>
        {children.length === 0 ? (
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {t("machines.playground.panel.noChildren")}
          </Typography>
        ) : (
          <Box component="ul" aria-labelledby="playground-children-heading" sx={{ listStyle: "none", m: 0, p: 0 }}>
            {children.map((child) => (
              <Box component="li" key={child.id} sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.5 }}>
                <Box component="span" dir="ltr" sx={{ fontFamily: "fontFamilyMonospace", fontSize: 13, flex: 1 }}>
                  {child.id} ({child.src})
                </Box>
                <StateBadge
                  state={BADGE[statusWord(child.status)]}
                  label={t(`machines.playground.panel.status.${statusWord(child.status)}`)}
                  variant="text"
                  testId={`playground-child-${child.id}`}
                />
              </Box>
            ))}
          </Box>
        )}
      </Box>
    </Stack>
  );

  const persistence = (
    <Stack spacing={2}>
      <Typography variant="body2">{t("machines.playground.panel.snapshot.intro")}</Typography>
      <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap" }}>
        <Button variant="contained" size="small" onClick={save} disabled={snapshot === null}>
          {t("machines.playground.panel.snapshot.save")}
        </Button>
        <Button variant="outlined" size="small" disabled={saved === undefined} onClick={() => onReplace(session.restore(saved))}>
          {t("machines.playground.panel.snapshot.restore")}
        </Button>
        <Button variant="outlined" size="small" onClick={() => void copy()} disabled={snapshot === null}>
          {t("machines.playground.panel.snapshot.copy")}
        </Button>
      </Stack>
      <Typography variant="body2" sx={{ color: "text.secondary" }} data-testid="playground-saved">
        {saved === undefined ? (
          t("machines.playground.panel.snapshot.none")
        ) : (
          <>
            {t("machines.playground.panel.snapshot.saved")}{" "}
            <Box component="span" dir="ltr" sx={{ fontFamily: "fontFamilyMonospace" }}>
              {savedValue === undefined ? "?" : valueText(savedValue as never)}
            </Box>
          </>
        )}
      </Typography>
      {session.startError !== null && (
        <InlineAlert severity="error" title={t("machines.playground.panel.snapshot.restoreFailed")} dense testId="playground-restore-error">
          <Box component="span" dir="auto">
            {session.startError}
          </Box>
        </InlineAlert>
      )}
      <CodeBlock language="json" label={t("machines.playground.panel.snapshot.current")} testId="playground-snapshot">
        {json(session.persisted())}
      </CodeBlock>
    </Stack>
  );

  return (
    <InspectorPanel
      title={
        <Box component="span" dir="ltr" sx={{ fontFamily: "fontFamilyMonospace" }} data-testid="playground-state">
          {snapshot === null ? t("machines.playground.panel.noState") : valueText(snapshot.value)}
        </Box>
      }
      subtitle={t("machines.playground.panel.currentState")}
      headerEnd={<StateBadge state={BADGE[status]} label={t(`machines.playground.panel.status.${status}`)} testId="playground-status" />}
      tabs={[
        { id: "simulate", label: t("machines.playground.panel.tabs.simulate"), content: simulate },
        { id: "context", label: t("machines.playground.panel.tabs.context"), content: context },
        { id: "snapshot", label: t("machines.playground.panel.tabs.snapshot"), content: persistence },
      ]}
      onClose={onClose}
      closeLabel={t("machines.playground.panel.hide")}
      ariaLabel={t("machines.playground.panel.label")}
      tabsLabel={t("machines.playground.panel.tabsLabel")}
      testId="playground-panel"
    />
  );
}
