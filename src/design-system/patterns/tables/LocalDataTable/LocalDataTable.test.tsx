import { describe, expect, it, vi } from "vitest";
import { act, render, renderHook, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { expectNoAxeViolations } from "../../../../test/axe";
import type { DataTableColumn } from "../DataTable";
import LocalDataTable, { type LocalDataTableProps, type LocalDataTableTruncation } from "./LocalDataTable";
import { useLocalTableState } from "./useLocalTableState";

type Row = { id: string; name: string; items: number };
type Column = "name" | "items";

const COLUMNS: readonly DataTableColumn<Row, Column>[] = [
  { id: "name", header: "Name", sortable: true, render: (row) => row.name, sortValue: (row) => row.name },
  { id: "items", header: "Items", sortable: true, align: "end", firstDirection: "desc", render: (row) => row.items, sortValue: (row) => row.items },
];

const rowsOf = (count: number): Row[] =>
  Array.from({ length: count }, (_, index) => ({ id: `r${index}`, name: `Entry ${String(index).padStart(3, "0")}`, items: index }));

type MountProps = Partial<Pick<LocalDataTableProps<Row, Column>, "rows" | "defaultSort" | "localPaging" | "paging">> & LocalDataTableTruncation;

const mount = (props: MountProps = {}) =>
  render(
    <LocalDataTable<Row, Column>
      columns={COLUMNS}
      rows={rowsOf(4)}
      rowId={(row) => row.id}
      hint="Sort from a header."
      emptyLabel="No entries"
      ariaLabel="Entries"
      testId="probe"
      {...props}
    />,
  );

const names = () =>
  within(screen.getByRole("table", { name: "Entries" }))
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0].textContent);

describe("LocalDataTable", () => {
  it("sorts by its default, then by a clicked header, on its own", async () => {
    const user = userEvent.setup();
    mount({ defaultSort: { column: "items", direction: "desc" } });
    expect(names()).toEqual(["Entry 003", "Entry 002", "Entry 001", "Entry 000"]);
    await user.click(screen.getByRole("button", { name: "Name" }));
    expect(names()).toEqual(["Entry 000", "Entry 001", "Entry 002", "Entry 003"]);
    await expectNoAxeViolations(screen.getByTestId("probe"));
  });

  it("shows the rows as they come without a default sort", () => {
    mount({ rows: [rowsOf(3)[2], rowsOf(3)[0], rowsOf(3)[1]] });
    expect(names()).toEqual(["Entry 002", "Entry 000", "Entry 001"]);
  });

  it("pages once the rows need it, and a new sort goes back to the first page", async () => {
    const user = userEvent.setup();
    mount({ rows: rowsOf(60), localPaging: { labelRowsPerPage: "Rows per page", pageSizes: [25, 50] } });
    expect(names()).toHaveLength(25);
    await user.click(screen.getByRole("button", { name: /next page/i }));
    expect(names()[0]).toBe("Entry 025");
    await user.click(screen.getByRole("button", { name: "Name" }));
    expect(names()[0]).toBe("Entry 000");
  });

  it("has no pager while one page holds every row, nor without localPaging", () => {
    const { unmount } = mount({ rows: rowsOf(20), localPaging: { labelRowsPerPage: "Rows per page" } });
    expect(screen.queryByTestId("probe-pager")).toBeNull();
    unmount();
    mount({ rows: rowsOf(60) });
    expect(screen.queryByTestId("probe-pager")).toBeNull();
    expect(names()).toHaveLength(60);
  });

  it("takes the caller's paging over its own", () => {
    mount({
      rows: rowsOf(60),
      localPaging: { labelRowsPerPage: "Rows per page" },
      paging: { page: 1, rowsPerPage: 10, onPageChange: vi.fn(), onRowsPerPageChange: vi.fn(), labelRowsPerPage: "Rows", pageSizes: [10] },
    });
    expect(names()).toHaveLength(10);
    expect(names()[0]).toBe("Entry 010");
  });

  it("says so when the source holds more rows than it gave", () => {
    const { rerender } = mount({ total: 812, truncatedLabel: (shown, total) => `Showing ${shown} of ${total}` });
    expect(screen.getByTestId("probe-truncated")).toHaveTextContent("Showing 4 of 812");
    rerender(
      <LocalDataTable<Row, Column>
        columns={COLUMNS}
        rows={rowsOf(4)}
        rowId={(row) => row.id}
        hint="Sort from a header."
        emptyLabel="No entries"
        ariaLabel="Entries"
        total={4}
        truncatedLabel={(shown, total) => `Showing ${shown} of ${total}`}
        testId="probe"
      />,
    );
    expect(screen.queryByTestId("probe-truncated")).toBeNull();
  });

  it("requires a hint, and the note's words with a total", () => {
    // @ts-expect-error — a sortable table explains its keys.
    render(<LocalDataTable<Row, Column> columns={COLUMNS} rows={[]} rowId={(row) => row.id} emptyLabel="e" ariaLabel="t" testId="probe-1" />);
    // @ts-expect-error — a total comes with the note that tells it.
    render(<LocalDataTable<Row, Column> columns={COLUMNS} rows={[]} rowId={(row) => row.id} hint="h" emptyLabel="e" ariaLabel="t" total={9} testId="probe-2" />);
    expect(screen.getByTestId("probe-2")).toBeInTheDocument();
  });
});

describe("useLocalTableState", () => {
  it("keeps the sort, resets the page on a new sort or size, and shows the last page past the end", () => {
    const { result, rerender } = renderHook((count: number) =>
      useLocalTableState<Column>({ rowCount: count, defaultSort: { column: "name", direction: "asc" }, paging: { labelRowsPerPage: "Rows" } }),
      { initialProps: 300 },
    );
    expect(result.current.sort).toEqual({ column: "name", direction: "asc" });
    expect(result.current.paging?.rowsPerPage).toBe(25);
    act(() => result.current.paging?.onPageChange(5));
    expect(result.current.paging?.page).toBe(5);
    rerender(100);
    expect(result.current.paging?.page).toBe(3);
    act(() => result.current.onSort("items", "desc"));
    expect(result.current.sort).toEqual({ column: "items", direction: "desc" });
    expect(result.current.paging?.page).toBe(0);
    act(() => result.current.paging?.onPageChange(2));
    act(() => result.current.paging?.onRowsPerPageChange(50));
    expect(result.current.paging).toMatchObject({ page: 0, rowsPerPage: 50 });
    rerender(10);
    expect(result.current.paging).toBeUndefined();
  });
});
