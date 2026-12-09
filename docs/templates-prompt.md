# A prompt for a new templates section

Paste the block below into a new session to research one kind of site or app and add it to the Templates library: a
sidebar sub-folder with a lobby page and N made-up examples. Fill in the three lines at the top. The topics to
choose from, ranked, are in [`templates-research.md`](templates-research.md) §3.

- **Two related topics at once:** list both on the first line ("Account settings + onboarding"), and the lobby will
  group them.
- **Leave the sites line as "none — you pick"** unless you have favourites. The two examples given for the Startups
  research steered the whole set well.
- **No commit is asked for,** so you choose when to commit and open the PR.

````markdown
Templates: **<TOPIC — e.g. "AI chat apps" / "Documentation sites" / "Status pages">**
Examples to build: **<N, e.g. 6–10>**
Sites I want included in the research (optional): <URLs, or "none — you pick">

## The task

Add a new section to the Templates library: a sidebar sub-folder under *Templates* with a **lobby page** (a gallery of
cards, one per example, each a live miniature in that example's own look) and **N made-up examples** of this kind of
site or app. Each example should look like a different real product and feel complete: several pages or screens
where that kind of product has them, working interactions, realistic invented content in English and Hebrew.

Before anything else, read:
- `CLAUDE.md` and the rules it points to: `screens.md`, `shell-and-navigation.md`, `testing.md`; `design-system.md`
  before writing UI.
- `docs/templates-research.md`: what exists, the lessons and gotchas (§2), and the notes on this topic (§3).
- `src/views/templates/startups/`, the model to follow: its `README.md` (the research write-up), `startupTypes.ts`
  (a typed data model with a `Look` per example), `data/` (one file per example, loaded by the route's `loader`),
  `StartupsGalleryMain.tsx` + `StartupPreview.tsx` (its lobby, in the shared `catalog/TemplateLobby`), and the tests.
  Libraries (`views/templates/libraries/`) is the earlier, simpler version.

## How to work

1. **Branch.** Update `development` and create `feature/template-<name>` from it. Run git steps one at a time.
   Commit, push and open a PR into `development` only when I ask; I merge.
2. **Research in a real browser.** Use Claude in Chrome, not a text fetcher.
   - Run it as one background agent that writes notes to `/tmp/<name>-research.md`, so screenshots stay out of the
     main context.
   - Research at least 15–20 real products of this kind, plus my sites above. For each:
     - its exact URLs visited;
     - a short DOM extract: fonts, background, nav, headings;
     - screenshots at 0 / 25 / 50 / 75 / 100 % of the page;
     - one or two inner pages or app screens (sign up only where the product is free to try, and never with real
       credentials).
   - Leave cookie banners alone (never accept). Sign into nothing; submit no forms.
   - End the notes with: the common anatomy of this kind of product; what's new in 2026; and a proposal of N distinct
     archetypes. For each archetype: an invented name, what it is, which 1–3 real products it follows, its look, and
     its pages or screens.
3. **Tell me the N archetypes in a short table, then carry on.** Don't wait for an answer unless something is truly
   ambiguous.
4. **Build one engine, many examples.** Use typed data (`<name>Types.ts`) and one renderer, as in Startups.
   - Each example is a data file. Give it a `Look` made only from the theme: no colour literals, no second
     `ThemeProvider`. The theme's dark scheme on a subtree via `data-mui-color-scheme="dark"` is allowed.
   - Build from the design system first (`PanelTabs`, `DataTable`, `CodeBlock`, `SettingsSection`, `FormSteps`,
     `useSnackbar`…). Add to it only when nothing fits.
   - Write the first example in full yourself. Then hand the remaining data files to 2–3 parallel agents, each given
     the types, the finished example and the research notes, each owning only its own files.
   - Interactions must do something real on the page: filters, tabs, streaming text, toggles, forms with checks.
     Anything that would leave the app (sign up, pay, send) shows a snackbar saying what a real product would do.
5. **The lobby page.** A route at the section's root, drawn with the shared lobby
   (`views/templates/catalog/TemplateLobby.tsx`). The section's sidebar sub-folder links to it (`to` in
   `navFolders.ts`), it gets an entry in `templateCatalog.ts` (so the Templates index shows it and the trail knows it),
   and its route goes inside the `TemplateFrame` layout route. Each example appears as a card with:
   - a miniature of its first screen in its own look (decorative, `aria-hidden`);
   - its name as a link stretched over the card;
   - what it is, the real products it follows (`Intl.ListFormat`, each name in `<bdi>`);
   - links to its pages.

   The trail above every example leads back to the lobby. Coming back, by the trail or the browser's Back, restores
   the lobby's scroll and focuses the card that was opened (`TemplateLobby` does this).
6. **Routes and loading.** Use one lazy route per section with params. Each example's data is its own chunk,
   brought by the route's `loader` (`useLoaderData`), not Suspense. Moving between screens of one example scrolls to
   the top and focuses the new `h1`.
7. **Words.** Chrome strings go in both `locales/en.ts` and `he.ts`. Example content is `{ en, he }` data (`tx()`),
   in natural Hebrew. Code, ids and names stay as written. Use logical properties only; arrows flip under RTL.
8. **The research document is the section's `README.md`.** It covers:
   - the method;
   - every site visited, with its URLs, what its page or app has, and what was borrowed from it;
   - the common anatomy and the trends;
   - a table of the N examples and what each follows;
   - how the engine is built and how to add an example;
   - what the template leaves out.

   Paraphrase; don't copy text from the sites.
9. **Tests.**
   - A data test: the index matches the data, ids are unique, every word is in Hebrew, every section kind and layout
     is used.
   - A UI test: every page of every example (title, one `h1`, `h2`s in order), the lobby's cards, both ways back, the
     main interactions, misses for an unknown id or page, Hebrew, and axe.
10. **Check in a real browser** with a headless Playwright script kept outside the repo (see `CLAUDE.md`). Look at
    every example and the lobby, in light, dark and Hebrew, at 1280 px and 420 px wide. Look for:
    - console errors;
    - sideways scrolling, including elements whose `left < 0` under RTL;
    - blank backdrops: never call `theme.alpha()` on a series colour; use `color-mix`.

    Combine screenshots into contact sheets to save context.
11. **Gate before calling it done:** `yarn test:run`, `yarn lint` and `yarn build` all pass. Update `CLAUDE.md` (what
    ships, and the removal step under "Starting a new app"), the `screens.md` templates table, the `testing.md`
    coverage row, and the "what we have" table in `docs/templates-research.md`.
12. **Report:**
    - what was built, as a table;
    - where the research doc is;
    - what was checked;
    - any limits you hit in the data model.

Keep me posted with a short line at each step: research started, archetypes, engine, examples, checks.
````
