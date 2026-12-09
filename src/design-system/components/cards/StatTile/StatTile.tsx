import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import Chip from "@mui/material/Chip";
import Typography from "@mui/material/Typography";

import { visuallyHidden, type VisibleLabel } from "../../a11y";
import { directionOfChange, Sparkline, type SparklineTone, type TrendDirection } from "../../charts";
import { linkProps, type LinkTarget } from "../../link";

/** The change against the window before, as a signed chip. */
export type StatTileChange = {
  /** In percent, signed (`-14.6`); shown rounded and signed ("-15%"). */
  percent: number;
  /** What it is measured against, read after the figure ("against the previous 30 days"). */
  label: string;
  /** Whether a rise is good news (orders: yes; errors: no). Decides the chip's and the sparkline's colour. Default `true`. */
  riseIsGood?: boolean;
};

/** The window's shape, drawn as a `Sparkline` under the figure. */
export type StatTileTrend = {
  /** The window's values, in order (one per day). */
  values: readonly number[];
  /** The sparkline's accessible name ("Orders per day, 12 Oct to 10 Nov"). */
  label: string;
  /** The words for its direction ("Rising", "Falling", "Flat"), read with its name. */
  directionLabels: Record<TrendDirection, string>;
};

export type StatTileProps = {
  /** What is counted ("Orders"). */
  label: VisibleLabel;
  /** The figure ("9", "1 h 33 m"): a token, so read left to right in every language. */
  value: ReactNode;
  /**
   * The words in the figure's place when it was **never measured** ("Not
   * collected") — not the same as 0. Given, `value` and `change` are not shown.
   */
  unmeasured?: string;
  /** The change against the window before, as a signed chip beside the figure. */
  change?: StatTileChange;
  /** The window's shape, a sparkline under the figure (and its caption). */
  trend?: StatTileTrend;
  /** Under the figure: its breakdown (badges with counts) or a line about it ("Last 30 days"). */
  detail?: ReactNode;
  /** Open what it counts — or give a `link`. With neither, the tile is not a control. */
  onOpen?: () => void;
  link?: LinkTarget;
  /** The tile's test id; the parts are `-open` (the action area), `-value`, `-change`, `-detail`, `-trend`. */
  testId: string;
};

/** A percentage rounded and signed: `+12%`, `-15%`, `0%`. */
const signedPercent = (value: number): string => {
  const rounded = Math.round(value);
  return `${rounded > 0 ? "+" : ""}${rounded}%`;
};

/**
 * **One figure on a dashboard** — an outlined card: what is counted in a
 * small line, the figure large under it, and optionally
 *
 * - its **change** against the window before, a chip signed in words and
 *   coloured by whether the change is good news (`riseIsGood`) — the sign is
 *   its text, so the colour never says it alone;
 * - a **breakdown** or a line below (`detail`);
 * - the window's **shape**, a `Sparkline` (`trend`), coloured like the chip
 *   and saying its direction in the caller's words;
 * - **never measured** (`unmeasured`): those words in the figure's place,
 *   not a 0.
 *
 * Given `onOpen` or a `link`, the whole tile is one action area (a button or a
 * link named by its contents), the way into the rows it counts; its parts are
 * then all phrasing content (`span`s), as a button's must be.
 */
function StatTile({ label, value, unmeasured, change, trend, detail, onOpen, link, testId }: StatTileProps) {
  const opens = onOpen !== undefined || link !== undefined;
  const measured = unmeasured === undefined;
  const shownChange = measured ? change : undefined;
  const rounded = shownChange === undefined ? 0 : Math.round(shownChange.percent);
  const good = shownChange === undefined || rounded === 0 ? null : rounded > 0 === (shownChange.riseIsGood ?? true);
  const tone: SparklineTone = good === null ? "neutral" : good ? "good" : "bad";
  const block = opens ? "span" : "p";

  const body = (
    <>
      <Typography variant="caption" component={block} sx={{ display: "block", color: "text.secondary" }}>
        {label}
      </Typography>
      <Box component="span" sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, flexWrap: "wrap" }}>
        <Typography
          variant="h5"
          component={block}
          data-testid={`${testId}-value`}
          sx={{ display: "block", fontVariantNumeric: "tabular-nums", ...(!measured && { color: "text.secondary", typography: "body1" }) }}
        >
          {measured ? <span dir="ltr">{value}</span> : unmeasured}
        </Typography>
        {shownChange !== undefined && (
          <Chip
            component="span"
            size="small"
            data-testid={`${testId}-change`}
            color={good === null ? "default" : good ? "success" : "error"}
            label={
              <>
                <span dir="ltr">{signedPercent(shownChange.percent)}</span>
                <Box component="span" sx={visuallyHidden}>
                  {` ${shownChange.label}`}
                </Box>
              </>
            }
          />
        )}
      </Box>
      {detail !== undefined && (
        <Box
          component="span"
          data-testid={`${testId}-detail`}
          sx={{ mt: 1, display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1.5, rowGap: 0.5, typography: "caption", color: "text.secondary" }}
        >
          {detail}
        </Box>
      )}
      {trend !== undefined && (
        <Box component="span" sx={{ display: "block", mt: 1 }}>
          <Sparkline
            values={trend.values}
            label={trend.label}
            directionLabels={trend.directionLabels}
            direction={shownChange === undefined ? undefined : directionOfChange(rounded)}
            tone={tone}
            height={40}
            testId={`${testId}-trend`}
          />
        </Box>
      )}
    </>
  );
  return (
    <Card variant="outlined" data-testid={testId} sx={{ height: "100%" }}>
      {opens ? (
        <CardActionArea
          onClick={onOpen}
          data-testid={`${testId}-open`}
          // A column from the top: a button centres its content, which would set a tile in a taller row lower than its neighbours.
          sx={{ display: "flex", flexDirection: "column", alignItems: "stretch", justifyContent: "flex-start", p: 1.5, height: "100%" }}
          {...linkProps(link)}
        >
          {body}
        </CardActionArea>
      ) : (
        <Box sx={{ p: 1.5 }}>{body}</Box>
      )}
    </Card>
  );
}

export default StatTile;
