import { useState, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Link from "@mui/material/Link";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";

import { InlineAlert } from "../../../design-system/components/feedback";
import { CheckboxField, SelectField, SliderField, SwitchField, TextInputField } from "../../../design-system/components/forms";
import { DataTable, type DataTableColumn } from "../../../design-system/patterns/tables";

/** The table sample's rows — a few records, a Hebrew name, a number column and a missing value among them. */
type Row = { id: string; name: string; score?: number; count: number };
const ROWS: readonly Row[] = [
  { id: "r1", name: "Quarterly report", score: 92, count: 48 },
  { id: "r2", name: "Release checklist", score: 78, count: 112 },
  { id: "r3", name: "דוח רבעוני", count: 7 },
  { id: "r4", name: "Onboarding guide", score: 64, count: 23 },
];
const COLUMNS: readonly DataTableColumn<Row, "name" | "score" | "count">[] = [
  { id: "name", header: "Name", render: (row) => row.name, dir: "auto" },
  { id: "score", header: "Score", align: "end", dir: "ltr", render: (row) => row.score ?? "—" },
  { id: "count", header: "Items", align: "end", dir: "ltr", render: (row) => row.count },
];

/** A labelled group of the sample. */
function Sample({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box sx={{ display: "grid", gap: 1 }}>
      <Typography variant="overline" color="text.secondary" sx={{ lineHeight: 1.5 }}>
        {title}
      </Typography>
      {children}
    </Box>
  );
}

/**
 * **The UI sample** — what the palette, type, shape and focus
 * ring are drawn on: headings, text and a link; buttons and a chip; a form;
 * the four alerts; a dialog's body; the selected nav row; a data table; and
 * a control with the keyboard's focus.
 * Its headings are paragraphs in heading styles — the page has one `h1`.
 */
export function UiPreview() {
  const [name, setName] = useState("Ocean");
  const [size, setSize] = useState("medium");
  const [checked, setChecked] = useState(true);
  const [volume, setVolume] = useState(12);
  return (
    <Box sx={{ display: "grid", gap: 3 }}>
      <Sample title="Type">
        <Typography variant="h1" component="p">
          Heading one
        </Typography>
        <Typography variant="h2" component="p">
          Heading two
        </Typography>
        <Typography variant="h3" component="p">
          Heading three
        </Typography>
        <Typography>
          Body text on the page. <Link component="button" type="button">A link</Link> inside it.
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Secondary text — a caption, a hint, a count.
        </Typography>
        <Typography variant="body2" color="text.disabled">
          Disabled text.
        </Typography>
      </Sample>

      <Sample title="Buttons">
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, alignItems: "center" }}>
          <Button variant="contained">Contained</Button>
          <Button variant="outlined">Outlined</Button>
          <Button>Text</Button>
          <Button variant="contained" color="error">
            Delete
          </Button>
          <Button variant="contained" color="success">
            Save
          </Button>
          <Button variant="contained" disabled>
            Disabled
          </Button>
          <Chip label="A chip" />
          <Chip label="Primary" color="primary" />
        </Box>
      </Sample>

      <Sample title="The keyboard's focus">
        <Box sx={{ display: "flex", gap: 2, alignItems: "center", p: 1 }}>
          {/* MUI's own class for a keyboard focus, set by hand: the ring as the theme draws it. */}
          <Button variant="outlined" className="Mui-focusVisible">
            A focused button
          </Button>
          <Typography variant="body2" color="text.secondary">
            The focus ring, in its colour and width.
          </Typography>
        </Box>
      </Sample>

      <Sample title="A form">
        <Box sx={{ display: "grid", gap: 2, maxWidth: 360 }}>
          <TextInputField label="Name" value={name} onChange={setName} helperText="What the theme is called." testId="theme-editor-sample-name" />
          <SelectField
            label="Size"
            value={size}
            onChange={setSize}
            options={[
              { value: "small", label: "Small" },
              { value: "medium", label: "Medium" },
              { value: "large", label: "Large" },
            ]}
            testId="theme-editor-sample-size"
          />
          <CheckboxField label="Show the grid" checked={checked} onChange={setChecked} testId="theme-editor-sample-check" />
          <SwitchField label="Notifications" checked={checked} onChange={setChecked} testId="theme-editor-sample-switch" />
          <SliderField label="Volume" value={volume} onChange={setVolume} min={0} max={24} testId="theme-editor-sample-slider" />
        </Box>
      </Sample>

      <Sample title="Alerts">
        <Box sx={{ display: "grid", gap: 1 }}>
          <InlineAlert severity="info" testId="theme-editor-sample-info">
            The import is running.
          </InlineAlert>
          <InlineAlert severity="success" testId="theme-editor-sample-success">
            Saved.
          </InlineAlert>
          <InlineAlert severity="warning" testId="theme-editor-sample-warning">
            Unsaved changes.
          </InlineAlert>
          <InlineAlert severity="error" testId="theme-editor-sample-error">
            The save failed.
          </InlineAlert>
        </Box>
      </Sample>

      <Sample title="A dialog's body">
        <Paper elevation={8} sx={{ p: 3, maxWidth: 400, display: "grid", gap: 2 }}>
          <Typography variant="h6" component="p">
            Delete this report?
          </Typography>
          <Typography variant="body2" color="text.secondary">
            It goes from your reports for good.
          </Typography>
          <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1 }}>
            <Button>Cancel</Button>
            <Button variant="contained" color="error">
              Delete
            </Button>
          </Box>
        </Paper>
      </Sample>

      <Sample title="The sidebar">
        <Paper variant="outlined" sx={{ maxWidth: 280, bgcolor: "background.sunken" }}>
          <List dense component="div">
            <ListItemButton selected>
              <ListItemText primary="Reports — the screen you are on" />
            </ListItemButton>
            <ListItemButton>
              <ListItemText primary="Settings" />
            </ListItemButton>
          </List>
        </Paper>
      </Sample>

      <Sample title="A data table">
        <DataTable
          columns={COLUMNS}
          rows={ROWS}
          rowId={(row) => row.id}
          ariaLabel="A sample table"
          emptyLabel="No records yet."
          stickyHeader={false}
          testId="theme-editor-sample-table"
        />
      </Sample>
    </Box>
  );
}
