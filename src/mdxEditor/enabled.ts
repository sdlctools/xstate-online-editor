/**
 * **Whether the MDX editor is in this build** (`.claude/rules/mdx-editor.md`) —
 * only under `yarn mdx-editor` (`vite --mode mdx-editor`, which reads
 * `.env.mdx-editor`: `VITE_MDX_EDITOR=1`), never in plain `yarn dev`, never
 * in a production build: `import.meta.env.DEV` is the literal `false` there,
 * so its routes, its sidebar entries and the code behind them are dropped.
 * The one switch the app reads; `plugins/mdxEditorStorage.ts` reads the same
 * variable on the server's side.
 */
export const MDX_EDITOR_ENABLED: boolean = import.meta.env.DEV && import.meta.env.VITE_MDX_EDITOR === "1";
