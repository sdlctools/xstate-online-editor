import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

import type { VisibleLabel } from "../../../components/a11y";
import type { TableName } from "../../../components/tables";
import DataTable, { type DataTableBaseProps, type DataTablePicks, type DataTableRowActions } from "../DataTable/DataTable";
import type { DataTableSort } from "../DataTable";
import type { TablePaging } from "../paging";
import { useLocalTableState, type LocalPaging } from "./useLocalTableState";

/** "Showing 500 of 812": the rows came cut, and the note says so — both or neither. */
export type LocalDataTableTruncation =
  | { total?: undefined; truncatedLabel?: undefined }
  | {
      /** How many rows there are at the source, when `rows` holds fewer. */
      total: number;
      /** The note under the table while `total` passes the rows given ("Showing 500 of 812"). */
      truncatedLabel: (shown: number, total: number) => ReactNode;
    };

export type LocalDataTableProps<R, C extends string = string> = Omit<DataTableBaseProps<R, C>, "sort" | "sorted" | "paging"> &
  TableName &
  DataTableRowActions<R> &
  LocalDataTableTruncation & {
    /** The sort at first. Absent, the rows show as they come until a header is clicked. */
    defaultSort?: DataTableSort<C>;
    /** The pager's words and sizes, kept here; it shows once the rows need more than one page. Absent, every row shows. */
    localPaging?: LocalPaging;
    /** Paging the caller keeps after all — it wins over `localPaging`. The table patterns' one shape. */
    paging?: TablePaging;
    /** How the sort (and the picks) are worked — read with the table, not shown. */
    hint: VisibleLabel;
    picks?: DataTablePicks<R>;
    /**
     * The frame takes its rows' height (no scroll of its own: the page
     * scrolls) and scrolls sideways when the columns are wider. Absent, it
     * fills its parent's flex column, as `DataTable` does.
     */
    fitContent?: boolean;
    /** The `DataTable`'s test id, from which its parts' ids derive; the note is `<testId>-truncated`. */
    testId: string;
  };

/**
 * **A `DataTable` that keeps its own sort and page** (`useLocalTableState`)
 * — for rows that arrive whole (a source's newest 500), where `DataTable`
 * alone is fully controlled and `useTableUrlState` would put the state in the
 * URL. The pager appears only when the rows need it, and a note under the
 * table says when the source holds more rows than it was given
 * (`total` + `truncatedLabel`). Every other prop is `DataTable`'s.
 */
function LocalDataTable<R, C extends string = string>({
  defaultSort,
  localPaging,
  paging,
  total,
  truncatedLabel,
  fitContent = false,
  ...table
}: LocalDataTableProps<R, C>) {
  const state = useLocalTableState<C>({ defaultSort, rowCount: table.rows.length, paging: localPaging });
  const { testId } = table;
  const truncated = total !== undefined && truncatedLabel !== undefined && total > table.rows.length;
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 1,
        minHeight: 0,
        ...(fitContent
          ? {
              [`& [data-testid="${testId}"]`]: { flex: "none" },
              [`& [data-testid="${testId}-frame"]`]: { flex: "none", overflowX: "auto", overflowY: "hidden" },
            }
          : { flex: 1 }),
      }}
    >
      <DataTable<R, C> {...table} sort={state.sort} onSort={state.onSort} paging={paging ?? state.paging} />
      {truncated && (
        <Typography variant="body2" data-testid={`${testId}-truncated`} sx={{ color: "text.secondary" }}>
          {truncatedLabel(table.rows.length, total)}
        </Typography>
      )}
    </Box>
  );
}

export default LocalDataTable;
