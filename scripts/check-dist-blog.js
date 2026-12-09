#!/usr/bin/env node
/**
 * **The Blog, as built** — `yarn check:blog-build`, run after `yarn build`.
 * The Blog's manifest (`plugins/blogArticles.ts`) promises three things of a
 * production build, and this holds `dist/` to each:
 *
 * 1. **No draft ships.** For every article whose frontmatter says
 *    `draft: true`, neither its path nor a phrase of its body is in any file.
 *    The fixture draft, `writing-an-article/a-draft.mdx`, keeps this from
 *    passing on nothing.
 * 2. **No article's body is in the entry chunk** — only the metadata is eager.
 * 3. **One chunk per article** — every published article's phrase is in the
 *    chunk named after its file (`assets/<name>-<hash>.js`).
 *
 * The legal pages (`app-pages/` — the optional Privacy Policy and Cookies
 * Notice, `.claude/rules/legal-pages.md`) ship only in a build whose site
 * operator is configured — read here as the build reads it, so run this with
 * the same `SITE_*` environment (or `.env.local`) as `yarn build`. With them,
 * each is in its own chunk with no placeholder left; without them, nothing of
 * their text and no chunk of theirs (nor the screen's) ships, as a draft's
 * does not.
 *
 * A phrase is the first line of a body's prose, cut where the compiled output
 * would split or escape it. Node runs the shared frontmatter reader as it is
 * (type stripping), so this reads the files exactly as the build does.
 * Ported from the chess app's, less its pre-rendered pages.
 */
import { existsSync, globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { readArticlesDir } from "../plugins/blogArticles.ts";
import { loadSiteEnv } from "../plugins/siteOperator.ts";
import { isAppPagePath, readArticleFiles, splitFrontmatter } from "../src/lib/articleFrontmatter.ts";
import { legalPagesConfigured, OPERATOR_PLACEHOLDERS } from "../src/lib/siteOperator.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const DIST = join(ROOT, "dist");

const files = readArticlesDir(join(ROOT, "src/views/blog/articles"));
const textOf = new Map(files.map((file) => [file.name.replace(/\.mdx$/, ""), file.text]));
const { entries } = readArticleFiles(files);
const legalPages = legalPagesConfigured(loadSiteEnv(ROOT));

/**
 * A phrase from a body as the build writes it: the first line of prose (not
 * a heading, an import or export, a component, a fence or a list), cut
 * before its first inline markup, quote or non-ASCII letter — compiled MDX
 * splits a line at its markup, and a minifier escapes the rest.
 *
 * A fenced block's lines are quoted, not the article's own words, so they
 * count only with `quoted`: fine for finding the body's own chunk (a Hebrew
 * body's only ASCII may be a command), wrong for asking that nothing of a
 * draft ships anywhere.
 */
const phraseOf = (file, { quoted = false } = {}) => {
  const { body } = splitFrontmatter(textOf.get(file) ?? "");
  let fenced = false;
  for (const line of body.split("\n").map((text) => text.trim())) {
    if (/^(```|~~~)/.test(line)) fenced = !fenced;
    if ((fenced && !quoted) || line === "" || /^(#|import |export |<|\{|```|~~~|[-*>|]|\d+\.)/.test(line)) continue;
    const phrase = line.split(/[`*_[\]<>{}"'\\]|[^\x20-\x7e]/)[0].trim();
    if (phrase.length >= 16) return phrase.slice(0, 48);
  }
  return undefined;
};

const fail = (message) => {
  console.error(`check-dist-blog: ${message}`);
  process.exit(1);
};

if (!existsSync(DIST)) fail("there is no dist/ — run yarn build first");
const built = globSync("**/*", { cwd: DIST, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => {
    const path = join(entry.parentPath, entry.name);
    return { name: path.slice(DIST.length + 1), text: readFileSync(path, "utf8") };
  });
if (built.length === 0) fail("dist/ is empty — run yarn build first");
const entryName = /<script type="module"[^>]*src="[^"]*?\/(assets\/[^"]+\.js)"/.exec(built.find((file) => file.name === "index.html")?.text ?? "")?.[1];
if (entryName === undefined) fail("dist/index.html names no entry script");
const where = (needle) => built.filter((file) => file.text.includes(needle)).map((file) => file.name);
const problems = [];

// 1. No draft ships.
const drafts = entries.filter((entry) => entry.draft && entry.kind === "article");
if (drafts.length === 0) fail("no draft among the articles — the fixture, writing-an-article/a-draft.mdx, is missing");
for (const draft of drafts) {
  for (const needle of [draft.path, phraseOf(draft.file)]) {
    if (needle === undefined || (draft.language !== "en" && needle === draft.path)) continue;
    for (const name of where(needle)) problems.push(`a draft is in the build — ${name}: "${needle}" (articles/${draft.file}.mdx)`);
  }
}

// The legal pages. Without a site operator: nothing of theirs ships — no body, no chunk, not the screen's.
const appPages = entries.filter((entry) => isAppPagePath(entry.path) && entry.hasBody && entry.kind === "article");
const chunkOf = (file) => (name) => name.startsWith(`assets/${file.split("/").at(-1)}-`) && name.endsWith(".js");
const unshipped = legalPages ? [] : appPages;
for (const page of unshipped) {
  const phrase = phraseOf(page.file);
  if (phrase !== undefined) for (const name of where(phrase)) problems.push(`a legal page is in a build without its site operator — ${name}: "${phrase}" (articles/${page.file}.mdx)`);
}
const legalChunks = built.filter((file) => chunkOf("LegalMain")(file.name) || appPages.some((page) => chunkOf(page.file)(file.name)));
if (!legalPages) {
  for (const file of legalChunks) problems.push(`a legal page's chunk is in a build without its site operator — ${file.name}`);
  if (problems.length > 0) problems.push("(was dist/ built with SITE_PRIVACY_EMAIL? Then run this with it too.)");
} else {
  // With one: the screen's chunk, and no placeholder left in any of theirs (the bodies' own chunks: 2 and 3 below).
  if (!legalChunks.some((file) => chunkOf("LegalMain")(file.name))) problems.push("a build with the legal pages has no LegalMain chunk");
  for (const file of legalChunks) {
    for (const placeholder of Object.keys(OPERATOR_PLACEHOLDERS)) {
      if (file.text.includes(`%${placeholder}%`)) problems.push(`${file.name}: %${placeholder}% is left unfilled`);
    }
  }
}

// 2 and 3. Each published body in a chunk of its own — the one named after its file — and none in the entry.
const published = entries.filter((entry) => !entry.draft && entry.hasBody && entry.kind === "article" && !unshipped.includes(entry));
let measured = 0;
for (const article of published) {
  const phrase = phraseOf(article.file, { quoted: true });
  if (phrase === undefined) continue;
  measured += 1;
  const found = where(phrase);
  if (found.includes(entryName)) problems.push(`articles/${article.file}.mdx's body is in the entry chunk, ${entryName}: "${phrase}"`);
  const own = `assets/${article.file.split("/").at(-1)}-`;
  if (!found.some((name) => name.startsWith(own) && name.endsWith(".js"))) {
    problems.push(`articles/${article.file}.mdx has no chunk of its own (${own}….js holding "${phrase}") — found in ${found.join(", ") || "nothing"}`);
  }
}

if (problems.length > 0) fail(`\n${problems.join("\n")}`);
console.log(
  `check-dist-blog: ${drafts.length} draft file(s) absent; ${measured} of ${published.length} published bodies measured, each in its own chunk, none in ${entryName}; ` +
    (legalPages ? `the legal pages in, ${legalChunks.length} chunk(s), every placeholder filled.` : `no legal page (no SITE_PRIVACY_EMAIL): ${appPages.length} document(s) absent.`),
);
