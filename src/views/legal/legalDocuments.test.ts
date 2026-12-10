import { describe, expect, it } from "vitest";

import i18n, { LANGUAGE_STORAGE_KEY, supportedLanguages } from "../../i18n";
import { THEME_STORAGE_KEY } from "../../theme/themeChoice";
import { SIDEBAR_STORAGE_KEY } from "../main/sidebarState";
import { appPageFiles, articleFiles, BLOG_FOLDERS, findBlogArticle } from "../blog/articles";
import { VIEW_KEY } from "../blog/BlogIndex";
import { CODE_STORAGE_KEY, PANES_STORAGE_KEY, VIEW_STORAGE_KEY } from "../machines/playground/PlaygroundMain";
import { SNAPSHOT_STORAGE_KEY } from "../machines/playground/SimulationPanel";
import { CODE_STORAGE_KEY as RUNTIME_CODE_KEY, SNAPSHOT_STORAGE_KEY as RUNTIME_SNAPSHOT_KEY } from "../machines/runtime-v1/storage";
import { CODE_STORAGE_KEY as RUNTIME_V2_CODE_KEY, SNAPSHOT_STORAGE_KEY as RUNTIME_V2_SNAPSHOT_KEY } from "../machines/runtime-v2/storage";
import { legalDocument, legalLanguages } from "./legalDocuments";
import { LEGAL_PAGES, LEGAL_PAGES_SHOWN, LEGAL_ROUTES } from "./legalPages";

/*
  The legal pages' documents, held to the code: they name everything the app
  keeps in the browser, give the privacy address by placeholder alone, link
  each other, and are not the Blog's. Ported from the chess app's
  `legalDocuments.test.ts`; the texts are this boilerplate's.
*/

// The documents' text as written (the module name is `?raw`, so not compiled and not filled in).
const sources = import.meta.glob("../blog/articles/app-pages/*.mdx", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const sourceOf = (page: string, language: string): string =>
  sources[`../blog/articles/app-pages/${page}${language === "en" ? "" : `.${language}`}.mdx`];

/**
 * **Every file of the app that keeps something in the browser**, and the keys
 * it keeps. The design system's own (`useNoticeDismissal`, `SplitPanes`) take
 * their key from the screen that uses them, so a screen passing one is listed
 * here; the gallery and the dev-only screens never ship.
 */
const STORING_FILES: Record<string, readonly string[]> = {
  "../../i18n.ts": [LANGUAGE_STORAGE_KEY],
  "../../theme/themeChoice.ts": [THEME_STORAGE_KEY],
  // Light / dark / system: MUI's `useColorScheme` keeps these (its default keys); the switch reads them.
  "../../theme/ColorModeIconDropdown.tsx": ["mui-mode", "mui-color-scheme-light", "mui-color-scheme-dark"],
  // Settings → Appearance sets the same colour mode through the same hook.
  "../settings/AppearanceTab.tsx": ["mui-mode", "mui-color-scheme-light", "mui-color-scheme-dark"],
  "../main/sidebarState.ts": [SIDEBAR_STORAGE_KEY],
  "../blog/BlogIndex.tsx": [VIEW_KEY],
  // The Machines Playground: the code in its editor, its panes' widths (`SplitPanes`), a saved snapshot.
  "../machines/playground/PlaygroundMain.tsx": [CODE_STORAGE_KEY, PANES_STORAGE_KEY, VIEW_STORAGE_KEY],
  "../machines/playground/SimulationPanel.tsx": [SNAPSHOT_STORAGE_KEY],
  // The tabbed Playground: the Playground's own two keys (the same code, the same saved snapshot), nothing new.
  "../machines/playground-tabs/storage.ts": [CODE_STORAGE_KEY, SNAPSHOT_STORAGE_KEY],
  // Runtime v1: its own code and saved snapshot, apart from the Playground's.
  "../machines/runtime-v1/storage.ts": [RUNTIME_CODE_KEY, RUNTIME_SNAPSHOT_KEY],
  // Runtime v2: its own two, apart from the Playground's and Runtime v1's.
  "../machines/runtime-v2/storage.ts": [RUNTIME_V2_CODE_KEY, RUNTIME_V2_SNAPSHOT_KEY],
};
const STORED = Object.values(STORING_FILES).flat();

/** The app's own source as text — not its tests, the design system (generic, keyed by its host) or the dev-only screens and MDX editor (never in a build). */
const appSources = import.meta.glob(
  ["../../**/*.{ts,tsx}", "!../../**/*.test.{ts,tsx}", "!../../test/**", "!../../design-system/**", "!../dev/**", "!../../mdxEditor/**"],
  { query: "?raw", import: "default", eager: true },
) as Record<string, string>;
// `useColorScheme` is MUI's: it keeps the colour mode in `localStorage` itself (`mui-mode`, `mui-color-scheme-*`).
const STORAGE_USE = /\b(?:localStorage|sessionStorage|indexedDB|storageKey|useNoticeDismissal|useColorScheme)\b|document\.cookie/;
/** The code without its comments — a file that only *mentions* `localStorage` in a comment keeps nothing. */
const withoutComments = (code: string): string => code.replace(/\/\*[\s\S]*?\*\/|(^|[^:])\/\/.*$/gm, "$1");

describe("the legal pages' documents", () => {
  it("are in the Blog's articles folder, and not the Blog's", () => {
    expect(LEGAL_PAGES_SHOWN).toBe(true);
    for (const page of LEGAL_PAGES) {
      expect(findBlogArticle(`app-pages/${page}`), page).toBeUndefined();
      expect(articleFiles().some((file) => file.path.startsWith("app-pages")), page).toBe(false);
      expect(appPageFiles().some((file) => file.path === `app-pages/${page}`), page).toBe(true);
    }
    expect(BLOG_FOLDERS.map((folder) => folder.path)).not.toContain("app-pages");
  });

  it("are titled as the catalogs name the page — its h1, its route's title and its links", () => {
    for (const language of supportedLanguages) {
      for (const page of LEGAL_PAGES) {
        const file = appPageFiles().find((entry) => entry.path === `app-pages/${page}` && entry.language === language);
        expect(file?.title, `${page} (${language})`).toBe(i18n.getFixedT(language)(`pages.${page}`));
      }
    }
  });

  it("have a document for every page in every language the app has", () => {
    for (const page of LEGAL_PAGES) {
      expect(legalLanguages(page).sort(), page).toEqual([...supportedLanguages].sort());
      for (const language of supportedLanguages) {
        expect(sourceOf(page, language), `${page} in ${language}`).toBeTruthy();
        expect(legalDocument(page, language).language).toBe(language);
      }
    }
  });

  it("knows every file that keeps something in the browser — a new one must be named in the pages", () => {
    const storing = Object.entries(appSources)
      .filter(([, text]) => STORAGE_USE.test(withoutComments(text)))
      .map(([file]) => file)
      .sort();
    expect(storing).toEqual(Object.keys(STORING_FILES).sort());
    for (const [file, keys] of Object.entries(STORING_FILES)) {
      for (const key of keys) {
        if (!key.startsWith("mui-")) expect(appSources[file], `${file} keeps ${key}`).toContain(`"${key}"`);
      }
    }
  });

  it("name every key the app keeps, in both pages and both languages", () => {
    for (const page of LEGAL_PAGES) {
      for (const language of supportedLanguages) {
        const text = sourceOf(page, language);
        for (const name of STORED) expect(text, `${page} (${language}) names ${name}`).toContain(`\`${name}\``);
      }
    }
  });

  it("say no cookie is set — the app's code sets none — and link each other", () => {
    for (const text of Object.values(appSources)) expect(text).not.toMatch(/document\.cookie/);
    expect(sourceOf("privacy", "en")).toContain("sets **no cookies**");
    expect(sourceOf("cookies", "en")).toContain("**The App sets no cookies.**");
    expect(sourceOf("privacy", "he")).toContain("**אינה מציבה עוגיות**");
    expect(sourceOf("cookies", "he")).toContain("**האפליקציה אינה מציבה עוגיות (cookies).**");
    for (const language of supportedLanguages) {
      expect(sourceOf("privacy", language), language).toContain("](/cookies)");
      expect(sourceOf("cookies", language), language).toContain("](/privacy)");
    }
  });

  it("end the Privacy Policy with the data controller, and give the privacy address by placeholder alone", () => {
    for (const language of supportedLanguages) {
      const headings = [...sourceOf("privacy", language).matchAll(/^## (.+)$/gm)].map((match) => match[1]);
      expect(headings.at(-1), `privacy (${language})`).toBe(language === "en" ? "Data controller" : "בעל השליטה במידע");
      for (const page of LEGAL_PAGES) {
        const text = sourceOf(page, language);
        // The address is the build's: the source names it by placeholder alone, and no other.
        expect(text, `${page} (${language}) has %PRIVACY_EMAIL%`).toContain("%PRIVACY_EMAIL%");
        expect(text.match(/%[A-Z][A-Z0-9_]*%/g)?.every((word) => word === "%PRIVACY_EMAIL%"), `${page} (${language})`).toBe(true);
        expect(text, `${page} (${language}) writes no email address of its own`).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
      }
    }
  });

  it("are templates: each tells its editor what to fill in, in comments that render nothing", () => {
    for (const page of LEGAL_PAGES) {
      for (const language of supportedLanguages) {
        const text = sourceOf(page, language);
        expect(text, `${page} (${language})`).toMatch(/^\{\/\* EDIT: .* \*\/\}$/m);
        // One line each: the dist check reads a body's lines as prose, and a comment's would never be in the build.
        for (const line of text.split("\n").filter((each) => each.includes("{/*"))) expect(line, `${page} (${language})`).toMatch(/\*\/\}$/);
      }
    }
  });

  it("are the routes the build has, one per page — the list a prerender reads", () => {
    expect(LEGAL_ROUTES).toEqual([
      { page: "privacy", path: "/privacy", title: "pages.privacy" },
      { page: "cookies", path: "/cookies", title: "pages.cookies" },
    ]);
  });
});
