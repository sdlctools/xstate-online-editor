import type { VisibleLabel } from "../../components/a11y";
import type { LinkTarget } from "../../components/link";
import type { LabelChipProps, ResultMarkProps } from "../../components/tables";

/** A mark before a name, as a chip — a title or a status: "C" in its tone, read "Defending champions". */
export type CompetitorBadge = Pick<LabelChipProps, "label" | "tone" | "name">;

/**
 * Where a competitor is from, as a flag — `Flag`'s code ("de", "gb-eng")
 * and the country's name. After the name by default (a player's country); `before` sets it at the name's start, as a title chip is (a
 * team's country).
 */
export type CompetitorFlag = { code: string; label: string; before?: boolean };

/*
  What the two competition tables share — `StandingsTable` and
  `CrossTable` are separate components, but a competitor, a result and a
  tie-break column are the same data in both. Generic: a competitor is
  anything ranked by points — a club, a quiz team, a player — and the
  patterns know no sport.
*/

/**
 * One result in a cell: its outcome (the glyph and its tone) and the words
 * read in its place — and, where the outcome's own glyph will not do, the
 * text shown instead (a score, "3–1"; a chess app's "½").
 */
export type ResultEntry = Pick<ResultMarkProps, "outcome" | "label" | "glyph"> & {
  /** Where the result leads — its match. The mark becomes a link, read by its `label`. */
  link?: LinkTarget;
};

/**
 * A column's heading: its words, and — where they are an abbreviation
 * ("Pts", "GD") — the full name a screen reader reads in their place and a
 * pointer sees on hover ("Points", "Goal difference").
 */
export type ColumnHeading = { header: VisibleLabel; name?: string };

/**
 * **A tie-break column** — data, so a caller adds or removes one without
 * changing the table: its heading, and how its values are written. Each
 * row carries its value under the column's `id`.
 */
export type TieBreakColumn = ColumnHeading & {
  id: string;
  /** How a value is written ("+12", "22.25"). Absent, as it is. */
  format?: (value: number) => string;
};

/** A row's competitor, and what it scored — the columns both tables show. */
export type Competitor = {
  /** Unique in the table: the row's key and its test ids. */
  id: string;
  rank: number;
  /** The competitor's own name — `dir="auto"`. */
  name: string;
  /** A few words before the name, muted — a title. */
  prefix?: string;
  /** A few words after the name, muted — where they are from. */
  suffix?: string;
  /** A chip before the name — a title or a status. Shown in place of `prefix`. */
  badge?: CompetitorBadge;
  /** A flag after the name — the country. Shown in place of `suffix`, which stays its fallback. */
  flag?: CompetitorFlag;
  /** Where the name leads — the competitor's page, say. The name becomes a link; the chip and the flag stay outside it. */
  link?: LinkTarget;
  /** Shown in its own column when the table has the column's heading (`labels.rating`). */
  rating?: number;
  points: number;
  /** The tie-break columns' values, by column id. A missing one reads as a dash. */
  tieBreaks?: Readonly<Record<string, number | undefined>>;
};

/** The headings of the columns both tables share. */
export type CompetitorLabels = {
  /** "#". */
  rank: ColumnHeading;
  /** "Team" — the row header's column. */
  name: VisibleLabel;
  /** "Rtg". Absent, the table has no rating column. */
  rating?: ColumnHeading;
  /** "Pts". */
  points: ColumnHeading;
};
