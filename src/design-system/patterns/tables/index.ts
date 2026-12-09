/**
 * **The Tables patterns' public surface** — a screen imports this section's
 * patterns from here and nowhere deeper: `DataTable`, `LocalDataTable` (one that
 * keeps its own sort and page), the two competition tables, `StandingsTable` and
 * `CrossTable`, and a knockout's `Bracket`. The reference is
 * `docs/design/sections/patterns/tables.md`.
 */
export * from "./DataTable";
export * from "./LocalDataTable";
export * from "./StandingsTable";
export * from "./CrossTable";
// A knockout's bracket — a column per round, a box per match.
export * from "./Bracket";
// What the competition tables share: a competitor, a result, a tie-break column.
export type { ColumnHeading, Competitor, CompetitorBadge, CompetitorFlag, CompetitorLabels, ResultEntry, TieBreakColumn } from "./competitors";
// Every table pattern's optional paging: one shape, `DataTable`'s.
export type { TablePaging } from "./paging";
