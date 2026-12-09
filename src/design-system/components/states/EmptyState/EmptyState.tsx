import type { ReactNode } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

export type EmptyStateProps = {
  /** "No saved reports yet." */
  children: ReactNode;
  /** A large icon above the words. */
  icon?: ReactNode;
  /** A way out of the emptiness — a button ("New report"). */
  action?: ReactNode;
  /**
   * `muted` (the default): the words centred and quiet. `notice`: the words
   * in a small warning-coloured note, the icon at its start and the action at
   * its end, announced politely — an empty tab of settings.
   */
  tone?: "muted" | "notice";
  /** Fill the pane it is in, the words in its middle (an empty tab), rather than a band of room. */
  fill?: boolean;
  testId: string;
};

/**
 * **An empty list**: the words centred, muted, with room around
 * them (`py: 4`) — the look every list already agreed on — and optionally an
 * icon above and an action below. `tone="notice"` and `fill` are for an
 * empty tab ("No settings found…"): a small warning note in
 * the middle of the pane.
 */
function EmptyState({ children, icon, action, tone = "muted", fill = false, testId }: EmptyStateProps) {
  const frame = { py: 4, px: 2, display: "grid", justifyItems: "center", alignContent: "center", gap: 1.5, textAlign: "center", ...(fill && { height: "100%", minHeight: 160 }) } as const;
  if (tone === "notice") {
    return (
      <Box data-testid={testId} sx={frame}>
        <Alert severity="warning" role="status" icon={icon} action={action} sx={{ alignItems: "center", textAlign: "start" }}>
          {children}
        </Alert>
      </Box>
    );
  }
  return (
    <Box data-testid={testId} sx={frame}>
      {icon !== undefined && (
        <Box aria-hidden="true" sx={{ color: "text.disabled", display: "flex", "& svg": { fontSize: 40 } }}>
          {icon}
        </Box>
      )}
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        {children}
      </Typography>
      {action}
    </Box>
  );
}

export default EmptyState;
