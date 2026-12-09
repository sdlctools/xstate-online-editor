import Button from "@mui/material/Button";

import WithState from "../../../gallery/WithState";
import type { GalleryModule } from "../../../gallery/types";
import type { PatternSectionId } from "../../sections";
import MarkdownField from "./MarkdownField";

const LABELS = { write: "Write", preview: "Preview", nothing: "Nothing to preview yet.", tabs: "Description editor" };

const DESCRIPTION = `# Saved searches

## Goal
A reader finds a search again without typing it.

## Done when
- [ ] A saved search shows in the sidebar
- [ ] Opening it runs it
`;

const gallery: GalleryModule<PatternSectionId> = {
  section: "content",
  title: "MarkdownField",
  demos: [
    {
      name: "A description to write, with Preview and an action beside the tabs",
      render: () => (
        <WithState initial={DESCRIPTION}>
          {(value, setValue) => (
            <MarkdownField
              label="Description"
              value={value}
              onChange={setValue}
              labels={LABELS}
              taskLabels={{ done: "Done:", open: "To do:" }}
              helperText="Markdown: headings, lists, tables and code."
              actions={
                <Button size="small" variant="outlined">
                  Load from file
                </Button>
              }
              testId="gallery-markdown-field"
            />
          )}
        </WithState>
      ),
    },
    {
      name: "Empty: Preview says there is nothing yet",
      render: () => <WithState initial="">{(value, setValue) => <MarkdownField label="Description" value={value} onChange={setValue} labels={LABELS} rows={6} testId="gallery-markdown-field-empty" />}</WithState>,
    },
    {
      name: "Hebrew text reads right to left",
      render: () => (
        <WithState initial={"## מטרה\n\nלמצוא שוב חיפוש בלי להקליד אותו."}>
          {(value, setValue) => (
            <MarkdownField label="תיאור" value={value} onChange={setValue} labels={{ write: "כתיבה", preview: "תצוגה", nothing: "אין מה להציג.", tabs: "עורך התיאור" }} rows={6} testId="gallery-markdown-field-he" />
          )}
        </WithState>
      ),
    },
    { name: "Disabled", render: () => <MarkdownField label="Description" value={DESCRIPTION} onChange={() => {}} labels={LABELS} rows={6} disabled testId="gallery-markdown-field-disabled" /> },
  ],
};

export default gallery;
