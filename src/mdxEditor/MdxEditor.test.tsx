import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";

import { downloadTextFile } from "../lib/download";
import { expectNoAxeViolations } from "../test/axe";
import AppThemeWithLang from "../theme/AppThemeWithLang";
import EditorMain from "./EditorMain";
import { starterFrontmatter, todayIso } from "./metadataYaml";

/*
  The MDX editor (`/dev/mdx-editor/edit`): MDX typed on the left is compiled
  in the browser and rendered on the right with the Blog's own components; a
  document that will not compile keeps the last one that did, a component
  that throws is contained. It saves, edits and adds the article's
  components and images (a section each), and deletes, through the dev
  server's storage — `fetch` stands in for it here (the client,
  `storageClient.ts`, is part of what is tested), down unless a test starts
  it (`stubService`).
*/

vi.mock("../lib/download", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/download")>()),
  downloadTextFile: vi.fn(() => true),
}));

/** Where the router is — the editor drops `?article=` and `?new` once it has done what they ask. */
function Where() {
  const location = useLocation();
  return <p data-testid="where">{`${location.pathname}${location.search}`}</p>;
}

const mount = (entry = "/dev/mdx-editor/edit") =>
  render(
    <AppThemeWithLang>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route
            path="/dev/mdx-editor/edit"
            element={
              <>
                <EditorMain />
                <Where />
              </>
            }
          />
        </Routes>
      </MemoryRouter>
    </AppThemeWithLang>,
  );

const FIRST_STEPS = "/dev/mdx-editor/edit?article=getting-started%2Ffirst-steps";
// Hidden from the accessibility tree too — behind an open dialog, which a section's test reads it through.
const source = () => screen.getByRole("textbox", { name: "MDX source", hidden: true }) as HTMLTextAreaElement;
const metadataTab = () => screen.getByRole("tab", { name: "Metadata" });
const preview = () => screen.getByRole("region", { name: "Preview" });
/** Replace the whole document, as a paste would. */
const setSource = (text: string) => fireEvent.change(source(), { target: { value: text } });
/** One of the header's More menu's entries. */
const more = async (user: ReturnType<typeof userEvent.setup>, entry: string) => {
  await user.click(screen.getByRole("button", { name: "More" }));
  await user.click(await screen.findByRole("menuitem", { name: entry }));
  await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
};
/** The dialogs close with a transition: wait until none is left. */
const noDialog = () => waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

/*
  The storage as `fetch` sees it: the files it holds (a path under
  articles/ → its text), what git has not got, and every write and delete it
  was asked for.
*/
type GitFile = { path: string; state: "new" | "changed" | "deleted" | "renamed"; bytes?: number };
type Service = {
  files: Map<string, string>;
  git: GitFile[];
  writes: { path: string; content: string; overwrite: boolean; encoding?: string }[];
  deletes: { paths: string[]; folders: string[] }[];
  urls: string[];
};

const folderOf = (path: string) => path.split("/").slice(0, -1).join("/");

const stubService = (files: Record<string, string> = {}, git: GitFile[] = []): Service => {
  const service: Service = { files: new Map(Object.entries(files)), git, writes: [], deletes: [], urls: [] };
  const reply = (status: number, body: unknown) => ({ ok: status < 300, status, json: async () => body }) as Response;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      service.urls.push(url);
      const { pathname, searchParams } = new URL(url, "http://localhost");
      const method = init?.method ?? "GET";
      if (pathname === "/__mdx-editor/folders") {
        const folders = new Map<string, string[]>([["", []]]);
        for (const path of [...service.files.keys()].sort()) {
          const parts = path.split("/");
          for (let depth = 1; depth < parts.length; depth += 1) if (!folders.has(parts.slice(0, depth).join("/"))) folders.set(parts.slice(0, depth).join("/"), []);
          folders.get(folderOf(path))?.push(parts.at(-1) ?? "");
        }
        return reply(200, {
          folders: [...folders].map(([path, names]) => ({ path, ...(path === "guides" ? { title: "Guides" } : {}), files: names, articles: {}, others: [] })),
        });
      }
      if (pathname === "/__mdx-editor/git-status") return reply(200, { available: true, branch: "feature/x", files: service.git });
      if (pathname === "/__mdx-editor/importers") {
        const path = searchParams.get("path") ?? "";
        const name = path.split("/").at(-1) ?? path;
        return reply(200, { importers: [...service.files].filter(([file, text]) => file.endsWith(".mdx") && folderOf(file) === folderOf(path) && text.includes(`./${name}`)).map(([file]) => file) });
      }
      if (method === "DELETE") {
        const { paths = [], folders = [] } = JSON.parse(String(init?.body)) as { paths?: string[]; folders?: string[] };
        service.deletes.push({ paths, folders });
        for (const path of paths) service.files.delete(path);
        return reply(200, { deleted: paths, deletedFolders: folders });
      }
      const { path, content, overwrite, encoding } = JSON.parse(String(init?.body)) as Service["writes"][number];
      if (service.files.has(path) && !overwrite) return reply(409, { error: `${path} is already there.`, exists: path });
      service.writes.push({ path, content, overwrite, ...(encoding === undefined ? {} : { encoding }) });
      service.files.set(path, content);
      return reply(201, { written: path, created: true, foldersCreated: [] });
    }),
  );
  return service;
};

beforeEach(() => {
  sessionStorage.clear();
  // Nothing answers unless a test starts the stand-in.
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the MDX editor", () => {
  it("renders the starter article with the Blog's own components", async () => {
    mount();
    expect(screen.getByRole("heading", { level: 1, name: "MDX editor" })).toBeInTheDocument();
    expect(await within(preview()).findByRole("heading", { name: "A draft" })).toBeInTheDocument();
    expect(within(preview()).getByRole("table")).toBeInTheDocument();
    expect(await within(preview()).findByTestId("blog-recent-articles")).toBeInTheDocument();
    expect(screen.getByTestId("mdx-editor-editing")).toHaveTextContent("A new article — not saved yet");
  });

  it("renders what is typed, a moment after typing stops", async () => {
    const user = userEvent.setup();
    mount();
    await within(preview()).findByRole("heading", { name: "A draft" });
    await user.clear(source());
    await user.type(source(), "## Fresh words\n\nSome **bold** text");
    expect(await within(preview()).findByRole("heading", { name: "Fresh words" })).toBeInTheDocument();
    expect(within(preview()).getByText("bold").tagName).toBe("STRONG");
    expect(within(preview()).queryByRole("heading", { name: "A draft" })).not.toBeInTheDocument();
    expect(screen.getByTestId("mdx-editor-state")).toHaveTextContent("Up to date");
  });

  it("keeps the last document that compiled under the error of one that does not, saying its line and column", async () => {
    mount();
    setSource("## Good");
    await within(preview()).findByRole("heading", { name: "Good" });
    setSource("## Good\n\n<EmbedRow>\n");
    const error = await screen.findByTestId("mdx-editor-compile-error");
    expect(error).toHaveTextContent("Line 3, column 1: Expected a closing tag for `<EmbedRow>`");
    expect(error).toHaveTextContent("showing the last version that did");
    expect(within(preview()).getByRole("heading", { name: "Good" })).toBeInTheDocument();
    expect(screen.getByTestId("mdx-editor-state")).toHaveTextContent("Not compiled");

    setSource("## Better");
    await within(preview()).findByRole("heading", { name: "Better" });
    expect(screen.queryByTestId("mdx-editor-compile-error")).not.toBeInTheDocument();
  });

  it("marks where each block's source line starts in the preview, and scrolls the panes together until switched off", async () => {
    const user = userEvent.setup();
    mount();
    setSource("export const x = 1\n\n## One\n\nWords\n\n{/* a note */}\n\n## Two");
    await within(preview()).findByRole("heading", { name: "Two" });
    const lines = Array.from(preview().querySelectorAll<HTMLElement>("[data-source-line]"), (marker) => marker.dataset.sourceLine);
    // Not the export or the comment, which draw nothing.
    expect(lines).toEqual(["3", "5", "9"]);
    expect(within(preview()).getByRole("heading", { name: "One" }).previousElementSibling).toHaveAttribute("data-source-line", "3");

    const together = screen.getByRole("switch", { name: "Scroll together" });
    expect(together).toBeChecked();
    await user.click(together);
    expect(together).not.toBeChecked();
  });

  it("shows the code alone, both side by side, or the preview alone — Scroll together only while both are", async () => {
    const user = userEvent.setup();
    mount();
    expect(screen.getByRole("button", { name: "Code and preview, side by side" })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "Code only" }));
    expect(screen.queryByRole("switch", { name: "Scroll together" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Preview only" }));
    expect(screen.getByRole("button", { name: "Preview only" })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "Code and preview, side by side" }));
    expect(screen.getByRole("switch", { name: "Scroll together" })).toBeInTheDocument();
  });

  it("contains a component that throws, and renders again on the next compile", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    mount();
    setSource('{(() => { throw new Error("broken embed") })()}');
    expect(await screen.findByTestId("mdx-editor-render-error")).toHaveTextContent("broken embed");
    setSource("## Mended");
    expect(await within(preview()).findByRole("heading", { name: "Mended" })).toBeInTheDocument();
    expect(screen.queryByTestId("mdx-editor-render-error")).not.toBeInTheDocument();
  });

  it("opens the article the lobby's Edit names, over the kept draft, its image import read beside it, then drops it from the address", async () => {
    mount();
    setSource("## A draft of my own");
    await within(preview()).findByRole("heading", { name: "A draft of my own" });
    cleanup();

    mount(FIRST_STEPS);
    expect(await screen.findByTestId("mdx-editor-notice")).toHaveTextContent("Opened getting-started/first-steps.mdx.");
    expect(source().value).toContain('import shell from "./cover.png";');
    expect(source().value).not.toContain("---");
    expect(screen.getByTestId("mdx-editor-editing")).toHaveTextContent("Editing getting-started/first-steps.mdx");
    expect(screen.getByTestId("mdx-editor-dirty")).toHaveTextContent("No changes");
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent(/^\/dev\/mdx-editor\/edit$/));
    expect(await within(preview()).findByRole("heading", { name: "The shell" })).toBeInTheDocument();
    expect(within(preview()).getByTestId("article-image-image")).toHaveAttribute("src", expect.stringContaining("cover.png"));
    // The header drawn from the metadata, as the article's page draws it.
    expect(within(within(preview()).getByTestId("mdx-editor-preview-header")).getByRole("heading", { name: "First steps" })).toBeInTheDocument();
    expect(screen.queryByTestId("mdx-editor-compile-error")).not.toBeInTheDocument();
  });

  it("says so when the article an address names has no file, keeping the draft", async () => {
    mount("/dev/mdx-editor/edit?article=nowhere");
    expect(await screen.findByTestId("mdx-editor-notice")).toHaveTextContent("No article file nowhere.mdx.");
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent(/^\/dev\/mdx-editor\/edit$/));
    expect(source().value).toContain("## A draft");
  });

  it("starts a new article on the lobby's New article — asking first over changes — then drops it from the address", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    mount();
    setSource("## Mine");
    cleanup();
    mount("/dev/mdx-editor/edit?new");
    expect(await screen.findByTestId("mdx-editor-notice")).toHaveTextContent("Started a new article.");
    expect(confirm).toHaveBeenCalledOnce();
    expect(source().value).toContain("## A draft");
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent(/^\/dev\/mdx-editor\/edit$/));
  });

  it("says an import it cannot read, and where", async () => {
    mount();
    setSource('import photo from "./nowhere.png"\n\n## Title');
    expect(await screen.findByTestId("mdx-editor-compile-error")).toHaveTextContent('Line 1: Cannot resolve "./nowhere.png"');
  });

  it("asks before replacing changed text, and downloads the document — both under More", async () => {
    const user = userEvent.setup();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    mount();
    setSource("## Mine");
    await more(user, "New article");
    expect(confirm).toHaveBeenCalledOnce();
    expect(source()).toHaveValue("## Mine");

    await more(user, "Download .mdx");
    // The metadata and the content, joined back into one file.
    expect(vi.mocked(downloadTextFile)).toHaveBeenLastCalledWith("article.mdx", `---\n${starterFrontmatter(todayIso())}---\n\n## Mine`, "text/markdown");
    expect(screen.getByTestId("mdx-editor-notice")).toHaveTextContent("Downloaded article.mdx.");
    // Delete article is for an article with a file of its own.
    await user.click(screen.getByRole("button", { name: "More" }));
    expect(await screen.findByRole("menuitem", { name: "Delete article…" })).toHaveAttribute("aria-disabled", "true");
  });

  it("keeps the draft across a remount in the same tab", async () => {
    const { unmount } = mount();
    setSource("## Kept");
    await within(preview()).findByRole("heading", { name: "Kept" });
    unmount();
    mount();
    expect(source()).toHaveValue("## Kept");
    expect(screen.getByTestId("mdx-editor-dirty")).toHaveTextContent("Unsaved changes");
  });

  it("has no axe violations", async () => {
    mount();
    setSource("## Accessible\n\nWords.");
    await within(preview()).findByRole("heading", { name: "Accessible" });
    await expectNoAxeViolations(screen.getByTestId("mdx-editor"));
  });
});

describe("the MDX editor's Metadata", () => {
  it("edits the metadata in the form, checked as the build checks it, and joins it back on copy", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    mount();
    setSource("## Body");
    await user.click(metadataTab());
    const title = screen.getByRole("textbox", { name: "Title (required)" });
    await user.clear(title);
    expect(screen.getByText("title is required")).toBeInTheDocument();
    await user.type(title, "My event");
    await user.click(screen.getByRole("switch", { name: "Draft — in yarn dev only, not in the build" }));
    expect(within(preview()).getByRole("heading", { name: "My event" })).toBeInTheDocument();
    expect(within(preview()).queryByTestId("article-draft")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "YAML" }));
    expect(screen.getByRole("textbox", { name: "Metadata YAML" })).toHaveValue(`title: My event\nsummary: One line about it, for the index pages.\ndate: ${todayIso()}\n`);
    await more(user, "Copy MDX");
    expect(writeText).toHaveBeenCalledWith(`---\ntitle: My event\nsummary: One line about it, for the index pages.\ndate: ${todayIso()}\n---\n\n## Body`);
  });

  it("gives a translation its own words only, and shows what the English file says", async () => {
    const user = userEvent.setup();
    mount("/dev/mdx-editor/edit?article=getting-started%2Ffirst-steps.he");
    await screen.findByText("Opened getting-started/first-steps.he.mdx.");
    await user.click(metadataTab());
    expect(screen.getByRole("textbox", { name: "Title (required)" })).toHaveValue("צעדים ראשונים");
    expect(screen.queryByTestId("mdx-editor-meta-date")).not.toBeInTheDocument();
    expect(screen.getByTestId("mdx-editor-meta-english")).toHaveTextContent("From the English file: date 2026-11-28 · tags start, shell.");
  });

  it("offers to move a --- block pasted into Content into Metadata", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    mount();
    setSource("---\ntitle: Pasted\nsummary: S\n---\n\n## Pasted body");
    expect(await within(preview()).findByRole("heading", { name: "Pasted body" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Move it to Metadata" }));
    expect(source()).toHaveValue("## Pasted body");
    await user.click(metadataTab());
    expect(screen.getByRole("textbox", { name: "Title (required)" })).toHaveValue("Pasted");
  });
});

const saveDialog = () => screen.getByRole("dialog", { name: "Save the article" });

describe("the MDX editor's Save", () => {
  it("enables Save only once the document changed, says when nothing answers, then retries", async () => {
    const user = userEvent.setup();
    mount();
    const save = screen.getByRole("button", { name: "Save" });
    expect(save).toBeDisabled();
    setSource("## Body");
    expect(save).toBeEnabled();
    await user.click(save);
    const down = await screen.findByRole("dialog", { name: "Nothing answers" });
    expect(down).toHaveTextContent("yarn mdx-editor");

    stubService({ "guides/index.mdx": "x" });
    await user.click(within(down).getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("dialog", { name: "Save the article" })).toBeInTheDocument();
    await expectNoAxeViolations(saveDialog());
  });

  it("saves a new article where the reader picks — through the dev server's own address — and tracks that file from then on", async () => {
    const user = userEvent.setup();
    const service = stubService({ "get-started.mdx": "x", "guides/index.mdx": "x", "guides/cup.mdx": "x" });
    mount();
    setSource("## Body");
    await user.click(screen.getByRole("button", { name: "Save" }));
    const dialog = await screen.findByRole("dialog", { name: "Save the article" });
    const name = within(dialog).getByRole("textbox", { name: "File name" });
    expect(name).toHaveValue("a-new-article");
    await user.click(within(dialog).getByRole("treeitem", { name: "Guides (guides/)" }));
    await user.clear(name);
    await user.type(name, "my-event");
    expect(within(dialog).getByTestId("mdx-editor-save-path")).toHaveTextContent("src/views/blog/articles/guides/my-event.mdx");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(await screen.findByTestId("mdx-editor-notice")).toHaveTextContent("Saved src/views/blog/articles/guides/my-event.mdx.");
    expect(service.writes).toEqual([{ path: "guides/my-event.mdx", content: `---\n${starterFrontmatter(todayIso())}---\n\n## Body`, overwrite: false }]);
    expect(service.urls.every((url) => url.startsWith("/__mdx-editor/"))).toBe(true);
    await noDialog();
    expect(screen.getByTestId("mdx-editor-editing")).toHaveTextContent("Editing guides/my-event.mdx");
    expect(screen.getByTestId("mdx-editor-dirty")).toHaveTextContent("No changes");

    setSource("## Body, again");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(service.writes).toHaveLength(2));
    expect(service.writes[1]).toMatchObject({ path: "guides/my-event.mdx", overwrite: true });
  });

  it("saves as a new file elsewhere, leaving the original, and asks before writing over another file", async () => {
    const user = userEvent.setup();
    const service = stubService({
      "getting-started/index.mdx": "x",
      "getting-started/first-steps.mdx": "old",
      "getting-started/taken.mdx": "theirs",
      "getting-started/cover.png": "png",
      "guides/index.mdx": "x",
    });
    mount(FIRST_STEPS);
    await screen.findByText("Opened getting-started/first-steps.mdx.");
    await user.click(screen.getByRole("button", { name: "Save as…" }));
    const dialog = await screen.findByRole("dialog", { name: "Save the article" });
    const name = within(dialog).getByRole("textbox", { name: "File name" });
    expect(name).toHaveValue("first-steps");
    // Somewhere its image is not: refused before anything is written — the build would refuse the article.
    await user.click(within(dialog).getByRole("treeitem", { name: "Guides (guides/)" }));
    expect(within(dialog).getByTestId("mdx-editor-save-missing")).toHaveTextContent("./cover.png — read from guides/");
    expect(within(dialog).getByRole("button", { name: "Save" })).toBeDisabled();
    await user.click(within(dialog).getByRole("treeitem", { name: "getting-started (getting-started/)" }));
    expect(within(dialog).queryByTestId("mdx-editor-save-missing")).not.toBeInTheDocument();
    await user.clear(name);
    await user.type(name, "taken");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    const conflict = await screen.findByRole("dialog", { name: "Replace a file that is there?" });
    expect(conflict).toHaveTextContent("src/views/blog/articles/getting-started/taken.mdx is already there.");
    expect(service.files.get("getting-started/taken.mdx")).toBe("theirs");
    await user.click(within(conflict).getByRole("button", { name: "Replace" }));

    expect(await screen.findByText("Saved src/views/blog/articles/getting-started/taken.mdx.")).toBeInTheDocument();
    expect(service.writes.map(({ path, overwrite }) => ({ path, overwrite }))).toEqual([{ path: "getting-started/taken.mdx", overwrite: true }]);
    expect(service.files.get("getting-started/first-steps.mdx")).toBe("old");
  });

  it("offers a new sub-folder, and refuses a translation with no English file beside it", async () => {
    const user = userEvent.setup();
    stubService({ "guides/index.mdx": "x", "guides/cup.mdx": "x" });
    mount();
    await user.click(screen.getByRole("button", { name: "Save as…" }));
    const dialog = await screen.findByRole("dialog", { name: "Save the article" });
    await user.click(within(dialog).getByRole("treeitem", { name: "Guides (guides/)" }));
    const name = within(dialog).getByRole("textbox", { name: "File name" });
    await user.clear(name);
    await user.type(name, "final.he");
    expect(within(dialog).getByText("A translation goes beside its English file, and guides/final.mdx is not there.")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Save" })).toBeDisabled();

    await user.type(within(dialog).getByRole("textbox", { name: "New sub-folder (optional)" }), "club-nights");
    await user.clear(name);
    await user.type(name, "round-one");
    expect(within(dialog).getByTestId("mdx-editor-save-path")).toHaveTextContent("src/views/blog/articles/guides/club-nights/round-one.mdx");
    expect(within(dialog).getByRole("button", { name: "Save" })).toBeEnabled();
  });

  it("shows what the storage refuses in the dialog", async () => {
    const user = userEvent.setup();
    stubService({});
    mount();
    setSource("## Body");
    await user.click(screen.getByRole("button", { name: "Save" }));
    const dialog = await screen.findByRole("dialog", { name: "Save the article" });
    const name = within(dialog).getByRole("textbox", { name: "File name" });
    await user.clear(name);
    await user.type(name, "x");
    vi.mocked(fetch).mockImplementationOnce(async () => ({ ok: false, status: 403, json: async () => ({ error: "Origin https://example.com may not use the MDX editor's storage." }) }) as Response);
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await within(saveDialog()).findByTestId("mdx-editor-save-error")).toHaveTextContent("may not use the MDX editor's storage");
  });
});

describe("the MDX editor's Ctrl+S", () => {
  const ctrlS = () => fireEvent.keyDown(document.body, { key: "s", ctrlKey: true });
  const cmdS = () => fireEvent.keyDown(document.body, { key: "s", metaKey: true });

  it("saves the changed article — Cmd+S too — and prevents the browser's save dialogue while the editor lives", async () => {
    const service = stubService({ "getting-started/first-steps.mdx": "old" });
    const { unmount } = mount(FIRST_STEPS);
    await screen.findByText("Opened getting-started/first-steps.mdx.");
    // Unchanged: nothing written, the browser's dialogue prevented all the same.
    expect(ctrlS()).toBe(false);
    expect(service.writes).toEqual([]);
    setSource("## Rewritten");
    expect(ctrlS()).toBe(false);
    expect(await screen.findByText("Saved src/views/blog/articles/getting-started/first-steps.mdx.")).toBeInTheDocument();
    expect(service.writes).toEqual([{ path: "getting-started/first-steps.mdx", content: expect.stringContaining("## Rewritten"), overwrite: true }]);

    setSource("## Rewritten, again");
    expect(cmdS()).toBe(false);
    await waitFor(() => expect(service.writes).toHaveLength(2));
    unmount();
    expect(ctrlS()).toBe(true);
  });

  it("does nothing while a section's dialogue is open — then saves once it is closed", async () => {
    const user = userEvent.setup();
    const service = stubService({ "getting-started/first-steps.mdx": "old" });
    mount(FIRST_STEPS);
    await screen.findByText("Opened getting-started/first-steps.mdx.");
    setSource("## Rewritten");
    await user.click(screen.getByRole("button", { name: "Components" }));
    const dialog = await screen.findByRole("dialog", { name: "Components" });
    ctrlS();
    expect(service.writes).toEqual([]);
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    await noDialog();
    ctrlS();
    expect(await screen.findByText("Saved src/views/blog/articles/getting-started/first-steps.mdx.")).toBeInTheDocument();
  });
});

describe("the MDX editor and git", () => {
  it("says whether git has the file, and lists what it has not got, by folder", async () => {
    const user = userEvent.setup();
    stubService({ "getting-started/first-steps.mdx": "x", "getting-started/index.mdx": "x" }, [
      { path: "getting-started/first-steps.mdx", state: "changed", bytes: 900 },
      { path: "club/photo.png", state: "new", bytes: 2048 },
    ]);
    mount(FIRST_STEPS);
    expect(await screen.findByTestId("mdx-editor-git-file")).toHaveTextContent("Git: changed since the last commit");
    await user.click(screen.getByRole("button", { name: "2 files not synced" }));
    const dialog = await screen.findByRole("dialog", { name: "Not synced with git" });
    expect(dialog).toHaveTextContent("feature/x");
    const club = within(dialog).getByTestId("mdx-editor-git-folder-club");
    expect(club).toHaveTextContent("articles/club/");
    expect(club).toHaveTextContent("photo.png");
    expect(club).toHaveTextContent("2.0 KB");
    expect(club).toHaveTextContent("not in git yet");
    await expectNoAxeViolations(dialog);
  });
});

/** A section of the header — Components, Images — opened: its dialog. */
const openSection = async (user: ReturnType<typeof userEvent.setup>, name: "Components" | "Images") => {
  await user.click(screen.getByRole("button", { name }));
  return screen.findByRole("dialog", { name });
};
const listIn = (dialog: HTMLElement, name: string) => within(dialog).getByRole("list", { name });
const caret = () => source().selectionStart;

describe("the MDX editor's Components", () => {
  it("opens on Add for an article with none: a component from the registry, set in its form, inserted at the caret", async () => {
    const user = userEvent.setup();
    mount();
    setSource("## One\n\n## Two\n");
    source().setSelectionRange(3, 3);
    const dialog = await openSection(user, "Components");
    const add = within(dialog).getByRole("region", { name: "Add a component" });
    // Images are the Images dialog's; every other embed is offered.
    const catalog = within(add).getByRole("list", { name: "The components" });
    expect(within(catalog).getAllByRole("button").map((row) => row.textContent)).toEqual([
      "Things side by side<EmbedRow>",
      "A folder's articles as cards<NavCards>",
      "The latest articles as cards<RecentArticles>",
    ]);
    await user.click(within(catalog).getByRole("button", { name: /The latest articles/ }));
    const code = within(add).getByRole("textbox", { name: "Code — <RecentArticles>" });
    expect(code).toHaveValue("<RecentArticles count={3} />");
    const count = within(add).getByRole("spinbutton", { name: "How many" });
    await user.clear(count);
    await user.type(count, "1");
    expect(code).toHaveValue("<RecentArticles count={1} />");
    expect(await within(add).findByTestId("blog-recent-articles")).toBeInTheDocument();
    await user.click(within(add).getByRole("button", { name: "Insert into the content" }));

    expect(source()).toHaveValue("## One\n\n<RecentArticles count={1} />\n\n## Two\n");
    expect(within(dialog).getByTestId("mdx-editor-components-message")).toHaveTextContent("Inserted <RecentArticles> into the content.");
    expect(within(listIn(dialog, "The article's components")).getByRole("button", { name: /^<RecentArticles>/ })).toHaveAttribute("aria-current", "true");
    await expectNoAxeViolations(dialog);
  });

  it("lists the content's components — the one the caret is in first — edits one in place, removes one, and shows one in the content", async () => {
    const user = userEvent.setup();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    mount();
    const body = '## Body\n\n<NavCards folder="getting-started" />\n\n<RecentArticles count={2} />\n\n<ArticleImage src="/x.png" alt="Not a component" />\n';
    setSource(body);
    source().setSelectionRange(body.indexOf("count"), body.indexOf("count"));
    const dialog = await openSection(user, "Components");
    const list = listIn(dialog, "The article's components");
    expect(within(list).getAllByRole("button").map((row) => row.textContent)).toEqual(["<NavCards>folder=getting-started", "<RecentArticles>count=2", "Add a component"]);
    expect(within(list).getByRole("button", { name: /^<RecentArticles>/ })).toHaveAttribute("aria-current", "true");

    await user.click(within(list).getByRole("button", { name: /^<NavCards>/ }));
    const pane = within(dialog).getByRole("region", { name: "The component <NavCards> — folder=getting-started" });
    const code = within(pane).getByRole("textbox", { name: "Code — <NavCards>" });
    await user.click(within(pane).getByRole("combobox", { name: "Folder" }));
    await user.click(await screen.findByRole("option", { name: "The whole Blog" }));
    expect(code).toHaveValue("<NavCards />");
    await user.click(within(pane).getByRole("button", { name: "Apply" }));
    expect(source().value).toContain("## Body\n\n<NavCards />\n\n<RecentArticles");

    await user.click(within(dialog).getByRole("button", { name: "Remove" }));
    expect(confirm).toHaveBeenLastCalledWith("Remove <NavCards> from the content?");
    expect(source().value.startsWith("## Body\n\n<RecentArticles count={2} />")).toBe(true);
    const next = within(dialog).getByRole("region", { name: "The component <RecentArticles> — count=2" });
    await user.click(within(next).getByRole("button", { name: "Show in the content" }));
    await noDialog();
    expect(source()).toHaveFocus();
    expect(caret()).toBe("## Body\n\n".length);
  });
});

describe("the MDX editor's Images", () => {
  beforeEach(() => {
    // jsdom has no object URLs: the picked file's stand-in.
    Object.defineProperty(URL, "createObjectURL", { value: vi.fn(() => "blob:photo"), configurable: true });
    Object.defineProperty(URL, "revokeObjectURL", { value: vi.fn(), configurable: true });
  });

  it("adds an image beside the article — its alt text asked for, its look set — then edits it in place", async () => {
    const user = userEvent.setup();
    const service = stubService({ "getting-started/first-steps.mdx": "x" });
    mount(FIRST_STEPS);
    await screen.findByText("Opened getting-started/first-steps.mdx.");
    setSource("## The hall");

    const dialog = await openSection(user, "Images");
    const add = within(dialog).getByRole("region", { name: "Add an image" });
    await user.upload(within(add).getByTestId("mdx-editor-images-upload-input"), new File(["png"], "My Photo.PNG", { type: "image/png" }));
    expect(within(add).getByRole("textbox", { name: "File name" })).toHaveValue("my-photo.png");
    expect(within(add).getByRole("textbox", { name: "Name in the article" })).toHaveValue("myPhoto");
    const addButton = within(add).getByRole("button", { name: "Add to the article" });
    expect(addButton).toBeDisabled();
    await user.type(within(add).getByRole("textbox", { name: "Alt text" }), "The hall at night");
    await user.click(within(add).getByRole("switch", { name: "Rounded corners" }));
    expect(within(within(add).getByTestId("mdx-editor-images-preview")).getByRole("img", { name: "The hall at night" })).toHaveAttribute("src", "blob:photo");
    await user.click(addButton);

    const pane = await within(dialog).findByRole("region", { name: "The image The hall at night" });
    expect(service.writes).toEqual([{ path: "getting-started/my-photo.png", content: "cG5n", overwrite: false, encoding: "base64" }]);
    expect(source()).toHaveValue('import myPhoto from "./my-photo.png"\n\n## The hall\n\n<ArticleImage src={myPhoto} alt="The hall at night" rounded />\n');
    expect(screen.getByTestId("mdx-editor-notice")).toHaveTextContent("Added getting-started/my-photo.png and showed it where the cursor was.");

    await user.click(within(pane).getByRole("switch", { name: "A shadow" }));
    await user.type(within(pane).getByRole("textbox", { name: "Caption" }), "Lit up");
    await user.click(within(pane).getByRole("button", { name: "Apply" }));
    expect(source().value).toContain('<ArticleImage src={myPhoto} alt="The hall at night" caption="Lit up" rounded shadow />');
    await expectNoAxeViolations(dialog);
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    await noDialog();
    expect(await within(preview()).findByRole("img", { name: "The hall at night" })).toHaveAttribute("src", "blob:photo");
  });

  it("asks an article with no folder to be saved first", async () => {
    const user = userEvent.setup();
    stubService({});
    mount();
    const dialog = await openSection(user, "Images");
    expect(within(dialog).getByTestId("mdx-editor-images-no-folder")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Save the article first" }));
    expect(await screen.findByRole("dialog", { name: "Save the article" })).toBeInTheDocument();
  });

  it("removes images — the import with the last that reads it", async () => {
    const user = userEvent.setup();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(window, "confirm").mockReturnValue(true);
    mount();
    setSource('import photo from "./photo.png"\n\n## Body\n\n<ArticleImage src={photo} alt="The hall" />\n\n<ArticleImage src={photo} alt="" caption="Again" />\n');
    source().setSelectionRange(0, 0);
    const dialog = await openSection(user, "Images");
    expect(within(listIn(dialog, "The article's images")).getByRole("button", { name: "The hall — ./photo.png" })).toHaveAttribute("aria-current", "true");
    await user.click(within(dialog).getByRole("button", { name: "Remove" }));
    expect(source()).toHaveValue('import photo from "./photo.png"\n\n## Body\n\n<ArticleImage src={photo} alt="" caption="Again" />\n');
    await user.click(within(dialog).getByRole("button", { name: "Remove" }));
    expect(source()).toHaveValue("## Body\n");
    expect(within(dialog).getByTestId("mdx-editor-images-message")).toHaveTextContent("Removed the image ./photo.png from the content, and its import");
  });
});

describe("the MDX editor's Delete article", () => {
  it("deletes the article with its translations, and the image it imports if ticked — the text kept, unsaved", async () => {
    const user = userEvent.setup();
    const service = stubService(
      { "getting-started/first-steps.mdx": 'import shell from "./cover.png";', "getting-started/first-steps.he.mdx": "x", "getting-started/cover.png": "png" },
      [{ path: "getting-started/first-steps.he.mdx", state: "new" }],
    );
    mount(FIRST_STEPS);
    await screen.findByText("Opened getting-started/first-steps.mdx.");
    await more(user, "Delete article…");
    const dialog = await screen.findByRole("dialog", { name: "Delete the article?" });
    expect(await within(dialog).findByTestId("mdx-editor-delete-translations")).toHaveTextContent("getting-started/first-steps.he.mdx");
    const image = await within(dialog).findByRole("checkbox", { name: "Delete getting-started/cover.png too" });
    await waitFor(() => expect(image).toBeEnabled());
    expect(within(dialog).getByTestId("mdx-editor-delete-not-in-git")).toHaveTextContent("getting-started/first-steps.he.mdx has never been committed");
    await user.click(image);
    await user.click(within(dialog).getByRole("button", { name: "Delete 3 files" }));

    await noDialog();
    expect(service.deletes).toEqual([{ paths: ["getting-started/first-steps.mdx", "getting-started/first-steps.he.mdx", "getting-started/cover.png"], folders: [] }]);
    expect(screen.getByTestId("mdx-editor-editing")).toHaveTextContent("A new article — not saved yet");
    expect(screen.getByTestId("mdx-editor-dirty")).toHaveTextContent("Unsaved changes");
  });
});
