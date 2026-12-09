import type { SettingField } from "../../mdxEditor/componentSettings";
import { localizedTextOf } from "../../lib/localizedText";
import { BLOG_FOLDERS } from "./articles";
import { MDX_EMBEDS } from "./mdxComponents";

/**
 * **What the MDX editor offers of the Blog's embeds** (`.claude/rules/mdx-editor.md`) —
 * one entry per `MDX_EMBEDS` entry, in its order: how the editor's
 * Components dialog names it, the markup it inserts, and its props as a
 * form. App-owned, beside the embed list, so an app adding an embed (or a
 * domain one from `src/blocks/`) adds its editor entry here too; the editor
 * itself (`src/mdxEditor/`) knows no component by name but `ArticleImage`,
 * which its Images dialog writes.
 *
 * Only the editor imports this file, and the editor is dev-only, so none of
 * it ships. `mdxEditorComponents.test.ts` holds `EDITOR_ENTRIES` to
 * `MDX_EMBEDS` — an embed added without its entry fails it — and checks
 * every snippet compiles; until the entry is written the editor still
 * offers the embed, under its own name, inserting its `example` with no
 * form.
 *
 * Words are English: the editor is a developer's tool (`design-system.md` §4).
 */

/** One embed as the editor offers it. */
export type EditorComponent = {
  /** The tag an article writes — an `MDX_EMBEDS` name. */
  name: string;
  /** What it shows, in a few words — the Components dialog's list. */
  label: string;
  /** What it is for, in a line — `MDX_EMBEDS`'s description. */
  summary: string;
  /** The markup the Components dialog inserts, fresh each time it is asked. */
  snippet: () => string;
  /** Its props as a form — read from its markup and written back (`componentSettings.ts`); a prop not listed is kept as written. */
  settings: readonly SettingField[];
  /** Put in through the editor's Images dialog (it writes the file and its import), not Components. */
  viaImages?: boolean;
};

/** The image component, which the editor's Images dialog writes. */
export const IMAGE_COMPONENT = "ArticleImage";

/** Every folder of the Blog, as a choice — `NavCards`'s `folder`. */
const folderOptions = () =>
  BLOG_FOLDERS.map((folder) => ({ value: folder.path, label: `${localizedTextOf(folder.title, "en").text} (${folder.path})` }));

/** Each embed's editor entry, by its name — what `MDX_EMBEDS` does not say. */
const EDITOR_ENTRIES: Readonly<Record<string, Omit<EditorComponent, "name" | "summary">>> = {
  ArticleImage: {
    label: "An image beside the article",
    // The Images dialog writes the real one; this is what it starts from.
    snippet: () => '<ArticleImage src={photo} alt="What it shows" />',
    viaImages: true,
    settings: [
      { prop: "alt", kind: "text", keepEmpty: true, label: "Alt text", help: "What the image shows, for a reader who cannot see it. Empty: decorative, said by no one." },
      { prop: "caption", kind: "text", label: "Caption", help: "A line under the image, seen by everyone." },
      { prop: "width", kind: "slider", label: "Width", min: 10, max: 100, step: 5, unit: "%", none: 100, help: "Of the article's column." },
      { prop: "maxHeight", kind: "slider", label: "Height at most", min: 10, max: 100, step: 5, unit: "vh", none: 100, help: "Of the window's height — 100 for no limit." },
      {
        prop: "align",
        kind: "choice",
        label: "Placed",
        none: "In the middle",
        options: [
          { value: "start", label: "At the start of the line" },
          { value: "end", label: "At its end" },
        ],
      },
      { prop: "fit", kind: "choice", label: "Kept to its height by", none: "Showing all of it", options: [{ value: "cover", label: "Cropping it to fill" }] },
      { prop: "rounded", kind: "switch", on: false, label: "Rounded corners" },
      { prop: "border", kind: "switch", on: false, label: "A thin border" },
      { prop: "shadow", kind: "switch", on: false, label: "A shadow" },
    ],
  },
  EmbedRow: {
    label: "Things side by side",
    snippet: () => "<EmbedRow>\n\nThe first column.\n\nThe second column.\n\n</EmbedRow>",
    settings: [{ prop: "columns", kind: "number", label: "Columns", placeholder: "2", help: "Empty: one per thing inside it. One column on a narrow screen." }],
  },
  NavCards: {
    label: "A folder's articles as cards",
    snippet: () => `<NavCards folder="${BLOG_FOLDERS[0]?.path ?? ""}" />`,
    get settings() {
      return [{ prop: "folder", kind: "choice", label: "Folder", none: "The whole Blog", options: folderOptions() }] satisfies SettingField[];
    },
  },
  RecentArticles: {
    label: "The latest articles as cards",
    snippet: () => "<RecentArticles count={3} />",
    settings: [{ prop: "count", kind: "number", label: "How many", placeholder: "3", help: "The most recent dated articles, newest first. Empty: 3." }],
  },
};

/** The embeds' names `EDITOR_ENTRIES` describes — for the test that none is stale. */
export const DESCRIBED_EMBEDS: readonly string[] = Object.keys(EDITOR_ENTRIES);

/** An embed's markup from its example — the example's last element, its imports left out (an image's `import`). */
const exampleSnippet = (example: string) => example.replace(/^import[^\n]*\n+/gm, "").trim();

/** **The registry** — every embed, in `MDX_EMBEDS`'s order. */
export const MDX_EDITOR_COMPONENTS: readonly EditorComponent[] = MDX_EMBEDS.map((embed) => ({
  name: embed.name,
  summary: embed.description,
  ...(EDITOR_ENTRIES[embed.name] ?? { label: embed.name, snippet: () => exampleSnippet(embed.example), settings: [] }),
}));

/** One embed's entry, by its tag. */
export const editorComponentOf = (name: string): EditorComponent | undefined => MDX_EDITOR_COMPONENTS.find((component) => component.name === name);
