---
paths:
  - "src/design-system/components/**"
  - "src/design-system/patterns/**"
  - "src/design-system/gallery/**"
  - "src/blocks/**"
  - "src/views/shared/**"
  - "src/views/dev/**"
  - "docs/design/**"
---

# The design system and its gallery

Loaded when you work on `src/design-system/` (components, patterns, gallery), `src/blocks/`, `src/views/shared/`, the
gallery's route or `docs/design/`. The full reference is [`docs/design/README.md`](../../docs/design/README.md) (tiers, sections, the
component rules, the gallery) and [`docs/design/adding-a-component.md`](../../docs/design/adding-a-component.md) (the
checklist); each section's components are documented in `docs/design/sections/<section>.md`. This file is what a
session must not get wrong.

## 1. Use it before writing UI

Before a screen hand-builds a table, a dialog, a field, an empty state or a menu, look it up: the gallery
(`yarn dev` → sidebar *Development* → *Design system*, `/dev/design`) shows every component and variation live, and
`docs/design/README.md` lists them by section. **A screen imports a section's `index.ts`**
(`design-system/components/dialogs`), never a component's file.

Wrapped MUI jobs come from here, not from MUI directly, in screens: `BaseDialog`/`ConfirmDialog`/`FormDialog`/…
instead of `Dialog`; `TableFrame` + cells or the `DataTable` pattern instead of a bare `Table`; `PanelTabs` instead of
`Tabs`; `IconAction` instead of `IconButton` + `Tooltip`; `SelectField`, `SwitchField`, `SliderField`… instead of the
raw inputs; `useSnackbar()` (the provider is in `AppThemeWithLang`) instead of a `Snackbar` of one's own. Layout
atoms (`Box`, `Stack`, `Typography`, `Paper`, `Button`) are fine directly. (The example screens in `views/items/`
predate the library and use MUI's `Table` directly — fine as a minimal example, but a real list screen should use
`DataTable`.)

## 2. Tiers and placement

| Tier | Folder | Knows the domain | Reads stores / routes |
| --- | --- | --- | --- |
| Screens | `src/views/<module>/` | yes | **yes — the only one** |
| Blocks | `src/blocks/<family>/<Name>/` | yes | no |
| Patterns | `src/design-system/patterns/<section>/<Name>/` | no | no |
| Base | `src/design-system/components/<section>/<Name>/` | no | no |

- The design system knows **no record, no store, no route, no catalog**: words are props (a screen passes `t(...)`),
  a link is a `LinkTarget` (`components/link.ts`), colours are the theme's. It never imports from `src/views/`,
  `src/lib/`, `src/data/`, `src/blocks/`, `src/locales/`, `src/i18n.ts`, the shell (`src/theme/`, `App.tsx`,
  `routes.tsx`) or `react-i18next` (the gallery alone uses it, for the themes' catalog names). The router appears in
  two places only, by design: `useTableUrlState` (it keeps a table's sort and page in the URL) and the gallery (its
  pages are routes). `src/design-system/boundary.test.ts` checks all of it over the source, text-based
  (`src/test/importBoundary.ts`; oxlint has no import-boundary rule).
- A base component never imports a pattern. A pattern composes base components (the same test).
- **Blocks** (`src/blocks/`, [`docs/design/blocks.md`](../../docs/design/blocks.md)) are the app's own components:
  domain-aware (they know its records and word themselves through `useTranslation()`) but presentational — records
  in as props, changes out as callbacks. Something domain-specific that two screens want, or that is big enough for
  its own gallery page, is a block; a piece one screen uses stays beside it. The tier ships the templates' `auth`,
  `commerce`, `marketing` and `people` families (`SignInForm`, `SignUpForm`, `ProviderButtons`, `ResetPasswordDialog`; `OrderSummary`,
  `AddressFields`, `PaymentFields`) `marketing` (`PricingCard`) and `people` (`EmployeeForm`) and one empty placeholder family (`general` in `families.ts`,
  rename it) so the registry is never empty when the templates go:
  - a block is `src/blocks/<family>/<Name>/` with the four files plus a `fixtures.ts` (its demo records, imported by
    its gallery and test only), re-exported from the family's `index.ts`, and a **row** in `docs/design/blocks.md`'s
    table — `blocks/conventions.test.ts` (`tierConventions.ts`, families may be empty) checks it;
  - `blocks/boundary.test.ts`: no screen, shell, router, `src/api/` or `src/data/`, and **none of the MUI atoms the
    design system wraps** (`Dialog`, `Table`, `Tabs`, `Snackbar`, `Alert`, `Tooltip`, `Menu`, `Switch`, `Slider`,
    `Autocomplete`, … — its `MUI_LOCK` names what to use instead), from their module or the barrel;
  - the gallery's **Blocks** tier is discovered by the route (`views/dev/design/blocksTier.ts`, handed to
    `DesignGallery tiers`), since the design system may not import a block; with no block it is left out of the menu.
    `blocks/families.test.ts` and `views/dev/design/DesignMain.test.tsx` hold with zero blocks as with many.

## 3. The house rules (checked by `conventions.test.ts` in each tier)

`src/test/tierConventions.ts` reads every source file as text and fails the suite when a component:
- is not a folder of `Name.tsx`, `Name.test.tsx`, `Name.gallery.tsx`, `index.ts`, re-exported from its section;
- lives in a section not registered in `components/sections.ts` (`SECTIONS`) or `patterns/sections.ts`
  (`PATTERN_SECTIONS`), or a registered section is empty;
- lacks a `testId` prop;
- writes a **colour literal** (`#fff`, `rgb(…)`) — palette keys only (`"text.secondary"`, `"divider"`), or `alpha()`
  over one;
- uses a **physical side** (`ml`, `mr`, `pl`, `pr`, `marginLeft`, `left:`, `textAlign: "left"`) — logical
  properties only;
- writes a literal `transition` (use `theme.transitions`, so reduced motion stops it);
- writes a `:focus-visible` rule without spreading `theme.mixins.focusRing`;
- has a gallery with no demo;
- has **no heading in its section's doc** (`## Name` in `docs/design/sections/<section>.md`, or
  `sections/patterns/<section>.md`).

So a new component is a folder, an `export *` line in its section's `index.ts`, a gallery, a test and a doc heading,
or the suite is red. Every table pattern (`…Table`) also takes the optional `paging` prop (`TablePaging`).

Not checked, but required (by review): a control's accessible name is a **required** prop (`VisibleLabel` or
`string`, with a `@ts-expect-error` case in its test — see `components/a11y.test.tsx`); a portalled part (dialog,
menu, popover) sets `dir` from the theme; a widget with non-page keys (a tree, a sortable table) takes a required
`hint`.

## 4. The gallery

- `*.gallery.tsx` default-exports `{ section, group?, title, demos: [{ name, render }] }` (`gallery/types.ts`) and **declares
  no component** (the fast-refresh lint rule): live state via `WithState`, a hook via `WithHook`, an open dialog via
  `DialogFrame`. Discovery is `import.meta.glob` (`gallery/discover.ts`) — no registration.
- A long section is listed **by category**: its `SECTIONS` entry lists `groups` (today Forms: `text`, `numbers`,
  `choices`, `dates-files`, `layout`) and each of its galleries names one (`group: "numbers"`). The menu nests the
  categories under the section, the breadcrumbs name the category unlinked, the address stays `<section>/<Name>`.
  `discover.test.ts` fails on a component of such a section without a registered `group`, or an empty category. A
  section with no `groups` (and a gallery with no `group`) behaves as before; an outside tier (`tiers`) may carry
  `groups` on its sections the same way.
- Demo data is generic and includes a **Hebrew** name wherever a reader's words show, for the RTL switch. Shared demo
  rows are `gallery/demoTable.tsx` (`DEMO_ROWS`, `demoTable`, `textCell`); a preview image stand-in is
  `gallery/demoPreview.tsx`.
- The preview builds its own theme (`buildTheme(theme, "light" | "dark", direction)` — one scheme, no CSS variables),
  emotion cache and `dir`; its switches never touch the app's theme. Its preview is a one-column grid
  (`minmax(0, 1fr)`), so a wide demo scrolls inside its frame.
- The route is `src/views/dev/design/DesignMain.tsx`, mounted by `routes.tsx`'s `devRoutes` through the route's own
  `lazy`, only under `import.meta.env.DEV`; so is the theme editor's (`/dev/theme-editor`,
  `views/dev/themeEditor/ThemeEditorMain.tsx`, `theming-and-languages.md` §2). The sidebar's *Development* folder is
  dev-only the same way (`navFolders`/`navItems`). Production builds contain none of it (`adding-a-component.md` §8
  has the grep).
- `vite.config.ts` `optimizeDeps.entries` scans `src/**/*.tsx` so the gallery's MUI imports are pre-bundled; without
  it the first visit after a fresh install fails once with "Outdated Optimize Dep".
- The gallery's own words (titles, demo names) are English and not in the catalogs: it never ships.

## 5. Where it came from, and porting more

The library began as the chess app's (`~/projects/chess-app/chessapp-analyze-v1/`, on the author's machine). The
apps later cloned from this boilerplate grew their own copies; their generic parts were collected back here in
2026-11 (on the author's machine):

| App | Path | What came from it |
| --- | --- | --- |
| chess | `~/projects/chess-app/chessapp-analyze-v1` | the competition tables (`ResultMark` with neutral `W`/`D`/`L` glyphs — a chess app passes `1`/`½`/`0` as `glyph`; `Flag`; `StandingsTable`, `CrossTable`, `Bracket`), the **folders** patterns (its Blocks folder family over the generic `FolderNode`), `ChangesStrip`, `NoticeDialog`, the theme editor and `yarn theme:bootstrap`, the content kit (from its blog) |
| talking-head-web | `~/projects/talking-head.dev/talking-head-web` | `ImageSlot`, `RecordCard`'s `selected`, `lib/download.ts`, `TextInputField`'s password, `SelectField`'s groups |
| controlfreak | `~/projects/controlfreak/frontend` | panes and inspector (`layout`), `timelines`, `graphs`, `MarkdownField`, `DocumentSections`, `StateBadge`, `DurationText`, `ToastStack`, `StatTile`, `PopoverIconAction`, `ExpandableRow`, `StatusTimeline`, `ForceLTR`, `LocalDataTable` (from its `ExecTable`), the Blocks scaffold |
| jira-sdlc-web | `~/src/skills-dev/jira-sdlc/jira-sdlc-web/frontend` | `charts` and the series palette, `MarkdownText`, `MermaidDiagram`, `StatTile`'s trend |
| sublimationapp-front-v5 | `~/projects/subappv4/sublimationapp-v4/sublimationapp-front-v5` | most upgrades to the shared components (`SelectField`, `PanelTabs`, `PickerList`, dialogs, `RadioGroupField` cards …), gallery categories, `NavRail`, `NavLinkList`, `FormSteps`, `SplitMenuButton`, `FloatingAction`, `surfaces`, `NumberField`, `SegmentedToggle`, `SectionedDialog`, `IconList`, `ListToolbar`, `DetailCard` |

Left out on purpose: controlfreak's `ChatThread` (`@mui/x-chat` was an alpha), sublimation's `SidesFields` and print
forms, the chess board tokens and jobs indicator.

To port another piece from any of them: copy its folder, add its `export *` to the section's `index.ts`, copy its doc
heading from that app's `docs/design/sections/…`, strip ticket numbers (`CTA-…`, `CFR-…`, `JSW-…`, `SUB-…`) and
domain words from comments, demos and test data (words become props, a domain type a generic one), and run
`yarn test:run` (the conventions test lists anything missing). When an app improved a component this boilerplate
already has, diff the two and bring the change as an optional prop whose absence is today's behaviour.
