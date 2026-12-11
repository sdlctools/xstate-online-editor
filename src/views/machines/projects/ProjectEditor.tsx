import { useEffect, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useColorScheme, useTheme } from "@mui/material/styles";
import { useTranslation } from "react-i18next";

import { ForceLTR, monospaceOf } from "../../../design-system/theme";
import { editorThemeOf, loaderMarkerOf, type EditorPalette, type ProjectEditorHost } from "./editorSetup";
import { ENTRY_FILE, type ProjectFiles } from "./projectFiles";

/** A place to move the cursor to (an error's); `n` changes to ask again for the same place. */
export type Reveal = { line: number; column?: number; n: number };

/**
 * **The Code tab's editor: Monaco**, used directly through a wrapper of our own (no `@monaco-editor/react`). Monaco
 * is loaded the first time it shows (`monacoHost.ts`, a dynamic import: a chunk of its own), a line saying so
 * meanwhile; what it is told is worked out in `editorSetup.ts`.
 *
 * - **Every file of the project is a model** (`root`: the project's folder among them), so TypeScript sees the whole
 *   project: types, completion and errors across files, and **go to definition** into another file, which opens it
 *   here as a file tab does (`onOpen`: the page moves the address) and shows the place. XState's and the
 *   evaluator's own types are there too: hovering `setup` shows XState's.
 * - **Edits**: the reader's, in any file (a rename edits several), go to `onEdit` — a clone's autosave and reload.
 *   The page's files are written into the models when they change from outside (`outside`: the project opened, a
 *   file added, Reset changes), never for a keystroke's own change.
 * - **Read only** (a shipped example): Monaco's own, its message ours (the banner's words).
 * - **The loader's error** is a marker on its file, beside TypeScript's own (`error`, worded as the page words it).
 * - **The look follows the app's**: light or dark and the theme's palette (`editorThemeOf`), its monospace font;
 *   folding, find and replace (Ctrl+F, Ctrl+H), multi-cursor (Alt+click), bracket pairs in the series colours; no
 *   minimap, no word wrap. Left to right whatever the language (`ForceLTR`).
 * - **Accessibility**: the editor's name is `label` ("The code of main.ts"); Monaco's screen-reader support stays on
 *   (`accessibilitySupport: "auto"`, Alt+F1 for its help). **Tab** inserts a tab, as in any code editor: **Ctrl+M**
 *   (⌃⇧M on a Mac) switches Tab to moving the focus, and back.
 * - `reveal` moves the cursor to a line of the file on screen (an error's) and focuses the editor.
 */
export default function ProjectEditor({
  root,
  files,
  outside,
  active,
  readOnly,
  label,
  reveal,
  error,
  errorMessage,
  onEdit,
  onOpen,
  testId,
}: {
  root: string;
  files: ProjectFiles;
  outside: boolean;
  active: string;
  readOnly: boolean;
  label: string;
  reveal?: Reveal;
  error: { file?: string; line?: number; column?: number } | null;
  errorMessage: string;
  onEdit: (path: string, text: string) => void;
  onOpen: (path: string) => void;
  testId: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { mode, systemMode } = useColorScheme();
  const scheme = (mode === "system" ? systemMode : mode) === "dark" ? "dark" : "light";
  const hostRef = useRef<HTMLDivElement>(null);
  const [editor, setEditor] = useState<ProjectEditorHost | null>(null);
  const [failed, setFailed] = useState(false);
  const callbacks = useRef({ onEdit, onOpen });
  useEffect(() => {
    callbacks.current = { onEdit, onOpen };
  }, [onEdit, onOpen]);

  // Monaco, loaded once for the page (the import is cached), and an editor of it per mount.
  useEffect(() => {
    let live = true;
    let made: ProjectEditorHost | null = null;
    import("./monacoHost").then(
      ({ createProjectEditor }) => {
        if (!live || hostRef.current === null) return;
        made = createProjectEditor(hostRef.current, {
          onEdit: (path, text) => callbacks.current.onEdit(path, text),
          onOpen: (path) => callbacks.current.onOpen(path),
        });
        setEditor(made);
      },
      () => {
        if (live) setFailed(true);
      },
    );
    return () => {
      live = false;
      made?.dispose();
    };
  }, []);

  // The files, then the file on screen (in this order: a file just added has its model before it is shown). An editor
  // just made takes the page's files as they are; after that, only a change from outside is written.
  const synced = useRef<ProjectEditorHost | null>(null);
  useEffect(() => {
    if (editor === null) return;
    editor.setFiles(root, files, outside || synced.current !== editor);
    synced.current = editor;
  }, [editor, root, files, outside]);
  useEffect(() => {
    editor?.show(active);
  }, [editor, active, root, files]);

  const fontFamily = monospaceOf(theme);
  const readOnlyMessage = t("machines.projects.readOnly");
  useEffect(() => {
    editor?.setOptions({ readOnly, ariaLabel: label, readOnlyMessage, fontFamily });
  }, [editor, readOnly, label, readOnlyMessage, fontFamily]);

  // The scheme in use's palette (its raw colours: Monaco reads no CSS variable), again on every switch.
  const schemes = (theme as { colorSchemes?: Partial<Record<"light" | "dark", { palette: EditorPalette }>> }).colorSchemes;
  const palette: EditorPalette = schemes?.[scheme]?.palette ?? theme.palette;
  useEffect(() => {
    editor?.setTheme(editorThemeOf(palette, scheme));
  }, [editor, palette, scheme]);

  useEffect(() => {
    editor?.setLoaderMarker(loaderMarkerOf(error, errorMessage, files, ENTRY_FILE));
  }, [editor, error, errorMessage, files]);

  useEffect(() => {
    if (reveal !== undefined) editor?.reveal(reveal.line, reveal.column);
  }, [editor, reveal]);

  return (
    <ForceLTR>
      {/* `monaco-component`: Monaco's theme colours are CSS variables on its own classes, and its context menu is drawn
          beside the editor (in a shadow root, inheriting them only from here), not inside it. */}
      <Box className="monaco-component" dir="ltr" data-testid={testId} sx={{ position: "relative", height: "100%", minHeight: 0, border: 1, borderColor: "divider", borderRadius: 1, overflow: "hidden" }}>
        <Box ref={hostRef} sx={{ position: "absolute", inset: 0 }} />
        {editor === null && (
          <Typography variant="body2" role="status" sx={{ position: "absolute", insetBlockStart: 0, insetInlineStart: 0, p: 1.5, color: failed ? "error.main" : "text.secondary" }}>
            {t(failed ? "machines.projects.editorFailed" : "machines.projects.editorLoading")}
          </Typography>
        )}
      </Box>
    </ForceLTR>
  );
}
