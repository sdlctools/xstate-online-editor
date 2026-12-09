#!/usr/bin/env node
/*
  **The pre-render** — the last step of `yarn build:static`
  (`.claude/rules/static-pages.md`): every page of `staticPagePaths()`
  (`src/staticPages.ts` — the front page, About, the Blog, and whatever else
  joins the list) rendered in every language and written into `dist/` as
  `<lang-prefix>/<path>/index.html`, which a static host serves with status 200
  at `<path>/`. Its head carries what the shell renders
  (`src/views/main/DocumentHead.tsx`): the title, the description, and — with
  `VITE_SITE_URL` — the canonical URL, the `hreflang` alternates and the link
  previews' tags; its `<html lang dir>` is the URL's language.

    vite build && vite build --ssr src/entry-server.tsx --outDir dist-ssr && node scripts/prerender.mjs

  Read from the environment, all optional:

    VITE_SITE_URL   the site's address (read through the server bundle, as the
                    build baked it): with it, sitemap.xml and robots.txt
    DEPLOY_TARGET   unset (any static host) | gh (GitHub Pages) | swa (Azure Static Web Apps)
    BASE_PATH       the sub-path the site is served under (read by vite.config.ts)

  - **The template is kept pristine** as `dist/app-shell.html` before the front
    page overwrites `dist/index.html`: it is the SPA fallback for every address
    no page is written for — `404.html` is a copy of it, and Static Web Apps'
    `navigationFallback` rewrites to it. Never a rendered page as a fallback.
  - **The Blog's old addresses** (`redirectFrom`): a refresh page at each, with
    the canonical of where it leads; on `swa`, real 301s instead.
  - **Per host**: `gh` adds `.nojekyll` and drops `app-shell.html` (its
    fallback is `404.html`); `swa` writes `staticwebapp.config.json` (the
    fallback, the 301s, headers).

  A page that fails to render, or renders a part that fell back to the browser,
  fails the build.
*/
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const DIST = resolve("dist");
const SERVER_ENTRY = resolve("dist-ssr/entry-server.js");
const TARGET = process.env.DEPLOY_TARGET ?? "";
if (!["", "gh", "swa"].includes(TARGET)) throw new Error(`prerender: DEPLOY_TARGET must be unset, gh or swa — not "${TARGET}"`);

if (!existsSync(resolve(DIST, "index.html"))) throw new Error("prerender: no dist/index.html — run vite build first");
if (!existsSync(SERVER_ENTRY)) throw new Error("prerender: no dist-ssr/entry-server.js — run vite build --ssr src/entry-server.tsx --outDir dist-ssr first");

// The pristine template — kept on a second run, which must not take a rendered front page for it.
const shellFile = resolve(DIST, "app-shell.html");
if (!existsSync(shellFile)) copyFileSync(resolve(DIST, "index.html"), shellFile);
const template = readFileSync(shellFile, "utf8");
if (!template.includes('<div id="root"></div>') || !/<title>[^<]*<\/title>/.test(template) || !/<html[^>]*>/.test(template)) {
  throw new Error("prerender: dist/app-shell.html is not the app's template (an <html>, a <title> and an empty #root)");
}

const server = await import(pathToFileURL(SERVER_ENTRY).href);
const { renderPage, staticPagePaths, blogRedirects, pageUrlOf, withTrailingSlash, localizedAppPath, colorSchemeScript, supportedLanguages, defaultLanguage, siteRoot, basePath } = server;

const errors = [];
const escapeHtml = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** `dist/<prefix>/<path>/index.html` for an unprefixed app path in a language. */
const fileFor = (path, language) => resolve(DIST, `.${localizedAppPath(withTrailingSlash(path), language)}`, "index.html");
const write = (file, text) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
};

/* --- the pages ------------------------------------------------------ */

const schemeScript = colorSchemeScript();
const sitemap = [];
const started = Date.now();
const paths = staticPagePaths();
let written = 0;

// One page at a time: the i18n language is the whole app's.
for (const path of paths) {
  for (const language of supportedLanguages) {
    const shown = localizedAppPath(withTrailingSlash(path), language);
    let rendered;
    try {
      rendered = await renderPage(path, language);
    } catch (error) {
      errors.push(`${shown}: did not render — ${error?.stack ?? error}`);
      continue;
    }
    for (const error of rendered.errors) errors.push(`${shown}: a part fell back to the browser — ${error.split("\n")[0]}`);
    const html = template
      .replace(/<html[^>]*>/, `<html lang="${language}" dir="${rendered.dir}">`)
      .replace(/<title>[^<]*<\/title>/, () => `${rendered.head}\n    ${schemeScript}\n    ${rendered.styles}`)
      .replace('<div id="root"></div>', () => `<div id="root">${rendered.html}</div>`);
    write(fileFor(path, language), html);
    written += 1;
    const { index, languages, modified } = rendered.page;
    if (siteRoot !== undefined && index && languages.includes(language)) {
      sitemap.push({
        loc: pageUrlOf(siteRoot, path, language),
        lastmod: modified,
        alternates:
          languages.length > 1
            ? [
                ...languages.map((alt) => [alt, pageUrlOf(siteRoot, path, alt)]),
                ...(languages.includes(defaultLanguage) ? [["x-default", pageUrlOf(siteRoot, path, defaultLanguage)]] : []),
              ]
            : [],
      });
    }
  }
}

/* --- the fallback and the old addresses ------------------------------ */

// The SPA fallback: the template the app boots from, never a rendered page.
copyFileSync(shellFile, resolve(DIST, "404.html"));
const redirects = blogRedirects();

if (TARGET !== "swa") {
  // A static host has no redirects: a page at the old address that sends the reader on, and tells a crawler where the page is now.
  for (const { from, to } of redirects) {
    for (const language of supportedLanguages) {
      const here = `${basePath}${localizedAppPath(withTrailingSlash(to), language).slice(1)}`;
      const canonical = siteRoot === undefined ? undefined : pageUrlOf(siteRoot, to, language);
      write(
        fileFor(from, language),
        [
          "<!doctype html>",
          `<html lang="${language}">`,
          "<head>",
          '<meta charset="utf-8">',
          `<title>${escapeHtml(here)}</title>`,
          ...(canonical === undefined ? [] : [`<link rel="canonical" href="${escapeHtml(canonical)}">`]),
          `<meta http-equiv="refresh" content="0; url=${escapeHtml(here)}">`,
          "</head>",
          `<body><a href="${escapeHtml(here)}">${escapeHtml(here)}</a></body>`,
          "</html>",
          "",
        ].join("\n"),
      );
    }
  }
}

/* --- per host -------------------------------------------------------- */

if (TARGET === "gh") {
  // GitHub Pages: its fallback is 404.html; no Jekyll pass over dist/.
  rmSync(shellFile);
  writeFileSync(resolve(DIST, ".nojekyll"), "");
}

if (TARGET === "swa") {
  const prefixes = supportedLanguages.filter((language) => language !== defaultLanguage);
  const config = {
    trailingSlash: "auto",
    // Every address no page is written for — a reader's record, a form — boots the app.
    navigationFallback: {
      rewrite: `${basePath}app-shell.html`,
      exclude: [`${basePath}assets/*`, `${basePath}blog/*`, ...prefixes.map((prefix) => `${basePath}${prefix}/blog/*`), "*.{png,jpg,jpeg,svg,ico,js,css,json,xml,txt,woff,woff2,map}"],
    },
    // An unknown Blog address: the app's own "no such article", with a real 404.
    responseOverrides: { 404: { rewrite: `${basePath}404.html` } },
    routes: [
      ...redirects.flatMap(({ from, to }) =>
        supportedLanguages.flatMap((language) => {
          const old = `${basePath}${localizedAppPath(from, language).slice(1)}`;
          const target = `${basePath}${localizedAppPath(withTrailingSlash(to), language).slice(1)}`;
          return [old, `${old}/`].map((route) => ({ route, redirect: target, statusCode: 301 }));
        }),
      ),
      { route: `${basePath}assets/*`, headers: { "Cache-Control": "public, max-age=31536000, immutable" } },
    ],
    globalHeaders: {
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    },
  };
  writeFileSync(resolve(DIST, "staticwebapp.config.json"), `${JSON.stringify(config, null, 2)}\n`);
}

/* --- sitemap and robots (with VITE_SITE_URL) ------------------------- */

if (siteRoot !== undefined) {
  const entry = ({ loc, lastmod, alternates }) =>
    [
      "  <url>",
      `    <loc>${escapeHtml(loc)}</loc>`,
      ...(lastmod === undefined ? [] : [`    <lastmod>${lastmod}</lastmod>`]),
      ...alternates.map(([language, href]) => `    <xhtml:link rel="alternate" hreflang="${language}" href="${escapeHtml(href)}"/>`),
      "  </url>",
    ].join("\n");
  writeFileSync(
    resolve(DIST, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${sitemap.map(entry).join("\n")}\n</urlset>\n`,
  );
  writeFileSync(resolve(DIST, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${siteRoot}sitemap.xml\n`);
}

/* --- the report ------------------------------------------------------ */

const seconds = ((Date.now() - started) / 1000).toFixed(1);
console.log(
  `prerender: ${written} pages (${paths.length} × ${supportedLanguages.length} languages) for ${TARGET || "any static host"} in ${seconds} s; ` +
    (siteRoot === undefined ? "no VITE_SITE_URL — no canonical, no sitemap" : `site ${siteRoot}, sitemap of ${sitemap.length}`),
);
if (errors.length > 0) {
  for (const error of errors) console.error(`prerender: ${error}`);
  console.error(`prerender: ${errors.length} problems — the build fails`);
  process.exit(1);
}
