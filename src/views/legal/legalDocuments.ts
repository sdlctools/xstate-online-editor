import type { AppLanguage } from "../../languages";
import { APP_PAGES_FOLDER } from "../../lib/articleFrontmatter";
import { appPageDocument, appPageFiles } from "../blog/articles";
import type { LegalPageId } from "./legalPages";

/**
 * **The legal pages' documents** — MDX files in the Blog's articles folder,
 * `articles/app-pages/<page>.mdx` with `<page>.he.mdx` beside it, so they are
 * checked, compiled and (by an MDX editor) opened like any article. They are
 * **not the Blog's** (`isAppPagePath`): not listed, not at `/blog/…`. Each is
 * its own lazy chunk, loaded when its page renders; in a build without the
 * legal pages there is none.
 *
 * Their frontmatter `title` is the page's name in the catalogs
 * (`pages.<page>`, which the route's title and the links read);
 * `legalDocuments.test.ts` holds the two together. A language with no file
 * shows the English one.
 */

/** The page's document in `language` — or its English one, with `language` saying which it is. */
export const legalDocument = (page: LegalPageId, language: AppLanguage) => {
  const document = appPageDocument(page, language);
  if (document === undefined) throw new Error(`${APP_PAGES_FOLDER}/${page}.mdx is missing`);
  return document;
};

/** The languages a page has a body in. */
export const legalLanguages = (page: LegalPageId): AppLanguage[] =>
  appPageFiles()
    .filter((file) => file.path === `${APP_PAGES_FOLDER}/${page}` && file.hasBody)
    .map((file) => file.language);
