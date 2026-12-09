import Box from "@mui/material/Box";

import type { GalleryModule } from "../../../gallery/types";
import ProseTable from "./ProseTable";

const SMALL = (
  <>
    <thead>
      <tr>
        <th>Command</th>
        <th>What it does</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>yarn dev</td>
        <td>Starts the dev server</td>
      </tr>
      <tr>
        <td>yarn test:run</td>
        <td>Runs every test once</td>
      </tr>
    </tbody>
  </>
);

const COLUMNS = ["Theme", "Scheme", "Text", "Secondary", "Primary", "Focus ring", "Series", "Control border", "Notes"];
const WIDE = (
  <>
    <thead>
      <tr>
        {COLUMNS.map((column) => (
          <th key={column}>{column}</th>
        ))}
      </tr>
    </thead>
    <tbody>
      {["Default", "High contrast", "Console"].map((theme) => (
        <tr key={theme}>
          {COLUMNS.map((column, index) => (
            <td key={column}>{index === 0 ? theme : index === COLUMNS.length - 1 ? "Measured against page, paper and sunken" : "4.5:1"}</td>
          ))}
        </tr>
      ))}
    </tbody>
  </>
);

const gallery: GalleryModule = {
  section: "content",
  title: "ProseTable",
  demos: [
    { name: "A small table in prose", render: () => <ProseTable label="Commands" testId="gallery-prose-table">{SMALL}</ProseTable> },
    { name: "With a caption", render: () => <ProseTable label="Commands" caption="The commands of every day" testId="gallery-prose-table-caption">{SMALL}</ProseTable> },
    {
      name: "Wider than the column: it scrolls sideways, a named region Tab reaches",
      render: () => (
        <Box sx={{ maxWidth: 480 }}>
          <ProseTable label="Contrast by theme" testId="gallery-prose-table-wide">{WIDE}</ProseTable>
        </Box>
      ),
    },
    {
      name: "Wrapped: the cells wrap to fit",
      render: () => (
        <Box sx={{ maxWidth: 480 }}>
          <ProseTable wrap testId="gallery-prose-table-wrap">{WIDE}</ProseTable>
        </Box>
      ),
    },
    {
      name: "Hebrew cells",
      render: () => (
        <ProseTable label="פקודות" testId="gallery-prose-table-he">
          <thead>
            <tr>
              <th>פקודה</th>
              <th>מה היא עושה</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td dir="ltr">yarn dev</td>
              <td>מפעילה את שרת הפיתוח</td>
            </tr>
          </tbody>
        </ProseTable>
      ),
    },
  ],
};

export default gallery;
