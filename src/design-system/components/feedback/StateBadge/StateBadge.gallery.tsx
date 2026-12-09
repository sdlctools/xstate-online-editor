import Stack from "@mui/material/Stack";

import type { GalleryModule } from "../../../gallery/types";
import StateBadge from "./StateBadge";
import type { StateBadgeState } from "./states";

const STATES: { state: StateBadgeState; label: string; he: string }[] = [
  { state: "done", label: "Done", he: "הושלם" },
  { state: "running", label: "Running", he: "פועל" },
  { state: "failed", label: "Failed", he: "נכשל" },
  { state: "waiting", label: "Waiting", he: "ממתין" },
  { state: "cancelled", label: "Cancelled", he: "בוטל" },
  { state: "idle", label: "Idle", he: "לא התחיל" },
];

const row = { flexWrap: "wrap", gap: 1, alignItems: "center" } as const;

const gallery: GalleryModule = {
  section: "feedback",
  title: "StateBadge",
  demos: [
    {
      name: "Every state, as chips",
      render: () => (
        <Stack direction="row" sx={row}>
          {STATES.map(({ state, label }) => (
            <StateBadge key={state} state={state} label={label} testId={`gallery-state-${state}`} />
          ))}
        </Stack>
      ),
    },
    {
      name: "Every state, as text — Hebrew words",
      render: () => (
        <Stack direction="row" sx={{ ...row, gap: 2 }}>
          {STATES.map(({ state, he }) => (
            <StateBadge key={state} state={state} label={he} variant="text" testId={`gallery-state-text-${state}`} />
          ))}
        </Stack>
      ),
    },
    {
      name: "Icons only — each named by its word (hover for the tooltip)",
      render: () => (
        <Stack direction="row" sx={row}>
          {STATES.map(({ state, label }) => (
            <StateBadge key={state} state={state} label={label} variant="icon" testId={`gallery-state-icon-${state}`} />
          ))}
        </Stack>
      ),
    },
    {
      name: "Medium",
      render: () => (
        <Stack direction="row" sx={row}>
          <StateBadge state="waiting" label="Waiting" size="medium" testId="gallery-state-medium" />
          <StateBadge state="running" label="Running" size="medium" variant="text" testId="gallery-state-medium-text" />
        </Stack>
      ),
    },
  ],
};

export default gallery;
