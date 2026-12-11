/**
 * **Monaco's stand-in on jsdom**, which can't run Monaco (no layout, no workers): the same module surface as
 * `views/machines/projects/monacoHost.ts` (`createProjectEditor`, keeping `editorSetup.ts`'s `ProjectEditorHost`), so
 * a test that renders the Code tab mocks the real one with it:
 *
 * ```ts
 * vi.mock("../projects/monacoHost", () => import("../../../test/fakeMonacoHost"));
 * ```
 *
 * The editor is a `textbox` named and marked read only as Monaco's would be, its text the file on screen. The models
 * are a path → text map kept as the host keeps them (one project's at a time, outliving an editor). A test acts as
 * the reader through {@link fakeEditorOf}: `type` (an edit, reported to the page), `goToDefinition` (another file,
 * through the page's opener), and reads what the page told the editor (`revealed`, `marker`, `theme`).
 */
import type { CreateProjectEditor, EditorCallbacks, EditorOptions, EditorThemeData, LoaderMarker } from "../views/machines/projects/editorSetup";
import type { ProjectFiles } from "../views/machines/projects/projectFiles";

const models = { root: null as string | null, texts: new Map<string, string>() };

/** What the page told the editors, for a test to read. */
export const fakeMonaco = {
  theme: null as EditorThemeData | null,
  marker: null as LoaderMarker | null,
  options: null as EditorOptions | null,
  /** The models' root and texts (a copy). */
  models: () => ({ root: models.root, texts: Object.fromEntries(models.texts) }),
};

/** An editor, as a test drives it. */
export type FakeEditor = {
  /** The file on screen. */
  readonly path: string | null;
  /** A model's text (the file on screen's by default). */
  text: (path?: string) => string | undefined;
  /** The reader's edit: `text` in place of the file's (the one on screen by default), reported as Monaco's would be. */
  type: (text: string, path?: string) => void;
  /** Go to definition into another of the project's files, at a place: what the page's opener is asked. */
  goToDefinition: (path: string, line: number, column: number) => void;
  /** The last place the cursor was moved to (an error's, a definition's). */
  readonly revealed: { path: string | null; line: number; column?: number } | null;
};

const editors = new WeakMap<Element, FakeEditor>();

/** The fake editor drawn as `element` (the `textbox`). */
export function fakeEditorOf(element: Element): FakeEditor {
  const editor = editors.get(element);
  if (editor === undefined) throw new Error("Not a fake Monaco editor");
  return editor;
}

export const createProjectEditor: CreateProjectEditor = (container: HTMLElement, callbacks: EditorCallbacks) => {
  const box = document.createElement("div");
  box.setAttribute("role", "textbox");
  box.setAttribute("aria-multiline", "true");
  box.tabIndex = 0;
  container.appendChild(box);
  let shown: string | null = null;
  let pending: { path: string; line: number; column: number } | null = null;
  let revealed: FakeEditor["revealed"] = null;
  const draw = () => {
    box.textContent = shown === null ? "" : (models.texts.get(shown) ?? "");
  };

  const fake: FakeEditor = {
    get path() {
      return shown;
    },
    text: (path) => models.texts.get(path ?? shown ?? ""),
    type(text, path) {
      const target = path ?? shown;
      if (target === null || !models.texts.has(target) || box.getAttribute("aria-readonly") === "true") return;
      models.texts.set(target, text);
      draw();
      callbacks.onEdit(target, text);
    },
    goToDefinition(path, line, column) {
      if (!models.texts.has(path)) return;
      pending = { path, line, column };
      callbacks.onOpen(path);
    },
    get revealed() {
      return revealed;
    },
  };
  editors.set(box, fake);

  return {
    setFiles(root: string, files: ProjectFiles, overwrite: boolean) {
      if (models.root !== root) {
        models.texts.clear();
        models.root = root;
      }
      for (const path of [...models.texts.keys()]) if (!Object.hasOwn(files, path)) models.texts.delete(path);
      for (const [path, text] of Object.entries(files)) if (!models.texts.has(path) || overwrite) models.texts.set(path, text);
      draw();
    },
    show(path) {
      if (!models.texts.has(path)) return;
      shown = path;
      draw();
      if (pending !== null && pending.path === path) {
        revealed = pending;
        pending = null;
      }
    },
    setOptions(options) {
      fakeMonaco.options = options;
      const { readOnly, ariaLabel } = options;
      box.setAttribute("aria-label", ariaLabel);
      if (readOnly) box.setAttribute("aria-readonly", "true");
      else box.removeAttribute("aria-readonly");
    },
    reveal(line, column) {
      revealed = { path: shown, line, ...(column !== undefined ? { column } : {}) };
    },
    setLoaderMarker(marker) {
      fakeMonaco.marker = marker;
    },
    setTheme(theme) {
      fakeMonaco.theme = theme;
    },
    dispose() {
      box.remove();
    },
  };
};
