import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";

import { CodeBlock } from "../../../design-system/components/content";
import { InlineAlert, useSnackbar } from "../../../design-system/components/feedback";
import { valueText } from "../playground/chartModel";
import type { PlaygroundSession } from "../playground/session";
import { json } from "./status";
import { storeSaved } from "./storage";

/**
 * **The Snapshot tab**: the persisted snapshot — Save (to `localStorage`, the Playground's key: one saved snapshot
 * for both pages), Restore (a new session from it), Copy as JSON — what was saved, and the current one in full.
 * The saved snapshot is the page's (`saved`), so it outlives a switch of tab. A page with keys of its own passes
 * its `store` (Runtime v1's).
 */
export default function SnapshotTab({
  session,
  saved,
  onSaved,
  onReplace,
  store = storeSaved,
}: {
  session: PlaygroundSession;
  /** The saved snapshot, `undefined` when none is. */
  saved: unknown;
  onSaved: (snapshot: unknown) => void;
  /** Restore hands over a new session. */
  onReplace: (next: PlaygroundSession) => void;
  /** Where Save puts the snapshot: the Playground's key unless given. */
  store?: (snapshot: unknown) => void;
}) {
  const { t } = useTranslation();
  const { show } = useSnackbar();
  const snapshot = session.snapshot;
  const savedValue = (saved as { value?: unknown } | undefined)?.value;

  const save = () => {
    const persisted = session.persisted();
    store(persisted);
    onSaved(persisted);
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

  return (
    <Stack spacing={2} sx={{ p: 2, maxWidth: 960 }}>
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
      <Typography variant="body2" sx={{ color: "text.secondary" }} data-testid="playground-tabs-saved">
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
        <InlineAlert severity="error" title={t("machines.playground.panel.snapshot.restoreFailed")} dense testId="playground-tabs-restore-error">
          <Box component="span" dir="auto">
            {session.startError}
          </Box>
        </InlineAlert>
      )}
      <CodeBlock language="json" label={t("machines.playground.panel.snapshot.current")} testId="playground-tabs-snapshot">
        {json(session.persisted())}
      </CodeBlock>
    </Stack>
  );
}
