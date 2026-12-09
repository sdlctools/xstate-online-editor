import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTheme } from "@mui/material/styles";
import Box from "@mui/material/Box";
import Collapse from "@mui/material/Collapse";
import Grow from "@mui/material/Grow";
import Paper from "@mui/material/Paper";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import ReportProblemOutlinedIcon from "@mui/icons-material/ReportProblemOutlined";
import type { SvgIconComponent } from "@mui/icons-material";

import { IconAction } from "../../toolbars";
import { withLeaving } from "./toastList";

/** How long a toast stays when it does not say: 30 s. */
export const TOAST_DURATION_MS = 30_000;

export type ToastSeverity = "info" | "success" | "warning" | "error";

/** Each severity's icon — MUI's `Alert` ones, so a toast and an alert say a severity alike. */
const SEVERITY_ICON: Record<ToastSeverity, SvgIconComponent> = {
  info: InfoOutlinedIcon,
  success: CheckCircleOutlineRoundedIcon,
  warning: ReportProblemOutlinedIcon,
  error: ErrorOutlineRoundedIcon,
};

export type ToastItem = {
  /** Stable while the toast is shown: its timer and its test id follow it. */
  key: string;
  /** The toast's body: a line of text or a block with its own buttons. */
  content: ReactNode;
  /** Its icon and the colour of its edge; absent, `info`. */
  severity?: ToastSeverity;
  /**
   * The severity in words ("Error"), for a screen reader: given, the icon is
   * an image named by it; absent, the icon is decoration and `content` must
   * say what kind of news it is.
   */
  severityLabel?: string;
  /** In ms; absent, `TOAST_DURATION_MS`; `null` until dismissed. */
  duration?: number | null;
};

export type ToastStackProps = {
  /** Oldest first: the newest sits nearest the corner. */
  items: readonly ToastItem[];
  /** Its close button or its timer: the caller drops it from `items`. */
  onDismiss: (key: string) => void;
  /** At most this many are drawn (the newest); the caller keeps the rest elsewhere. Default 4. */
  max?: number;
  /** The close button's name. */
  closeLabel: string;
  /** The region's name, read by a screen reader ("Notifications"). */
  label: string;
  testId: string;
};

type ToastProps = {
  item: ToastItem;
  leaving: boolean;
  onDismiss: (key: string) => void;
  onExited: (key: string) => void;
  closeLabel: string;
  testId: string;
};

/** One toast: its timer pauses while the pointer or the focus is on it, and goes on with what was left. */
function Toast({ item, leaving, onDismiss, onExited, closeLabel, testId }: ToastProps) {
  const theme = useTheme();
  const duration = item.duration === undefined ? TOAST_DURATION_MS : item.duration;
  const severity = item.severity ?? "info";
  const Icon = SEVERITY_ICON[severity];
  const [paused, setPaused] = useState(false);
  const remaining = useRef(duration);
  const dismiss = useRef(onDismiss);
  useEffect(() => {
    dismiss.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (paused || leaving || remaining.current === null) return;
    const started = Date.now();
    const timer = setTimeout(() => dismiss.current(item.key), remaining.current);
    return () => {
      clearTimeout(timer);
      if (remaining.current !== null) remaining.current = Math.max(0, remaining.current - (Date.now() - started));
    };
  }, [paused, leaving, item.key]);

  return (
    // The exit: it fades and shrinks, then its room closes, so the others slide into place. Both through the
    // theme's durations, which reduced motion sets to 0.
    <Collapse
      in={!leaving}
      appear={false}
      timeout={theme.transitions.duration.leavingScreen}
      onExited={() => onExited(item.key)}
      aria-hidden={leaving || undefined}
      inert={leaving || undefined}
      data-testid={`${testId}-slot`}
    >
      <Grow in={!leaving} appear timeout={{ enter: theme.transitions.duration.enteringScreen, exit: theme.transitions.duration.leavingScreen }}>
        <Paper
          elevation={6}
          data-testid={testId}
          data-severity={severity}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
          }}
          sx={{
            pointerEvents: "auto",
            display: "flex",
            alignItems: "flex-start",
            gap: 1,
            py: 1.25,
            paddingInlineStart: 1.5,
            paddingInlineEnd: 0.5,
            borderInlineStart: "4px solid",
            borderColor: `${severity}.main`,
          }}
        >
          <Icon
            fontSize="small"
            data-testid={`${testId}-icon`}
            {...(item.severityLabel === undefined
              ? { "aria-hidden": true }
              : { role: "img", "aria-hidden": false, "aria-label": item.severityLabel })}
            sx={{ color: `${severity}.main`, mt: 0.25, flexShrink: 0 }}
          />
          <Box sx={{ flex: 1, minWidth: 0 }}>{item.content}</Box>
          <IconAction label={closeLabel} onClick={() => onDismiss(item.key)} testId={`${testId}-close`}>
            <CloseRoundedIcon fontSize="small" />
          </IconAction>
        </Paper>
      </Grow>
    </Collapse>
  );
}

/**
 * **Toasts that pile up** in the window's block-end, inline-end corner
 * (bottom right in English, bottom left in Hebrew): each a paper with its
 * severity's icon and edge, its own content, a close button and a timer
 * (30 s by default) that pauses under the pointer or the focus. Several stay
 * at once, the newest nearest the corner; past `max` the oldest are not
 * drawn. A toast that goes fades and folds away (the theme's durations, so
 * none under reduced motion). Unlike `useSnackbar()` (one message at a
 * time, in order) the caller owns the list: what a toast shows is usually
 * reachable elsewhere too, so it can go by itself. The region is `aria-live`
 * polite: a new toast is read when the reader is idle.
 *
 * Below the `lg` breakpoint the stack stands higher than the snackbar's lane
 * (MUI's snackbar is bottom-centre, and full width on a phone), so a toast
 * and a snackbar never cover each other.
 */
function ToastStack({ items, onDismiss, max = 4, closeLabel, label, testId }: ToastStackProps) {
  const shown = items.slice(-max);
  const signature = shown.map((item) => item.key).join("\u0000");
  const [state, setState] = useState(() => ({ signature, drawn: shown.map((item) => ({ item, leaving: false })) }));
  // The list's keys changed: merge, keeping the ones that left until their exit ends. (State from props during
  // render, keyed by the keys alone, so a caller's new array with the same toasts costs nothing.)
  if (state.signature !== signature) setState({ signature, drawn: withLeaving(state.drawn, shown) });
  const current = new Map(shown.map((item) => [item.key, item]));
  const exited = (key: string) =>
    setState((s) => ({ ...s, drawn: s.drawn.filter((entry) => !(entry.leaving && entry.item.key === key)) }));

  return (
    <Box
      role="region"
      aria-label={label}
      aria-live="polite"
      data-testid={testId}
      sx={{
        position: "fixed",
        bottom: { xs: 88, lg: 24 },
        insetInlineEnd: 16,
        zIndex: (theme) => theme.zIndex.snackbar,
        width: "min(420px, calc(100vw - 32px))",
        display: "flex",
        flexDirection: "column",
        // The gap is each toast's own margin, so it folds away with the toast.
        "& > .MuiCollapse-root:not(:first-of-type) > .MuiCollapse-wrapper": { paddingBlockStart: 1 },
        // The empty corner lets clicks through; each toast takes its own back.
        pointerEvents: "none",
      }}
    >
      {state.drawn.map(({ item, leaving }) => (
        <Toast
          key={item.key}
          item={current.get(item.key) ?? item}
          leaving={leaving}
          onDismiss={onDismiss}
          onExited={exited}
          closeLabel={closeLabel}
          testId={`${testId}-${item.key}`}
        />
      ))}
    </Box>
  );
}

export default ToastStack;
