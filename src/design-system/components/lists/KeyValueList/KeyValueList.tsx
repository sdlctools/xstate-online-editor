import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

/** One fact: its key (stable, for its test id), the words that name it, its value. */
export type KeyValueRow = {
  id: string;
  label: ReactNode;
  /** A line under the name, saying more about it ("Website title" under "Name"). */
  caption?: ReactNode;
  /** A small action beside the name (an `IconAction`: ⟳ by "Preview url"). */
  action?: ReactNode;
  value: ReactNode;
  /** `ltr` for a value that must never turn (a date, a result, a name in Latin letters); `auto` for a reader's words. */
  dir?: "ltr" | "auto";
};

export type KeyValueListProps = {
  rows: readonly KeyValueRow[];
  /** The list's accessible name, when nothing on screen names it. */
  ariaLabel?: string;
  /**
   * **Dense**: the rows set close (no gap between them, lines 1.45 high) and
   * the values never wrapping — a few facts in a bar's box, as tall as the
   * controls beside them (an image's measures, under it). Absent, the
   * values wrap anywhere and the rows are 4 px apart.
   */
  dense?: boolean;
  /** The `dl`'s test id; each value is `<testId>-<id>`. */
  testId: string;
};

/**
 * **Facts as a two-column list** — a description list (`dl`), the
 * names muted and never wrapping, the values beside them wrapping anywhere
 * and isolated (`unicode-bidi: isolate`), so a Latin value in a mirrored
 * panel keeps its own order.
 * Any "what is this" panel is this shape. A name may carry a line under
 * it and a small action beside it — settings read back (Name / Website
 * title … the name; Preview url ⟳ … a link).
 */
function KeyValueList({ rows, ariaLabel, dense = false, testId }: KeyValueListProps) {
  return (
    <Box
      component="dl"
      aria-label={ariaLabel}
      data-testid={testId}
      sx={{
        m: 0,
        display: "grid",
        gridTemplateColumns: "auto 1fr",
        columnGap: 1.5,
        rowGap: dense ? 0 : 0.5,
        alignItems: "baseline",
      }}
    >
      {rows.map((row) => (
        <Box key={row.id} sx={{ display: "contents" }}>
          <Typography component="dt" variant="body2" sx={{ color: "text.secondary", ...(dense ? { lineHeight: 1.45 } : {}) }}>
            {row.action === undefined ? (
              <Box component="span" sx={{ whiteSpace: "nowrap" }}>
                {row.label}
              </Box>
            ) : (
              <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, whiteSpace: "nowrap" }}>
                {row.label}
                {row.action}
              </Box>
            )}
            {row.caption === undefined ? null : (
              <Typography component="span" variant="caption" sx={{ display: "block", color: "text.secondary" }}>
                {row.caption}
              </Typography>
            )}
          </Typography>
          <Typography
            component="dd"
            variant="body2"
            dir={row.dir}
            data-testid={`${testId}-${row.id}`}
            sx={{ m: 0, unicodeBidi: "isolate", ...(dense ? { whiteSpace: "nowrap", lineHeight: 1.45 } : { overflowWrap: "anywhere" }) }}
          >
            {row.value}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

export default KeyValueList;
