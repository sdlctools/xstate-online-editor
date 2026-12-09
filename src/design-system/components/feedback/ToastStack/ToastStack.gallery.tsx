import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

import type { GalleryModule } from "../../../gallery/types";
import WithState from "../../../gallery/WithState";
import ToastStack, { type ToastItem, type ToastSeverity } from "./ToastStack";

const SEVERITIES: { severity: ToastSeverity; label: string }[] = [
  { severity: "info", label: "Info" },
  { severity: "success", label: "Success" },
  { severity: "warning", label: "Warning" },
  { severity: "error", label: "Error" },
];

const toast = (n: number, duration: number | null, hebrew: boolean): ToastItem => {
  const { severity, label } = SEVERITIES[n % SEVERITIES.length];
  return {
    key: `t${n}`,
    severity,
    severityLabel: label,
    duration,
    content: hebrew ? (
      <Stack sx={{ gap: 0.5 }}>
        <Typography variant="subtitle2">{`הודעה ${n}`}</Typography>
        <Typography variant="body2">הייבוא הסתיים; 24 רשומות נוספו.</Typography>
      </Stack>
    ) : (
      <Stack sx={{ gap: 0.5 }}>
        <Typography variant="subtitle2">{`Toast ${n}`}</Typography>
        <Typography variant="body2">{`Severity: ${severity}. Hover or focus it to hold its timer.`}</Typography>
      </Stack>
    ),
  };
};

const demo =
  (duration: number | null, hebrew = false) =>
  () => (
    <WithState initial={{ items: [] as ToastItem[], next: 1 }}>
      {({ items, next }, set) => (
        <>
          <Button variant="outlined" onClick={() => set({ items: [...items, toast(next, duration, hebrew)], next: next + 1 })} data-testid="gallery-toast-add">
            {hebrew ? "הוספת הודעה" : "Add a toast"}
          </Button>
          <ToastStack
            items={items}
            onDismiss={(key) => set((s) => ({ ...s, items: s.items.filter((x) => x.key !== key) }))}
            closeLabel={hebrew ? "סגירה" : "Close"}
            label={hebrew ? "התראות" : "Notifications"}
            testId="gallery-toasts"
          />
        </>
      )}
    </WithState>
  );

const gallery: GalleryModule = {
  section: "feedback",
  title: "ToastStack",
  demos: [
    { name: "Piled up, each gone after 5 s (30 s by default) — the window's corner", render: demo(5000) },
    { name: "Until dismissed", render: demo(null) },
    { name: "Hebrew — the corner mirrors (switch the preview to RTL)", render: demo(8000, true) },
  ],
};

export default gallery;
