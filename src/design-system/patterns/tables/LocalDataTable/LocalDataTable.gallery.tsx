import Box from "@mui/material/Box";

import { DEMO_ROWS } from "../../../gallery/demoTable";
import type { GalleryModule } from "../../../gallery/types";
import type { PatternSectionId } from "../../sections";
import type { DataTableColumn } from "../DataTable";
import LocalDataTable from "./LocalDataTable";

type Row = { id: string; name: string; owner: string; items: number };
type Column = "name" | "owner" | "items";

const COLUMNS: readonly DataTableColumn<Row, Column>[] = [
  { id: "name", header: "Name", sortable: true, dir: "auto", render: (row) => row.name, sortValue: (row) => row.name },
  { id: "owner", header: "Owner", sortable: true, render: (row) => row.owner, sortValue: (row) => row.owner },
  { id: "items", header: "Items", sortable: true, align: "end", firstDirection: "desc", render: (row) => row.items, sortValue: (row) => row.items },
];

/** Many rows, so the pager has pages to turn. */
const MANY: readonly Row[] = Array.from({ length: 80 }, (_, index) => {
  const row = DEMO_ROWS[index % DEMO_ROWS.length];
  return { id: `${row.id}-${index}`, name: `${row.name} ${index + 1}`, owner: row.owner, items: row.items + index };
});
const FEW = MANY.slice(0, 4);

const common = {
  columns: COLUMNS,
  rowId: (row: Row) => row.id,
  hint: "Sort by a column from its header.",
  emptyLabel: "No entries yet",
  ariaLabel: "Entries",
};

const gallery: GalleryModule<PatternSectionId> = {
  section: "tables",
  title: "LocalDataTable",
  demos: [
    {
      name: "80 rows, its own sort and pager (25 a page)",
      render: () => (
        <Box sx={{ height: 420, display: "flex", flexDirection: "column", minHeight: 0 }}>
          <LocalDataTable<Row, Column>
            {...common}
            rows={MANY}
            defaultSort={{ column: "items", direction: "desc" }}
            localPaging={{ labelRowsPerPage: "Rows per page", pageSizes: [25, 50, 100] }}
            testId="gallery-local-table"
          />
        </Box>
      ),
    },
    {
      name: "The source holds more than it gave: the note under the table, the frame its rows' height",
      render: () => (
        <LocalDataTable<Row, Column>
          {...common}
          rows={FEW}
          total={812}
          truncatedLabel={(shown, total) => `Showing the newest ${shown} of ${total}.`}
          localPaging={{ labelRowsPerPage: "Rows per page" }}
          fitContent
          testId="gallery-local-table-truncated"
        />
      ),
    },
    {
      name: "Hebrew words, no sort at first",
      render: () => (
        <LocalDataTable<Row, Column>
          {...common}
          rows={FEW}
          ariaLabel="רשומות"
          hint="מיון לפי עמודה מהכותרת שלה."
          emptyLabel="אין רשומות"
          fitContent
          testId="gallery-local-table-he"
        />
      ),
    },
    {
      name: "Empty",
      render: () => <LocalDataTable<Row, Column> {...common} rows={[]} fitContent testId="gallery-local-table-empty" />,
    },
  ],
};

export default gallery;
