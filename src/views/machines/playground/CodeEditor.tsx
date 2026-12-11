import { useEffect, useRef } from "react";
import Box from "@mui/material/Box";
import { useTheme, type Theme } from "@mui/material/styles";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { javascript } from "@codemirror/lang-javascript";
import { bracketMatching, HighlightStyle, indentOnInput, syntaxHighlighting } from "@codemirror/language";
import { EditorSelection, EditorState } from "@codemirror/state";
import { drawSelection, EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers } from "@codemirror/view";
import { tags } from "@lezer/highlight";

import { ForceLTR, paletteVar } from "../../../design-system/theme";

/** A place to move the cursor to (an error's); `n` changes to ask again for the same place. */
export type Reveal = { line: number; column?: number; n: number };

/**
 * The editor's look, from the theme: CSS variables (`paletteVar`), so it follows light and dark — and every theme —
 * with no reconfiguring. Syntax in the theme's text colours: keywords in the primary colour, comments secondary,
 * strings italic (no colour the contrast test doesn't vouch for).
 */
function editorTheme(theme: Theme) {
  const v = (key: string) => paletteVar(theme, key);
  return [
    EditorView.theme({
      "&": { color: v("text.primary"), backgroundColor: v("background.paper"), height: "100%", fontSize: "13px" },
      ".cm-scroller": { fontFamily: theme.typography.fontFamilyMonospace ?? "monospace", lineHeight: "1.5" },
      ".cm-content": { caretColor: v("text.primary") },
      ".cm-cursor, .cm-dropCursor": { borderLeftColor: v("text.primary") },
      ".cm-gutters": { backgroundColor: v("background.sunken"), color: v("text.secondary"), borderInlineEnd: `1px solid ${v("divider")}` },
      ".cm-activeLine": { backgroundColor: v("action.hover") },
      ".cm-activeLineGutter": { backgroundColor: v("action.selected"), color: v("text.primary") },
      "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection": { backgroundColor: v("action.selected") },
      "&.cm-focused": { outline: `2px solid ${v("primary.main")}`, outlineOffset: "-2px" },
      ".cm-matchingBracket": { backgroundColor: v("action.selected"), outline: `1px solid ${v("text.secondary")}` },
    }),
    syntaxHighlighting(
      HighlightStyle.define([
        { tag: [tags.keyword, tags.controlKeyword, tags.moduleKeyword, tags.definitionKeyword], color: v("primary.main"), fontWeight: "600" },
        { tag: [tags.comment, tags.lineComment, tags.blockComment], color: v("text.secondary"), fontStyle: "italic" },
        { tag: [tags.string, tags.special(tags.string)], fontStyle: "italic" },
        { tag: [tags.number, tags.bool, tags.null], color: v("primary.main") },
        { tag: [tags.typeName, tags.className], color: v("text.secondary") },
      ]),
    ),
  ];
}

/**
 * **A code editor** (CodeMirror 6) for the playground's machine: TypeScript highlighting, line numbers, undo,
 * bracket matching, the theme's colours. Controlled loosely: typing reports `onChange`; a new `value` from outside
 * (an example picked) replaces the text. Tab is left to move the focus (no tab trap); left to right whatever the
 * language (`ForceLTR`). `reveal` moves the cursor to a line (an error's) and focuses the editor. `readOnly` (read
 * when it mounts: a host that switches it gives the editor a new `key`) keeps the text as it is, still focusable,
 * selectable and searchable, and says so (`aria-readonly`).
 */
export default function CodeEditor({
  value,
  onChange,
  label,
  reveal,
  readOnly = false,
  testId,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  reveal?: Reveal;
  readOnly?: boolean;
  testId: string;
}) {
  const theme = useTheme();
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // The view, made once per mount (its text after that is pushed in by the effect below).
  useEffect(() => {
    const host = hostRef.current;
    if (host === null) return;
    const view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightActiveLine(),
          drawSelection(),
          history(),
          indentOnInput(),
          bracketMatching(),
          javascript({ typescript: true }),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          editorTheme(theme),
          EditorView.contentAttributes.of({ "aria-label": label, ...(readOnly ? { "aria-readonly": "true" } : {}) }),
          EditorState.readOnly.of(readOnly),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) onChangeRef.current(update.state.doc.toString());
          }),
        ],
      }),
    });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // The text and the theme are read once here: the text's later changes go through the effect below, and the
    // theme's colours are CSS variables, which follow light and dark by themselves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A value from outside (an example) replaces the text; the editor's own edits already match it.
  useEffect(() => {
    const view = viewRef.current;
    if (view === null || view.state.doc.toString() === value) return;
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } });
  }, [value]);

  useEffect(() => {
    const view = viewRef.current;
    if (view === null || reveal === undefined) return;
    const line = view.state.doc.line(Math.min(Math.max(1, reveal.line), view.state.doc.lines));
    const pos = Math.min(line.to, line.from + Math.max(0, (reveal.column ?? 1) - 1));
    view.dispatch({ selection: EditorSelection.cursor(pos), effects: EditorView.scrollIntoView(pos, { y: "center" }) });
    view.focus();
  }, [reveal]);

  return (
    <ForceLTR>
      <Box
        ref={hostRef}
        dir="ltr"
        data-testid={testId}
        sx={{ height: "100%", minHeight: 0, border: 1, borderColor: "divider", borderRadius: 1, overflow: "hidden", "& .cm-editor": { height: "100%" } }}
      />
    </ForceLTR>
  );
}
