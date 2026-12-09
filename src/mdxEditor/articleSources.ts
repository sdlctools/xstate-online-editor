import type { ImportResolver } from "./compileMdx";

/**
 * **The Blog's files, as the editor reads them** — an article's text to open
 * it, and the images an article imports (`import photo from "./photo.png"`).
 * Both are lazy globs over `src/views/blog/articles/`, so a file is read only
 * when it is opened; and the editor is dev-only, so neither ships.
 *
 * `?raw` on an `.mdx` is its text, not a component: `vite.config.ts` leaves
 * a `?raw` import to Vite rather than to the MDX compiler.
 */

const ARTICLES_DIR = "../views/blog/articles/";

const mdxFiles = import.meta.glob<string>("../views/blog/articles/**/*.mdx", { query: "?raw", import: "default" });
/** The images beside the articles, each as the URL Vite serves it at — what `import photo from "./photo.png"` gives. */
const imageFiles = import.meta.glob<string>("../views/blog/articles/**/*.{png,jpg,jpeg,webp,gif}", { query: "?url", import: "default" });

/** An image an article may import. */
export const IMAGE = /\.(?:png|jpe?g|webp|gif)$/i;

/** An article file's MDX source, or `undefined` for no such file. */
export const loadArticleSource = async (file: string): Promise<string | undefined> => mdxFiles[`${ARTICLES_DIR}${file}.mdx`]?.();

/** The folder an article file sits in, under `articles/` — `guides`, or `""` at the root. */
export const folderOf = (file: string): string => file.split("/").slice(0, -1).join("/");

/** `./x.png` read from `folder` → its path under `articles/`, or `undefined` when it leaves it or is not relative. */
export const pathFrom = (folder: string, specifier: string): string | undefined => {
  if (!specifier.startsWith("./") && !specifier.startsWith("../")) return undefined;
  const parts = folder === "" ? [] : folder.split("/");
  for (const part of specifier.split("/")) {
    if (part === "." || part === "") continue;
    if (part === "..") {
      if (parts.length === 0) return undefined;
      parts.pop();
    } else parts.push(part);
  }
  return parts.join("/");
};

/**
 * An article's imports, resolved from `folder` as the bundler would from an
 * article there: an image beside it (its URL). `attached` (a path under
 * `articles/` → an image's object URL) is a file the editor has just
 * written, read before the glob has caught up.
 */
export const articleImportResolver = (folder: string, attached: Readonly<Record<string, string>> = {}): ImportResolver => ({
  keyOf: (specifier) => {
    if (!IMAGE.test(specifier)) return undefined;
    const path = pathFrom(folder, specifier);
    return path !== undefined && (`${ARTICLES_DIR}${path}` in imageFiles || path in attached) ? path : undefined;
  },
  load: (path) => attached[path] !== undefined ? Promise.resolve(attached[path]) : imageFiles[`${ARTICLES_DIR}${path}`](),
});
