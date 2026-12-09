import { useState, type ReactNode } from "react";
import type { LabelDisplayedRowsArgs } from "@mui/material/TablePagination";

import type { VisibleLabel } from "../../../components/a11y";
import { TABLE_PAGE_SIZES, type SortDirection } from "../../../components/tables";
import type { DataTableSort } from "../DataTable";
import type { TablePaging } from "../paging";

/** The words and sizes of a locally kept pager. */
export type LocalPaging = {
  /** "Rows per page" in the reader's language. */
  labelRowsPerPage: VisibleLabel;
  /** "1–25 of 80" — absent, the theme's locale bundle words it. */
  labelDisplayedRows?: (args: LabelDisplayedRowsArgs) => ReactNode;
  /** The sizes offered — absent, `TABLE_PAGE_SIZES`. The first is the first page's size. */
  pageSizes?: readonly number[];
};

export type LocalTableStateOptions<C extends string> = {
  /** The sort at first. Absent, the rows show as they come until a header is clicked. */
  defaultSort?: DataTableSort<C>;
  /** How many rows there are: the pager shows only when they need more than one page of the first size. */
  rowCount: number;
  /** Absent, no paging: every row shows. */
  paging?: LocalPaging;
};

export type LocalTableState<C extends string> = {
  sort: DataTableSort<C> | undefined;
  /** `DataTable`'s `onSort`: the new sort, and back to the first page. */
  onSort: (column: C, direction: SortDirection) => void;
  /** `DataTable`'s `paging` — `undefined` while one page holds every row, or without `paging`. */
  paging: TablePaging | undefined;
};

/**
 * **A table's sort and page, kept in the component** — for a table whose
 * rows arrive whole and whose state need not outlive the screen (a panel's
 * table, a dialog's). `useTableUrlState` is the one to use when the sort and
 * the page belong in the URL. A new sort or page size goes back to the first
 * page; a page past the last (the rows got fewer) shows the last.
 */
export function useLocalTableState<C extends string>({ defaultSort, rowCount, paging }: LocalTableStateOptions<C>): LocalTableState<C> {
  const sizes = paging?.pageSizes ?? TABLE_PAGE_SIZES;
  const [sort, setSort] = useState<DataTableSort<C> | undefined>(defaultSort);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(sizes[0]);

  const onSort = (column: C, direction: SortDirection) => {
    setSort({ column, direction });
    setPage(0);
  };

  const needed = paging !== undefined && rowCount > sizes[0];
  const lastPage = Math.max(0, Math.ceil(rowCount / rowsPerPage) - 1);
  return {
    sort,
    onSort,
    paging: needed
      ? {
          page: Math.min(page, lastPage),
          rowsPerPage,
          onPageChange: setPage,
          onRowsPerPageChange: (rows) => {
            setRowsPerPage(rows);
            setPage(0);
          },
          labelRowsPerPage: paging.labelRowsPerPage,
          labelDisplayedRows: paging.labelDisplayedRows,
          pageSizes: sizes,
        }
      : undefined,
  };
}
