/**
 * **Monaco, for the Code tab**: the one module that imports `monaco-editor`, loaded when the Code tab first shows
 * (`ProjectEditor.tsx` imports it dynamically), so the editor is a chunk of its own, out of the page's. jsdom can't run
 * Monaco: the page's tests mock this module (`src/test/fakeMonacoHost.ts`), and what can be worked out without it is
 * in `editorSetup.ts`, tested there.
 *
 * - **Trimmed** to what a code pane needs, through Monaco's tree-shakeable entries (0.56+): the editor core
 *   (`monaco-editor/editor`), its features (`features/register.all`: folding, find and replace, multi-cursor, hover,
 *   suggest, go to definition and references, rename, code actions, sticky scroll…), and two languages —
 *   TypeScript/JavaScript (their grammar and the TypeScript service) and JSON — rather than the full entry's eighty.
 *   The features are all registered up front on purpose: the languages' worker manager imports every one of them
 *   anyway (`internal/common/workers.js`), and a feature registered after the first editor is made fails (code lens:
 *   "depends on UNKNOWN service"), so a shorter list saves nothing and breaks.
 * - **Workers the Vite way** (`?worker`): the editor's own, TypeScript's (for `typescript` and `javascript`) and
 *   JSON's, through `self.MonacoEnvironment.getWorker`.
 * - **A model per project file** at `file:///<root>/<path>` (`editorSetup.ts`), every one synced to the TypeScript
 *   worker at once (`setEagerModelSync`), so an import between files resolves: types on hover, completion and
 *   errors across files, go to definition into another file. The models are one project's at a time, kept while
 *   the Code tab is left (undo survives) and disposed when another project's are set.
 * - **The bare modules' types** as extra libraries (`editorTypes.ts`): XState's own declarations under
 *   `file:///node_modules/xstate/`, the evaluator's under `@settle/evaluator`.
 * - **Go to definition into another file** goes through the editor opener (`registerEditorOpener`): a file of the
 *   project open is handed to the page (`onOpen`, which moves the address to it, as a file tab would), and the place
 *   is revealed once the page shows it; anything else (XState's declarations) is left to the peek view.
 */
import * as monaco from "monaco-editor/editor";
import "monaco-editor/features/register.all";
// The languages: TypeScript's and JavaScript's grammars, their service (below), JSON's grammar and service.
import "monaco-editor/languages/definitions/typescript/register";
import "monaco-editor/languages/definitions/javascript/register";
import "monaco-editor/languages/features/json/register";
import { typescriptDefaults, type CompilerOptions } from "monaco-editor/languages/features/typescript/register";
import EditorWorker from "monaco-editor/editor/editor.worker?worker";
import JsonWorker from "monaco-editor/languages/features/json/json.worker?worker";
import TsWorker from "monaco-editor/languages/features/typescript/ts.worker?worker";

import {
  EDITOR_COMPILER_OPTIONS,
  EDITOR_THEME_NAME,
  languageOf,
  LOADER_MARKER_OWNER,
  modelPath,
  projectPathOf,
  type CreateProjectEditor,
  type EditorCallbacks,
  type LoaderMarker,
} from "./editorSetup";
import { EDITOR_EXTRA_LIBS } from "./editorTypes";
import type { ProjectFiles } from "./projectFiles";

// ─── Once per page ───────────────────────────────────────────────────────────────────────────────────────────────────

self.MonacoEnvironment = {
  getWorker(_workerId, label) {
    if (label === "typescript" || label === "javascript") return new TsWorker();
    if (label === "json") return new JsonWorker();
    return new EditorWorker();
  },
};

typescriptDefaults.setCompilerOptions(EDITOR_COMPILER_OPTIONS as unknown as CompilerOptions);
typescriptDefaults.setEagerModelSync(true);
typescriptDefaults.setExtraLibs(EDITOR_EXTRA_LIBS);

/** The models of the project whose files were set last: its root, and a model per path. */
const models = { root: null as string | null, byPath: new Map<string, monaco.editor.ITextModel>() };
/** The loader's marker, set again on a model made after it. */
let loaderMarker: LoaderMarker | null = null;
/** Set while the page's files are written into the models, so that change isn't reported back as an edit. */
let writing = false;

/** The editor on screen (one at a time: the Code tab's), told of the reader's edits and of a file to open. */
let mounted: { callbacks: EditorCallbacks; pending: { path: string; place: monaco.IRange | monaco.IPosition | undefined } | null } | null = null;

monaco.editor.registerEditorOpener({
  openCodeEditor(_source, resource, selectionOrPosition) {
    if (mounted === null || models.root === null || resource.scheme !== "file") return false;
    const path = projectPathOf(models.root, resource.path);
    if (path === null || !models.byPath.has(path)) return false;
    mounted.pending = { path, place: selectionOrPosition };
    mounted.callbacks.onOpen(path);
    return true;
  },
});

function applyLoaderMarker() {
  for (const [path, model] of models.byPath) {
    const own = loaderMarker !== null && loaderMarker.path === path ? [loaderMarker] : [];
    monaco.editor.setModelMarkers(
      model,
      LOADER_MARKER_OWNER,
      own.map(({ path: _path, ...place }) => ({ ...place, severity: monaco.MarkerSeverity.Error, source: "Settle" })),
    );
  }
}

function setFiles(root: string, files: ProjectFiles, overwrite: boolean) {
  if (models.root !== root) {
    for (const model of models.byPath.values()) model.dispose();
    models.byPath.clear();
    models.root = root;
  }
  for (const [path, model] of models.byPath) {
    if (!Object.hasOwn(files, path)) {
      model.dispose();
      models.byPath.delete(path);
    }
  }
  writing = true;
  try {
    for (const [path, text] of Object.entries(files)) {
      const model = models.byPath.get(path);
      if (model === undefined) {
        const uri = monaco.Uri.from({ scheme: "file", path: modelPath(root, path) });
        monaco.editor.getModel(uri)?.dispose();
        const made = monaco.editor.createModel(text, languageOf(path), uri);
        made.onDidChangeContent(() => {
          if (!writing) mounted?.callbacks.onEdit(path, made.getValue());
        });
        models.byPath.set(path, made);
      } else if (overwrite && model.getValue() !== text) {
        // An edit, not a new text: Reset changes can be undone in the editor.
        model.pushEditOperations([], [{ range: model.getFullModelRange(), text }], () => null);
      }
    }
  } finally {
    writing = false;
  }
  applyLoaderMarker();
}

// ─── An editor ───────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * **The Code tab's editor** in `container`: one Monaco editor whose model is the file on screen. Its options are
 * the Code tab's: folding, find and replace, multi-cursor, bracket pairs coloured, no minimap (a narrow pane), no
 * word wrap, overflowing widgets (hovers, suggestions) placed over the page rather than clipped by the pane.
 */
export const createProjectEditor: CreateProjectEditor = (container, callbacks) => {
  const editor = monaco.editor.create(container, {
    model: null,
    theme: EDITOR_THEME_NAME,
    automaticLayout: true,
    minimap: { enabled: false },
    wordWrap: "off",
    folding: true,
    showFoldingControls: "mouseover",
    bracketPairColorization: { enabled: true },
    guides: { bracketPairs: "active", indentation: true },
    matchBrackets: "always",
    multiCursorModifier: "alt",
    fontSize: 13,
    lineHeight: 1.5,
    tabSize: 2,
    scrollBeyondLastLine: false,
    renderLineHighlight: "all",
    fixedOverflowWidgets: true,
    accessibilitySupport: "auto",
  });
  const own: NonNullable<typeof mounted> = { callbacks, pending: null };
  mounted = own;
  /** Each file's scroll and cursor, kept while another is on screen. */
  const viewStates = new Map<string, monaco.editor.ICodeEditorViewState | null>();
  let shown: string | null = null;
  // The theme's fonts may arrive after the editor measured its text.
  void document.fonts?.ready.then(() => monaco.editor.remeasureFonts());

  return {
    setFiles,
    show(path) {
      const model = models.byPath.get(path);
      if (model === undefined) return;
      if (editor.getModel() !== model) {
        if (shown !== null) viewStates.set(shown, editor.saveViewState());
        editor.setModel(model);
        const state = viewStates.get(path);
        if (state) editor.restoreViewState(state);
        shown = path;
      }
      const pending = own.pending;
      if (pending !== null && pending.path === path) {
        own.pending = null;
        if (pending.place !== undefined) {
          if ("startLineNumber" in pending.place) {
            editor.setSelection(pending.place);
            editor.revealRangeInCenterIfOutsideViewport(pending.place);
          } else {
            editor.setPosition(pending.place);
            editor.revealPositionInCenterIfOutsideViewport(pending.place);
          }
        }
        editor.focus();
      }
    },
    setOptions({ readOnly, ariaLabel, readOnlyMessage, fontFamily }) {
      editor.updateOptions({ readOnly, domReadOnly: readOnly, readOnlyMessage: { value: readOnlyMessage }, ariaLabel, fontFamily });
      // Monaco's input (its EditContext `textbox`, or its textarea) doesn't say it is read only: said here, as the
      // CodeMirror editor before it did.
      for (const input of container.querySelectorAll('[role="textbox"], textarea')) {
        if (readOnly) input.setAttribute("aria-readonly", "true");
        else input.removeAttribute("aria-readonly");
      }
      void document.fonts?.ready.then(() => monaco.editor.remeasureFonts());
    },
    reveal(line, column) {
      const position = { lineNumber: line, column: column ?? 1 };
      editor.setPosition(position);
      editor.revealPositionInCenter(position);
      editor.focus();
    },
    setLoaderMarker(marker) {
      loaderMarker = marker;
      applyLoaderMarker();
    },
    setTheme(theme) {
      // Redefining the theme in use applies it to every editor.
      monaco.editor.defineTheme(EDITOR_THEME_NAME, theme);
      monaco.editor.setTheme(EDITOR_THEME_NAME);
    },
    dispose() {
      if (mounted === own) mounted = null;
      // The models stay (the project's undo history); the editor goes.
      editor.dispose();
    },
  };
};
