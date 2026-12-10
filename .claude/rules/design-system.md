---
paths:
  - "src/design-system/components/**"
  - "src/design-system/patterns/**"
  - "src/views/shared/**"
  - "docs/design/**"
---

# The design system

Loaded when you work on `src/design-system/` (components, patterns), `src/views/shared/` or `docs/design/`. The full
reference is [`docs/design/README.md`](../../docs/design/README.md) (tiers, sections, the component rules) and
[`docs/design/adding-a-component.md`](../../docs/design/adding-a-component.md) (the checklist); each section's
components are documented in `docs/design/sections/<section>.md`. This file is what a session must not get wrong.

Spike v3 keeps **only what the shell and Runtime v2 import**. The boilerplate's full library (103 base components,
28 patterns, the Blocks tier) and its gallery (`/dev/design`) are on `spike/settle-app`
(`~/projects/jsw-worktrees/spike-settle-app`): port a component back from there when a screen needs it.

## 1. Use it before writing UI

Before a screen hand-builds a dialog, a field, an empty state or a menu, look it up in `docs/design/README.md` (and,
for what v3 dropped, in spike v2). **A screen imports a section's `index.ts`** (`design-system/components/dialogs`),
never a component's file.

Wrapped MUI jobs come from here, not from MUI directly, in screens: `BaseDialog`/`ConfirmDialog` instead of
`Dialog`; `PanelTabs` instead of `Tabs`; `IconAction` instead of `IconButton` + `Tooltip`; `SelectField`,
`SwitchField`, `TextInputField` instead of the raw inputs; `useSnackbar()` (the provider is in `AppThemeWithLang`)
instead of a `Snackbar` of one's own. Layout atoms (`Box`, `Stack`, `Typography`, `Paper`, `Button`) are fine
directly.

## 2. Tiers and placement

| Tier | Folder | Knows the domain | Reads stores / routes |
| --- | --- | --- | --- |
| Screens | `src/views/<module>/` | yes | **yes — the only one** |
| Patterns | `src/design-system/patterns/<section>/<Name>/` | no | no |
| Base | `src/design-system/components/<section>/<Name>/` | no | no |

- The design system knows **no record, no store, no route, no catalog**: words are props (a screen passes `t(...)`),
  a link is a `LinkTarget` (`components/link.ts`), colours are the theme's. It never imports from `src/views/`,
  `src/lib/`, `src/locales/`, `src/i18n.ts`, the shell (`src/theme/`, `App.tsx`, `routes.tsx`), `react-i18next` or
  the router. `src/design-system/boundary.test.ts` checks all of it over the source, text-based
  (`src/test/importBoundary.ts`; oxlint has no import-boundary rule).
- A base component never imports a pattern. A pattern composes base components (the same test).

## 3. The house rules (checked by `conventions.test.ts` in each tier)

`src/test/tierConventions.ts` reads every source file as text and fails the suite when a component:
- is not a folder of `Name.tsx`, `Name.test.tsx`, `index.ts`, re-exported from its section;
- lives in a section not registered in `components/sections.ts` (`SECTIONS`) or `patterns/sections.ts`
  (`PATTERN_SECTIONS`), or a registered section is empty;
- lacks a `testId` prop;
- writes a **colour literal** (`#fff`, `rgb(…)`) — palette keys only (`"text.secondary"`, `"divider"`), or `alpha()`
  over one;
- uses a **physical side** (`ml`, `mr`, `pl`, `pr`, `marginLeft`, `left:`, `textAlign: "left"`) — logical
  properties only;
- writes a literal `transition` (use `theme.transitions`, so reduced motion stops it);
- writes a `:focus-visible` rule without spreading `theme.mixins.focusRing`;
- has **no heading in its section's doc** (`## Name` in `docs/design/sections/<section>.md`, or
  `sections/patterns/<section>.md`).

So a new component is a folder, an `export *` line in its section's `index.ts`, a test and a doc heading, or the
suite is red. A component nothing imports any more is deleted with its test and doc heading; an emptied section goes
with its registry entry and its doc.

Not checked, but required (by review): a control's accessible name is a **required** prop (`VisibleLabel` or
`string`, with a `@ts-expect-error` case in its test — see `components/a11y.test.tsx`); a portalled part (dialog,
menu, popover) sets `dir` from the theme; a widget with non-page keys (a tree) takes a required `hint`.

## 4. Where it came from

The library began as the chess app's (`~/projects/chess-app/chessapp-analyze-v1/`), grew in the apps cloned from the
react-mui-app-boilerplate-2026 boilerplate (talking-head-web, controlfreak, jira-sdlc-web, sublimationapp-front-v5),
and was collected back into the boilerplate in 2026-11; spike v2's copy of this file has the table of what came from
where. To port a piece back: copy its folder (from spike v2), add its `export *` to the section's `index.ts` (and the
section to its registry, with its doc, if it is new), copy its doc heading, and run `yarn test:run` (the conventions
test lists anything missing).
