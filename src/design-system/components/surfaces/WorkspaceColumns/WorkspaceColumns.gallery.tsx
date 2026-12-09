import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";

import type { GalleryModule } from "../../../gallery/types";
import { demoPreview } from "../../../gallery/demoPreview";
import { KeyValueList } from "../../lists";
import Panel from "../Panel/Panel";
import PreviewFrame from "../PreviewFrame/PreviewFrame";

import WorkspaceColumns from "./WorkspaceColumns";

/** A few panels, enough to make a side column scroll in the demo's height. */
const settings = (id: string, count = 4) =>
  ["Size", "Margins", "Colour", "Layers"].slice(0, count).map((title) => (
  <Panel key={title} title={title} headingLevel={3} testId={`${id}-${title.toLowerCase()}`}>
    <Box sx={{ typography: "body2", color: "text.secondary" }}>The {title.toLowerCase()} of what is shown.</Box>
  </Panel>
));

const results = (id: string) => (
  <Panel title="תוצאה" headingLevel={3} testId={`${id}-result`}>
    <KeyValueList
      ariaLabel="תוצאה"
      rows={[
        { id: "size", label: "Size", value: "230 × 130 mm", dir: "ltr" },
        { id: "name", label: "Name", value: "כוס קפה", dir: "auto" },
      ]}
      testId={`${id}-result-list`}
    />
    <Box>
      <Button variant="contained">Save</Button>
    </Box>
  </Panel>
);

const preview = (id: string) => (
  <PreviewFrame ground="sunken" inset centered status="Drag to move" testId={`${id}-preview`}>
    <Box sx={{ width: 200, height: 120 }}>{demoPreview}</Box>
  </PreviewFrame>
);

/** The gallery's frame has no height of its own: give the demo one, as a screen's body would. */
const room = (node: ReactNode) => <Box sx={{ height: 480, display: "flex", flexDirection: "column" }}>{node}</Box>;

const gallery: GalleryModule = {
  section: "surfaces",
  title: "WorkspaceColumns",
  demos: [
    {
      name: "Three columns — settings, the preview, the result (each scrolls on its own; narrow the window to stack them)",
      render: () =>
        room(
          <WorkspaceColumns
            start={settings("gallery-workspace-three")}
            main={preview("gallery-workspace-three")}
            end={results("gallery-workspace-three")}
            labels={{ start: "Settings", end: "Result" }}
            testId="gallery-workspace-three"
          />,
        ),
    },
    {
      name: "Two columns — the preview, and one column of settings over the result held at its foot",
      render: () =>
        room(
          <WorkspaceColumns
            layout="two"
            start={settings("gallery-workspace-two")}
            main={preview("gallery-workspace-two")}
            end={results("gallery-workspace-two")}
            labels={{ side: "Settings and result" }}
            testId="gallery-workspace-two"
          />,
        ),
    },
    {
      name: "Narrower side columns (240 px)",
      render: () =>
        room(
          <WorkspaceColumns
            start={settings("gallery-workspace-narrow", 2)}
            main={preview("gallery-workspace-narrow")}
            end={results("gallery-workspace-narrow")}
            startWidth={240}
            endWidth={240}
            testId="gallery-workspace-narrow"
          />,
        ),
    },
  ],
};

export default gallery;
