import { useEffect, useState } from "react";
import Typography from "@mui/material/Typography";

import { formatDuration } from "./formatDuration";

export type DurationTextProps = {
  /** When it began, epoch ms. */
  start: number;
  /** When it ended, epoch ms; `null`: still going, so it counts up to `now`. */
  end: number | null;
  /** The clock for `end: null`. Given: shown as is (tests, replay). Absent: `Date.now()`, re-rendered every second. */
  now?: number;
  /**
   * The language the units are worded in — a BCP 47 tag (`"en"`, `"he"`); a
   * screen passes `i18n.language`. Required: the design system reads no
   * catalog, and a duration in the wrong language's units is a miss.
   */
  locale: string;
  testId: string;
};

/**
 * **How long something took, or has taken so far** — a `<time>` (its
 * `dateTime` the ISO 8601 `PT…S`) whose words are {@link formatDuration} of
 * `end − start`, in `locale`'s own unit words. While `end` is `null` and no
 * `now` is given it counts up from `Date.now()`, re-rendered every second
 * (the interval is cleared on unmount, and never started when `end` or `now`
 * is given). `dir="auto"`: English units read left to right, Hebrew ones
 * right to left, whatever the page's direction.
 */
function DurationText({ start, end, now, locale, testId }: DurationTextProps) {
  const ticking = end === null && now === undefined;
  const [liveNow, setLiveNow] = useState(() => Date.now());

  useEffect(() => {
    if (!ticking) return;
    const id = setInterval(() => setLiveNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [ticking]);

  const ms = (end ?? now ?? liveNow) - start;
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));

  return (
    <Typography
      component="time"
      variant="body2"
      dir="auto"
      lang={locale}
      dateTime={`PT${totalSeconds}S`}
      data-testid={testId}
      sx={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}
    >
      {formatDuration(ms, locale)}
    </Typography>
  );
}

export default DurationText;
