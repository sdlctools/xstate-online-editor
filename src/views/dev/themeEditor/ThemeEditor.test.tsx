import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEventApi, { PointerEventsCheckLevel } from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";

import { consoleTheme, defaultTheme, highContrastTheme, type ThemeDefinition } from "../../../design-system/themes";
import i18n from "../../../i18n";
import { downloadTextFile } from "../../../lib/download";
import { expectNoAxeViolations } from "../../../test/axe";
import { renderApp } from "../../../test/renderApp";
import { loadThemeSource } from "../../../test/themeSource";
import AppThemeWithLang from "../../../theme/AppThemeWithLang";
import { THEME_STORAGE_KEY } from "../../../theme/themeChoice";
import { withToken } from "./draft";
import ThemeEditorMain from "./ThemeEditorMain";

/*
  The theme editor (`/dev/theme-editor`, dev-only): it opens any registered
  theme, edits every token through its sections — the eight chart series
  colours of each scheme among them — reports contrast live, and saves by
  download only: a file that loads back as the edited theme.
*/

vi.mock("../../../lib/download", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../lib/download")>()),
  downloadTextFile: vi.fn(() => true),
}));

const downloads = () => vi.mocked(downloadTextFile).mock.calls.map(([fileName, text, type]) => ({ fileName, text, type }));
const lastDownload = () => downloads().at(-1)!;

const mount = (entry = "/dev/theme-editor?theme=console") =>
  render(
    <AppThemeWithLang>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/dev/theme-editor" element={<ThemeEditorMain />} />
        </Routes>
      </MemoryRouter>
    </AppThemeWithLang>,
  );

/*
  One user for the file, with user-event's pointer-events check off: before
  each pointer action it asks jsdom for the computed style of the target and
  every ancestor, and the editor's preview is a page of restyled parts.
  Nothing here is hidden from the pointer by CSS alone; a disabled control is
  asserted `toBeDisabled`.
*/
const userEvent = userEventApi.setup({ pointerEventsCheck: PointerEventsCheckLevel.Never });

/**
 * A section's tab, by its title — a badged one's name goes on to count its contrast failures. The count is visually
 * hidden (position: absolute, so a block), and the name computation puts a space around a block: "light , 3 …".
 */
const tab = (title: string) => screen.getByRole("tab", { name: new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} ?(,|$)`) });
const panel = () => screen.getByRole("tabpanel");
const openSection = async (title: string) => {
  await userEvent.click(tab(title));
  return panel();
};
/** Replaces a text field's words — a colour, a length, a name. */
const retype = async (name: string, text: string) => {
  const input = screen.getByRole("textbox", { name });
  // Selected and pasted over, not cleared and typed a key at a time: each change re-renders the whole preview.
  await userEvent.tripleClick(input);
  await userEvent.paste(text);
};
const pick = async (label: string, option: string) => {
  await userEvent.click(screen.getByRole("combobox", { name: label }));
  await userEvent.click(await screen.findByRole("option", { name: option }));
};
const save = async () => {
  await userEvent.click(screen.getByRole("button", { name: "Save…" }));
  return screen.findByRole("dialog", { name: "Save the theme" });
};

let errors: unknown[][];
beforeEach(() => {
  vi.mocked(downloadTextFile).mockClear();
  errors = [];
  vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
    errors.push(args);
  });
});
afterEach(() => {
  vi.restoreAllMocks();
});

/*
  A test that walks several sections re-renders the whole preview — a theme
  built afresh and every styled part of the sample restyled — at each step:
  real work under jsdom, so these tests state a longer timeout than the
  suite's 20 s rather than fail on a loaded machine.
*/
describe("the theme editor", { timeout: 60_000 }, () => {
  it("is the Development folder's screen at /dev/theme-editor, its title the page's one h1", async () => {
    renderApp("/dev/theme-editor");
    expect(await screen.findByRole("heading", { level: 1, name: "Theme editor" })).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    await waitFor(() => expect(document.title).toMatch(/^Theme editor — /));
  });

  it("is named in Hebrew by the shell under Hebrew, its own words staying English", async () => {
    await i18n.changeLanguage("he");
    renderApp("/dev/theme-editor");
    expect(await screen.findByRole("heading", { level: 1, name: "Theme editor" })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toMatch(/^עורך ערכות נושא — /));
    expect(screen.getByRole("main")).toHaveAccessibleName("עורך ערכות נושא");
    // The names of a registered theme, in both languages, whatever the app's.
    expect(screen.getByRole("textbox", { name: "Name (Hebrew)" })).toHaveValue("ברירת מחדל");
  });

  it("opens the theme ?theme= names, its sections down the left", () => {
    mount();
    expect(screen.getByRole("heading", { level: 1, name: "Theme editor" })).toBeInTheDocument();
    const sections = screen.getByRole("tablist", { name: "Sections" });
    expect(sections).toHaveAttribute("aria-orientation", "vertical");
    expect(within(sections).getAllByRole("tab").map((node) => node.textContent?.replace(/,.*$/, ""))).toEqual([
      "Theme",
      "Palette — light",
      "Palette — dark",
      "Chart series — light",
      "Chart series — dark",
      "Typography",
      "Shape & components",
      "Accessibility",
    ]);
    expect(screen.getByRole("textbox", { name: "Id" })).toHaveValue("console");
    expect(screen.getByRole("textbox", { name: "Name (English)" })).toHaveValue("Console");
    expect(screen.getByRole("textbox", { name: "Name (Hebrew)" })).toHaveValue("מסוף");
    expect(screen.getByTestId("theme-editor-editing")).toHaveTextContent("Editing Console (console)");
    expect(errors).toEqual([]);
  });

  it("opens the reader's own theme without ?theme=, and any registered theme on request", async () => {
    localStorage.setItem(THEME_STORAGE_KEY, "high-contrast");
    mount("/dev/theme-editor");
    expect(screen.getByRole("textbox", { name: "Id" })).toHaveValue("high-contrast");
    await pick("Open a registered theme", "Default (default)");
    expect(screen.getByRole("textbox", { name: "Id" })).toHaveValue("default");
    expect(screen.getByTestId("theme-editor-notice")).toHaveTextContent('The "default" theme is open.');
  });

  it("moves between the sections with the up and down arrows", async () => {
    mount();
    await userEvent.click(tab("Theme"));
    await userEvent.keyboard("{ArrowDown}");
    expect(tab("Palette — light")).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(panel()).toHaveAccessibleName(/^Palette — light/);
    expect(within(panel()).getByRole("heading", { level: 2, name: "Palette — light" })).toBeInTheDocument();
  });

  it("edits every section's tokens in the main area", async () => {
    mount();
    for (const [section, field] of [
      ["Palette — light", "Primary"],
      ["Palette — dark", "Secondary text"],
      ["Chart series — light", "Series 1 — blue (s1)"],
      ["Chart series — dark", "Series 8 — red (s8)"],
      ["Typography", "Monospace font family"],
      ["Accessibility", "Its colour — dark"],
    ] as const) {
      const shown = await openSection(section);
      expect(within(shown).getAllByRole("textbox", { name: field }).length, section).toBeGreaterThan(0);
    }
    const components = await openSection("Shape & components");
    expect(within(components).getByRole("slider", { name: "Button corner radius" })).toBeInTheDocument();
    expect(within(components).getByRole("combobox", { name: "Links are underlined" })).toBeInTheDocument();
  });

  it("measures contrast live: a failing token badges its section and says so under its field", async () => {
    mount();
    expect(screen.queryByTestId("theme-editor-badge-palette-light")).toBeNull();
    const summary = screen.getByTestId("theme-editor-contrast-summary");
    expect(summary).toHaveTextContent(/^Contrast: \d+ pass, 0 fail$/);

    await openSection("Palette — light");
    await retype("Text", "#dddddd");
    // On the page, the paper and the rail.
    expect(screen.getByTestId("theme-editor-badge-palette-light")).toHaveTextContent("3");
    expect(tab("Palette — light")).toHaveAccessibleName(/^Palette — light ?, 3 contrast failures$/);
    expect(summary).toHaveTextContent(/, 3 fail$/);
    expect(screen.getByRole("textbox", { name: "Text" })).toHaveAccessibleDescription(/at worst — text\.primary on [^,]+, needs 4\.5:1\. 3 of 3 checks fail AA\./);
  });

  it("measures a series colour as a graphic at 3:1, and badges the series section", async () => {
    mount();
    await openSection("Chart series — dark");
    const field = () => screen.getByRole("textbox", { name: "Series 3 — aqua (s3)" });
    expect(field()).toHaveAccessibleDescription(/needs 3:1\. All 3 checks pass AA\./);
    // Tango's dark aqua on the dark pages: too dark to make out.
    await retype("Series 3 — aqua (s3)", "#06302f");
    expect(screen.getByTestId("theme-editor-badge-series-dark")).toHaveTextContent("3");
    expect(field()).toHaveAccessibleDescription(/series colour s3 on background\.[a-z]+, needs 3:1\. 3 of 3 checks fail AA\./);
  });

  it("goes to a failing token from the summary", async () => {
    mount();
    await openSection("Accessibility");
    await retype("Its colour — dark", consoleTheme.dark.background?.paper ?? "#151915");
    await openSection("Typography");
    await userEvent.click(screen.getByRole("button", { name: "Go to a failure" }));
    const menu = await screen.findByRole("menu");
    await userEvent.click(within(menu).getByRole("menuitem", { name: /Accessibility — the focus ring on background\.paper/ }));
    expect(panel()).toHaveAccessibleName(/^Accessibility/);
    expect(screen.getByRole("textbox", { name: "Its colour — dark" })).toHaveFocus();
  });

  it("downloads a theme file that loads back as exactly the edited theme", async () => {
    mount();
    // A probe id no theme takes, so the dialog offers the bootstrap command whatever is registered.
    await retype("Id", "scaffold-probe");
    await retype("Name (English)", "Scaffold probe");
    await openSection("Palette — light");
    await retype("Primary", "#0a5c8a");
    await retype("Success", "rgba(0, 120, 60, 0.9)");
    await openSection("Chart series — light");
    await retype("Series 3 — aqua (s3)", "#007a7c");
    await openSection("Typography");
    await retype("Font family", '"Inter", sans-serif');
    await pick("Case", "Upper case");
    await openSection("Shape & components");
    fireEvent.change(screen.getByTestId("theme-editor-field-components-buttonRadius-input"), { target: { value: "8" } });
    await pick("Links are underlined", "On hover");

    const dialog = await save();
    expect(within(dialog).getByRole("heading", { name: "How to use this file" })).toBeInTheDocument();
    expect(within(dialog).getByText(/yarn theme:bootstrap scaffold-probe --name "Scaffold probe"/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Download scaffoldProbe.ts" }));

    const { fileName, text } = lastDownload();
    expect(fileName).toBe("scaffoldProbe.ts");
    const expected = [
      ["light.primary.main", "#0a5c8a"],
      ["light.success.main", "rgba(0, 120, 60, 0.9)"],
      ["light.series.s3", "#007a7c"],
      ["typography.fontFamily", '"Inter", sans-serif'],
      ["typography.button.textTransform", "uppercase"],
      ["components.buttonRadius", 8],
      ["components.linkUnderline", "hover"],
    ].reduce<ThemeDefinition>((theme, [path, value]) => withToken(theme, path as string, value), {
      ...consoleTheme,
      id: "scaffold-probe",
      labelKey: "settings.appearance.themes.scaffold-probe",
    });
    expect(await loadThemeSource(text, "scaffoldProbeTheme")).toEqual(expected);
    // The same file the Save dialog offers to copy.
    expect(within(dialog).getByTestId("theme-editor-save-source")).toHaveValue(text);
  });

  it("round-trips a draft file, and says what is wrong with a file that is not one", async () => {
    mount();
    await retype("Name (English)", "Sepia");
    await openSection("Chart series — light");
    await retype("Series 2 — orange (s2)", "#a14a00");
    const dialog = await save();
    await userEvent.click(within(dialog).getByRole("button", { name: "Export draft (JSON)" }));
    await userEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const draft = lastDownload();
    expect(draft).toMatchObject({ fileName: "console.theme-draft.json", type: "application/json" });

    await pick("Open a registered theme", "Default (default)");
    expect(screen.getByRole("textbox", { name: "Series 2 — orange (s2)" })).toHaveValue(defaultTheme.light.series.s2);

    const input = screen.getByTestId("theme-editor-import-input");
    await userEvent.upload(input, new File([draft.text], "sepia.json", { type: "application/json" }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Series 2 — orange (s2)" })).toHaveValue("#a14a00"));
    expect(screen.getByTestId("theme-editor-editing")).toHaveTextContent("Editing Sepia (console)");

    await userEvent.upload(input, new File(["not json"], "broken.json", { type: "application/json" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("broken.json: The file is not JSON.");
  });

  it("warns on leaving only while it has unsaved changes", async () => {
    mount();
    const leave = () => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(leave()).toBe(false);
    await openSection("Chart series — dark");
    await retype("Series 1 — blue (s1)", "#88aaff");
    expect(screen.getByTestId("theme-editor-editing")).toHaveTextContent("unsaved changes");
    expect(leave()).toBe(true);
    const dialog = await save();
    await userEvent.click(within(dialog).getByRole("button", { name: "Download console.ts" }));
    expect(leave()).toBe(false);
  });

  it("undoes a change — a run of typing in one field as one step — and resets a section or the whole theme", async () => {
    mount();
    await openSection("Chart series — light");
    await retype("Series 1 — blue (s1)", "#ffffff");
    await retype("Series 2 — orange (s2)", "#000000");
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByRole("textbox", { name: "Series 2 — orange (s2)" })).toHaveValue(consoleTheme.light.series.s2);
    expect(screen.getByRole("textbox", { name: "Series 1 — blue (s1)" })).toHaveValue("#ffffff");

    await openSection("Accessibility");
    await retype("Its colour — light", "#123456");
    await openSection("Chart series — light");
    await userEvent.click(screen.getByRole("button", { name: "Reset section" }));
    expect(screen.getByRole("textbox", { name: "Series 1 — blue (s1)" })).toHaveValue(consoleTheme.light.series.s1);
    await openSection("Accessibility");
    expect(screen.getByRole("textbox", { name: "Its colour — light" })).toHaveValue("#123456");

    await userEvent.click(screen.getByRole("button", { name: "Reset theme" }));
    expect(screen.getByRole("textbox", { name: "Its colour — light" })).toHaveValue(consoleTheme.light.focusRing);
    expect(screen.getByRole("button", { name: "Reset theme" })).toBeDisabled();
  });

  it("starts from another theme's tokens, keeping its own id and names", async () => {
    mount();
    await retype("Id", "moss");
    await pick("Starts from", "High contrast (high-contrast)");
    await openSection("Chart series — dark");
    expect(screen.getByRole("textbox", { name: "Series 4 — yellow (s4)" })).toHaveValue(highContrastTheme.dark.series.s4);
    expect(screen.getByTestId("theme-editor-editing")).toHaveTextContent("(moss)");
  });

  it("previews the section: light or dark, left to right or right to left, the UI or the charts", async () => {
    mount();
    const body = () => screen.getByTestId("theme-editor-preview-body");
    expect(body()).toHaveAttribute("data-kind", "ui");
    expect(within(body()).getByRole("button", { name: "A focused button" })).toHaveClass("Mui-focusVisible");
    expect(within(body()).getByRole("table", { name: "A sample table" })).toBeInTheDocument();
    await openSection("Palette — dark");
    expect(body()).toHaveAttribute("data-mode", "dark");
    await userEvent.click(screen.getByRole("button", { name: "Right to left" }));
    expect(body()).toHaveAttribute("data-direction", "rtl");
    expect(body()).toHaveAttribute("dir", "rtl");
    await openSection("Chart series — light");
    expect(body()).toHaveAttribute("data-kind", "charts");
    expect(body()).toHaveAttribute("data-mode", "light");
    for (const key of ["s1", "s8"]) expect(within(body()).getByTestId(`theme-editor-swatch-${key}`)).toHaveTextContent(key);
    expect(within(body()).getByTestId("theme-editor-sample-shares")).toBeInTheDocument();
    expect(within(body()).getByTestId("theme-editor-sample-stacked")).toBeInTheDocument();
    expect(within(body()).getByTestId("theme-editor-sample-line-1")).toBeInTheDocument();
  });

  it("refuses to save under an id no file can take", async () => {
    mount();
    await retype("Id", "Not An Id");
    expect(screen.getByRole("textbox", { name: "Id" })).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: "Save…" })).toBeDisabled();
  });

  it("writes nothing anywhere — no storage — whatever is edited and saved", async () => {
    mount();
    const before = JSON.stringify({ ...localStorage });
    await openSection("Chart series — light");
    await retype("Series 1 — blue (s1)", "#1a4f8a");
    const dialog = await save();
    await userEvent.click(within(dialog).getByRole("button", { name: "Download console.ts" }));
    expect(JSON.stringify({ ...localStorage })).toBe(before);
  });

  it("is worked by the keyboard to the Save actions", async () => {
    mount();
    screen.getByRole("button", { name: "Save…" }).focus();
    await userEvent.keyboard("{Enter}");
    const dialog = await screen.findByRole("dialog", { name: "Save the theme" });
    const download = within(dialog).getByRole("button", { name: "Download console.ts" });
    while (document.activeElement !== download) await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    expect(lastDownload().fileName).toBe("console.ts");
  });

  it("passes axe on the Theme, Palette — light, Chart series — light and Accessibility sections", async () => {
    // One mount walked through the four, as a reader would — a mount each costs more than the walk.
    mount();
    for (const section of ["Theme", "Palette — light", "Chart series — light", "Accessibility"]) {
      await openSection(section);
      await expectNoAxeViolations(screen.getByTestId("theme-editor"));
    }
  }, 120_000);
});
