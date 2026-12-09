import Box from "@mui/material/Box";

import type { GalleryModule } from "../../../gallery/types";
import type { PatternSectionId } from "../../sections";
import MarkdownText from "./MarkdownText";

const DOCUMENT = `# Saved searches

A reader can **save a search** and find it again in the sidebar. See [the guide](https://example.com/guide) or [the list](/items).

## Decisions

1. **One table**, not one per kind of search.
2. **Shared searches are read-only** for everyone but their owner.

| Field | Meaning |
|---|---|
| \`name\` | what the reader calls it |
| \`query\` | the search, as typed |

- [x] The table and its migration
- [ ] The sidebar's entry

\`\`\`bash
yarn test:run --project unit
\`\`\`

> A quote: the words of someone else.
`;

const LONG_CODE = "```ts\nexport const savedSearchRoute = { path: \"/searches/:id\", lazy: () => import(\"./views/searches/SearchMain\"), handle: { title: \"pages.search\" } };\n```";

const DIAGRAM = "```mermaid\nflowchart LR\n  typed[\"Typed\"] --> saved[\"Saved\"] --> shared[\"Shared\"]\n```";

const DIAGRAM_LABELS = { diagram: "Diagram", source: "Show the source", error: "This diagram can't be drawn" };

const gallery: GalleryModule<PatternSectionId> = {
  section: "content",
  title: "MarkdownText",
  demos: [
    {
      name: "A document: headings one level down, lists, a table, task lists, code, a quote",
      render: () => <MarkdownText markdown={DOCUMENT} taskLabels={{ done: "Done:", open: "To do:" }} codeLabel="Code" tableLabel="Table" testId="gallery-markdown" />,
    },
    {
      name: "Web links in a new tab, which they say to a screen reader",
      render: () => <MarkdownText markdown={"Read [the guide](https://example.com/guide) first."} newTabLabel="(opens in a new tab)" testId="gallery-markdown-new-tab" />,
    },
    {
      name: "A long code line scrolls (named by codeLabel) or, with no name, wraps",
      render: () => (
        <Box sx={{ display: "grid", gap: 2, maxWidth: 520 }}>
          <MarkdownText markdown={LONG_CODE} codeLabel="Code" testId="gallery-markdown-scroll" />
          <MarkdownText markdown={LONG_CODE} testId="gallery-markdown-wrap" />
        </Box>
      ),
    },
    { name: "A fenced mermaid block, drawn (given diagramLabels)", render: () => <MarkdownText markdown={DIAGRAM} diagramLabels={DIAGRAM_LABELS} testId="gallery-markdown-diagram" /> },
    { name: "Dense: body2, for a conversation's messages", render: () => <MarkdownText markdown={"**Done.** The table is in; the sidebar's entry is next.\n\n- one\n- two"} dense testId="gallery-markdown-dense" /> },
    {
      name: "Hebrew text reads right to left (dir=auto); code stays left to right",
      render: () => <MarkdownText markdown={"## דרישות\n\nלהריץ את הבדיקות: `yarn test:run`.\n\n- ראשון\n- שני\n\n```bash\nyarn build\n```"} codeLabel="קוד" testId="gallery-markdown-he" />,
    },
    {
      name: "Unsafe content stays text: no HTML, no scripts, no javascript: links",
      render: () => <MarkdownText markdown={"<b>raw html</b> is dropped; {1 + 1} is text; [a link](javascript:alert(1)) is only its words."} testId="gallery-markdown-unsafe" />,
    },
    {
      name: "htmlAsText: raw HTML shown as its text, for Markdown stored as text",
      render: () => <MarkdownText markdown={"Approved by <user>, <when>; <b>raw html</b> reads as written."} htmlAsText testId="gallery-markdown-html-as-text" />,
    },
  ],
};

export default gallery;
