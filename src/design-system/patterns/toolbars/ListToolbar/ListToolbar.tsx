import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";

import { SearchField, type SearchFieldName } from "../../../components/forms";

/**
 * The bar's search: its text, and the words that name it — a visible
 * `label` (with or without a `placeholder`), or the `placeholder` alone,
 * which is then its accessible name too (`SearchField`'s own rule).
 */
export type ListToolbarSearch = SearchFieldName & {
  value: string;
  onChange: (value: string) => void;
  /** The clear button's name. */
  clearLabel: string;
};

export type ListToolbarProps = {
  search?: ListToolbarSearch;
  /** What narrows the list, after the search (a `SelectField`, a `ToggleIconAction`). */
  filters?: ReactNode;
  /** What acts on the list, at the bar's end (a new entry, a `ViewToggle`, settings). */
  actions?: ReactNode;
  /** Stays at the top of its scrolling pane. Default true. */
  sticky?: boolean;
  /** The bar's test id; the search `<testId>-search`. */
  testId: string;
};

/**
 * **The bar over a list of cards: a search, filters after it, actions at
 * its end** — an outlined bar on the paper, sticky at the top of the
 * scrolling pane, wrapping onto a second line when narrow. The search sits
 * in a `search` landmark. It goes **under** a screen's `ListScreenHeader`
 * (the title and the count), never in its place.
 */
function ListToolbar({ search, filters, actions, sticky = true, testId }: ListToolbarProps) {
  return (
    <Paper
      variant="outlined"
      data-testid={testId}
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 2,
        px: 2,
        py: 1.5,
        ...(sticky ? { position: "sticky", top: 0, zIndex: "appBar" } : {}),
      }}
    >
      {search === undefined ? null : (
        <Box role="search" sx={{ flex: "0 1 240px", minWidth: 160 }}>
          <SearchField {...search} testId={`${testId}-search`} />
        </Box>
      )}
      {filters === undefined ? null : <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 2 }}>{filters}</Box>}
      {actions === undefined ? null : (
        <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1, marginInlineStart: "auto" }}>{actions}</Box>
      )}
    </Paper>
  );
}

export default ListToolbar;
