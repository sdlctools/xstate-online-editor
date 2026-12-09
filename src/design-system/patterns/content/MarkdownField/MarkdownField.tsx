import { useId, useState, type ElementType, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

import type { VisibleLabel } from "../../../components/a11y";
import { TextInputField } from "../../../components/forms";
import { PanelTabs, tabPanelProps } from "../../../components/tabs";
import { MarkdownText } from "../MarkdownText";
import type { MermaidDiagramLabels } from "../MermaidDiagram";

export type MarkdownFieldLabels = {
  /** The tab with the text box ("Write"). */
  write: string;
  /** The tab that draws the text ("Preview"). */
  preview: string;
  /** Shown in Preview while the text is blank ("Nothing to preview yet."). */
  nothing: string;
  /** The tab strip's accessible name ("Description editor"). */
  tabs: string;
};

export type MarkdownFieldProps = {
  /** The text box's label. */
  label: VisibleLabel;
  value: string;
  onChange: (value: string) => void;
  labels: MarkdownFieldLabels;
  /** A caption under the text box. */
  helperText?: ReactNode;
  /** Beside the tabs, at the inline end: a "Load from file" button, say. */
  actions?: ReactNode;
  /** How many lines the box starts at (it grows to twice that, then scrolls). Absent, 12. */
  rows?: number;
  disabled?: boolean;
  /** What an in-app link renders through in Preview (react-router's `Link`). */
  internalLink?: ElementType;
  /** Preview's web links open a new tab and say so in these words (`MarkdownText`'s `newTabLabel`). */
  newTabLabel?: string;
  /** What a screen reader hears for a task list's box in Preview. */
  taskLabels?: { done: string; open: string };
  /** The words of a drawn diagram in Preview (`MarkdownText`'s `diagramLabels`). */
  diagramLabels?: MermaidDiagramLabels;
  /** The name of a code block in Preview while it scrolls sideways; absent, it wraps. */
  codeLabel?: string;
  /** The name of a table in Preview while it scrolls sideways; absent, its cells wrap. */
  tableLabel?: string;
  /**
   * The field's id; the text box is `-input`, the tabs `-tabs`
   * (`-tabs-tab-write`, `-tabs-tab-preview`), the drawn text `-preview`.
   */
  testId: string;
};

/**
 * **Markdown to write, with a preview**: two tabs over one area — Write (a
 * `TextInputField` of `rows` lines in the theme's monospace face, its words
 * in the reader's direction) and Preview (`MarkdownText`, the same drawing as
 * the page that shows it later). The text is the host's; switching tabs keeps
 * it. Each panel is named by its tab.
 */
function MarkdownField({
  label,
  value,
  onChange,
  labels,
  helperText,
  actions,
  rows = 12,
  disabled = false,
  internalLink,
  newTabLabel,
  taskLabels,
  diagramLabels,
  codeLabel,
  tableLabel,
  testId,
}: MarkdownFieldProps) {
  const idPrefix = `md-${useId().replace(/[^a-zA-Z0-9-]/g, "")}`;
  const [tab, setTab] = useState<"write" | "preview">("write");
  return (
    <Stack sx={{ gap: 1, minWidth: 0 }} data-testid={testId}>
      <Stack direction="row" sx={{ alignItems: "flex-end", gap: 1 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <PanelTabs
            tabs={[
              { id: "write", label: labels.write },
              { id: "preview", label: labels.preview },
            ]}
            value={tab}
            onChange={(id) => setTab(id === "preview" ? "preview" : "write")}
            fullWidth={false}
            ariaLabel={labels.tabs}
            idPrefix={idPrefix}
            testId={`${testId}-tabs`}
          />
        </Box>
        {actions}
      </Stack>
      {tab === "write" ? (
        <Box {...tabPanelProps(idPrefix, "write")} sx={{ pt: 1 }}>
          <TextInputField
            label={label}
            value={value}
            onChange={onChange}
            helperText={helperText}
            disabled={disabled}
            multiline
            rows={rows}
            monospace
            dir="auto"
            testId={`${testId}-input`}
          />
        </Box>
      ) : (
        <Box
          {...tabPanelProps(idPrefix, "preview")}
          sx={(theme) => ({ border: 1, borderColor: "divider", borderRadius: 1, p: 2, minHeight: theme.spacing(rows * 2.5), overflow: "auto" })}
        >
          {value.trim() === "" ? (
            <Typography data-testid={`${testId}-preview-empty`} sx={{ color: "text.secondary" }}>
              {labels.nothing}
            </Typography>
          ) : (
            <MarkdownText
              markdown={value}
              internalLink={internalLink}
              newTabLabel={newTabLabel}
              taskLabels={taskLabels}
              diagramLabels={diagramLabels}
              codeLabel={codeLabel}
              tableLabel={tableLabel}
              testId={`${testId}-preview`}
            />
          )}
        </Box>
      )}
    </Stack>
  );
}

export default MarkdownField;
