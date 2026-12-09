/**
 * **The site's operator, filled in at build time** — the optional legal pages
 * (the Privacy Policy and the Cookies Notice, `src/views/blog/articles/app-pages/`)
 * are template texts: where they say how to reach whoever runs the site they
 * write `%PRIVACY_EMAIL%`, and the build puts in the value of its environment
 * (`plugins/siteOperator.ts`) — `.env.local` on a machine, the deploy's
 * variables in CI (`.claude/rules/legal-pages.md`). The pages name no person
 * and no postal address: the app collects nothing, so a contact is all they
 * need. Ported from the chess app's.
 *
 * A value can differ by language, any language the app has: `<VARIABLE>_<LANG>`
 * — `SITE_PRIVACY_EMAIL_HE` is the address in a `.he.mdx` file — and
 * `SITE_PRIVACY_EMAIL` everywhere else and where a language has none of its
 * own. Nothing here lists the languages: a new one needs no edit, and
 * `unknownSiteVariables` warns of a variable naming one the app has not got
 * (a typo, `_HEB`), or one it does not read.
 *
 * **One predicate decides whether the build has legal pages**,
 * `legalPagesConfigured`: every value, or none. Without them (a fresh clone, a
 * plain local run, a pull request's build) the build leaves the pages out —
 * no route, no chunk, no link — rather than publish a policy with no contact.
 * Some but not all is a mistake, and fails the build.
 *
 * Pure and import-free: `vite.config.ts` and `scripts/check-dist-blog.js`
 * read it in Node, as the app does.
 */

/** Each placeholder, and the variable that fills it. Add one here and in the texts, and every check follows. */
export const OPERATOR_PLACEHOLDERS = {
  PRIVACY_EMAIL: "SITE_PRIVACY_EMAIL",
} as const;

export type OperatorPlaceholder = keyof typeof OPERATOR_PLACEHOLDERS;

/** The prefix of every variable, as Vite's `loadEnv` takes it. */
export const SITE_ENV_PREFIX = "SITE_";

/** The build's environment, as far as it is read here. */
export type SiteEnv = Readonly<Record<string, string | undefined>>;

/** A placeholder as written in a document: `%PRIVACY_EMAIL%`. Any `%UPPER_CASE%` word is one, known or not. */
const PLACEHOLDER = /%([A-Z][A-Z0-9_]*)%/g;

const valueOf = (env: SiteEnv, name: string): string | undefined => {
  const value = env[name]?.trim();
  return value === undefined || value === "" ? undefined : value;
};

/** The variables `env` lacks for the legal pages — none when it has every one. */
export const missingOperatorVariables = (env: SiteEnv): string[] =>
  Object.values(OPERATOR_PLACEHOLDERS).filter((name) => valueOf(env, name) === undefined);

/** Whether `env` sets the variable `name` or a language's own of it (`<name>_<LANG>`). */
const touches = (env: SiteEnv, name: string): boolean =>
  Object.keys(env).some((key) => (key === name || key.startsWith(`${name}_`)) && valueOf(env, key) !== undefined);

/**
 * **Whether the build has legal pages**: every variable set → `true`; none,
 * nor any language's own → `false`. Anything between throws, naming the
 * missing ones — some variables but not all, or a language's own value
 * (`SITE_PRIVACY_EMAIL_HE`) with no plain one to fall back to: a deploy
 * that forgot one should not quietly lose its Privacy Policy.
 */
export const legalPagesConfigured = (env: SiteEnv): boolean => {
  const missing = missingOperatorVariables(env);
  if (missing.length === 0) return true;
  if (!Object.values(OPERATOR_PLACEHOLDERS).some((name) => touches(env, name))) return false;
  throw new Error(
    `The site's operator is half configured: ${missing.join(", ")} ${missing.length === 1 ? "is" : "are"} unset. ` +
      `Set ${missing.length === 1 ? "it" : "them"} for the legal pages (a language's own value, <VARIABLE>_<LANG>, falls back to the plain one), ` +
      `or unset every ${Object.values(OPERATOR_PLACEHOLDERS).map((name) => `${name}*`).join(", ")} variable to leave the pages out (.claude/rules/legal-pages.md).`,
  );
};

/** A placeholder's value in `language` — its `_<LANG>` variable first, then the plain one. */
export const operatorValue = (env: SiteEnv, placeholder: OperatorPlaceholder, language: string): string | undefined => {
  const name = OPERATOR_PLACEHOLDERS[placeholder];
  return (language === "en" ? undefined : valueOf(env, `${name}_${language.toUpperCase()}`)) ?? valueOf(env, name);
};

/**
 * The `SITE_*` variables of `env` the build reads none of — neither one of
 * `OPERATOR_PLACEHOLDERS`' nor `<one>_<LANG>` for a language of `languages`
 * but the default (whose value is the plain one's). A typo, a language the app
 * has not got, or a variable the pages no longer read: its value would be
 * silently ignored, so the build warns of it. `languages` is passed in, so
 * this module stays import-free.
 */
export const unknownSiteVariables = (env: SiteEnv, languages: readonly string[], defaultLanguage: string): string[] => {
  const known = new Set<string>(Object.values(OPERATOR_PLACEHOLDERS));
  for (const name of Object.values(OPERATOR_PLACEHOLDERS)) {
    for (const language of languages) if (language !== defaultLanguage) known.add(`${name}_${language.toUpperCase()}`);
  }
  return Object.keys(env)
    .filter((name) => name.startsWith(SITE_ENV_PREFIX) && !known.has(name) && valueOf(env, name) !== undefined)
    .sort();
};

/**
 * MDX reads `{` and `<` as code: a value is inserted as text, so those (and
 * the backslash that escapes them) are escaped. Markdown in a value — `*`,
 * `_` — stays Markdown.
 */
const asMdxText = (value: string): string => value.replace(/[\\{}<>]/g, (character) => `\\${character}`);

/**
 * **A document with its placeholders filled** for `language` (the file's
 * own). An unknown placeholder, or a known one with no value, throws, naming
 * it: a page must not go out with `%PRIVACY_EMAIL%` in it.
 */
export const fillOperatorPlaceholders = (text: string, env: SiteEnv, language: string): string =>
  text.replace(PLACEHOLDER, (_match, word: string) => {
    if (!(word in OPERATOR_PLACEHOLDERS)) {
      throw new Error(
        `%${word}% is no placeholder — the known ones are ${Object.keys(OPERATOR_PLACEHOLDERS).map((known) => `%${known}%`).join(", ")}`,
      );
    }
    const value = operatorValue(env, word as OperatorPlaceholder, language);
    if (value === undefined) throw new Error(`%${word}% has no value: ${OPERATOR_PLACEHOLDERS[word as OperatorPlaceholder]} is unset`);
    return asMdxText(value);
  });
