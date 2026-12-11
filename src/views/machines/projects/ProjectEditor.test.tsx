import { describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";

import i18n from "../../../i18n";
import { expectNoAxeViolations } from "../../../test/axe";
import { fakeEditorOf, fakeMonaco } from "../../../test/fakeMonacoHost";
import AppThemeWithLang from "../../../theme/AppThemeWithLang";
import ProjectEditor from "./ProjectEditor";

// jsdom can't run Monaco: its stand-in, over the same models (`src/test/fakeMonacoHost.ts`).
vi.mock("./monacoHost", () => import("../../../test/fakeMonacoHost"));

const FILES = { "main.ts": 'import { station } from "./station";\nexport const machine = station;\n', "station.ts": "export const station = 1;\n" };

const renderEditor = (props: Partial<Parameters<typeof ProjectEditor>[0]> = {}) => {
  const onEdit = vi.fn();
  const onOpen = vi.fn();
  const view = render(
    <AppThemeWithLang>
      <ProjectEditor
        root="projects/p1"
        files={FILES}
        outside
        active="main.ts"
        readOnly={false}
        label="The code of main.ts"
        error={null}
        errorMessage=""
        onEdit={onEdit}
        onOpen={onOpen}
        testId="editor"
        {...props}
      />
    </AppThemeWithLang>,
  );
  return { ...view, onEdit, onOpen };
};
/** The editor once Monaco's stand-in is in and told its options (its name is one of them). */
const ready = (name = "The code of main.ts") => screen.findByRole("textbox", { name });

describe("ProjectEditor", () => {
  it("says it is loading until Monaco is in, then is the named textbox of the file on screen", async () => {
    renderEditor();
    expect(screen.getByRole("status")).toHaveTextContent("Loading the editor…");
    const box = await ready();
    expect(box).toHaveTextContent("export const machine = station;");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(fakeMonaco.models()).toEqual({ root: "projects/p1", texts: FILES });
    await expectNoAxeViolations(screen.getByTestId("editor"));
  });

  it("reports the reader's edits of any file, and hands a definition in another file to the page", async () => {
    const { onEdit, onOpen } = renderEditor();
    const fake = fakeEditorOf(await ready());
    act(() => fake.type("export const station = 2;\n", "station.ts"));
    expect(onEdit).toHaveBeenCalledWith("station.ts", "export const station = 2;\n");
    act(() => fake.goToDefinition("station.ts", 1, 14));
    expect(onOpen).toHaveBeenCalledWith("station.ts");
  });

  it("is read only with the banner's words as Monaco's message, in the app's monospace font", async () => {
    renderEditor({ readOnly: true });
    expect(await ready()).toHaveAttribute("aria-readonly", "true");
    expect(fakeMonaco.options).toMatchObject({ readOnly: true, readOnlyMessage: "A shipped example: read-only. Clone it to edit." });
    expect(fakeMonaco.options?.fontFamily).toMatch(/mono/i);
  });

  it("writes a change from outside into the models, but not over a keystroke's own", async () => {
    const { rerender } = renderEditor();
    const fake = fakeEditorOf(await ready());
    const props = { root: "projects/p1", active: "main.ts", readOnly: false, label: "The code of main.ts", error: null, errorMessage: "", onEdit: vi.fn(), onOpen: vi.fn(), testId: "editor" };
    act(() => fake.type("typed"));
    // The page's files lag behind (an older text) on a keystroke's change: the model keeps the reader's.
    rerender(
      <AppThemeWithLang>
        <ProjectEditor {...props} files={{ ...FILES, "main.ts": "type" }} outside={false} />
      </AppThemeWithLang>,
    );
    expect(fake.text()).toBe("typed");
    // Reset changes, from outside: written.
    rerender(
      <AppThemeWithLang>
        <ProjectEditor {...props} files={{ ...FILES }} outside />
      </AppThemeWithLang>,
    );
    await waitFor(() => expect(fake.text()).toBe(FILES["main.ts"]));
  });

  it("marks the loader's error on its file", async () => {
    renderEditor({ error: { file: "station.ts", line: 1, column: 14 }, errorMessage: "bad" });
    await ready();
    expect(fakeMonaco.marker).toEqual({ path: "station.ts", message: "bad", startLineNumber: 1, startColumn: 14, endLineNumber: 1, endColumn: 14 });
  });

  it("stays left to right under Hebrew", async () => {
    await i18n.changeLanguage("he");
    renderEditor({ label: "הקוד של main.ts" });
    await ready("הקוד של main.ts");
    expect(document.documentElement).toHaveAttribute("dir", "rtl");
    expect(screen.getByTestId("editor")).toHaveAttribute("dir", "ltr");
  });
});
