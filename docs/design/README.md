# The design system

`src/design-system/` — the app's library of components, from the react-mui-app-boilerplate-2026 boilerplate, cut
down in spike v3 to **the parts the shell and Runtime v2 import**; the rest, with its gallery (`/dev/design`), is on
`spike/settle-app` (`~/projects/jsw-worktrees/spike-settle-app`). Everything in it is **generic**: it knows no
record, no store, no route and no catalog. Words arrive as props, a link as a `LinkTarget` (`components/link.ts`),
and colours from the theme.

## The tiers

| Tier | Folder | What | Imports |
| --- | --- | --- | --- |
| **Base** | `components/<section>/<Name>/` | One MUI job, wrapped with the house rules: a dialog, a field, a menu | MUI, `theme/`, other base sections |
| **Patterns** | `patterns/<section>/<Name>/` | A whole generic widget composed from base components: a tree, resizable panes | MUI, `theme/`, base sections |
| *(screens)* | `src/views/<module>/` | The app: reads routes, stores and the server, passes words through `t()` | anything |

The decision, in order: reads a store/route/the server → a screen's part; composes several base components into a
widget → a pattern; wraps one MUI job → a base component. A base component never imports a pattern; nothing in the
design system imports the app, the router or a catalog (`src/design-system/boundary.test.ts`).

Each section is a folder with an `index.ts` that is its **whole public surface**: import from
`design-system/components/dialogs`, never from `.../dialogs/ConfirmDialog/ConfirmDialog`. The registries are
`components/sections.ts` (`SECTIONS`) and `patterns/sections.ts` (`PATTERN_SECTIONS`).

## The sections

| Section | Components | Doc |
| --- | --- | --- |
| Dialogs | `BaseDialog`, `ConfirmDialog`, `FullScreenDialog` | [dialogs.md](./sections/dialogs.md) |
| Forms | `TextInputField`, `SelectField`, `SwitchField`, `RadioGroupField`, `FieldLabel`, `SegmentedToggle` | [forms.md](./sections/forms.md) |
| Feedback | `InlineAlert`, `SnackbarProvider` (+ `useSnackbar`), `StateBadge` (+ `STATE_PALETTE`, `STATE_ICON`) | [feedback.md](./sections/feedback.md) |
| States | `EmptyState` | [states.md](./sections/states.md) |
| Toolbars | `IconAction`, `PopoverIconAction`, `FloatingAction`, `ActionBar` | [toolbars.md](./sections/toolbars.md) |
| Navigation | `Breadcrumbs`, `NavDrawer`, `NavRail` | [navigation.md](./sections/navigation.md) |
| Tabs | `PanelTabs` | [tabs.md](./sections/tabs.md) |
| Menus | `AnchoredMenu` | [menus.md](./sections/menus.md) |
| Content | `CodeBlock` | [content.md](./sections/content.md) |
| **Patterns:** Trees | `TreeView` (a WAI-ARIA tree with the keyboard) | [patterns/trees.md](./sections/patterns/trees.md) |
| **Patterns:** Layout | `SplitPanes` (resizable panes) | [patterns/layout.md](./sections/patterns/layout.md) |

The shell uses `IconAction` (header), `NavDrawer` (narrow sidebar), `NavRail` (the collapsed sidebar),
`ConfirmDialog` (language switch) and `SnackbarProvider` (in `AppThemeWithLang`, so any screen calls
`useSnackbar()`); Runtime v2 the rest.

## The component rules

Checked over the source by each tier's `conventions.test.ts` (`src/test/tierConventions.ts`) where a test can:

- **A folder of its files** — `Name.tsx`, `Name.test.tsx`, `index.ts` — re-exported from its section's `index.ts`.
  *(tested)*
- **A `testId` prop**, from which its parts' ids derive (`<testId>-confirm`). *(tested)*
- **No colour literal**: palette keys (`"text.secondary"`, `"primary.main"`, `"divider"`) or `alpha()` over one. A
  colour the palette lacks is a new token in every theme. *(tested)*
- **Logical properties only**: `marginInlineStart`, `paddingInline`, `borderInlineEnd`, `insetInlineStart`,
  `textAlign: "start"`. Never `ml`/`mr`/`pl`/`pr`/`left`/`right`. *(tested)*
- **Motion through `theme.transitions`**, never a literal `transition`, so reduced motion stops it. *(tested)*
- **A focus ring**: a `:focus-visible` rule spreads `theme.mixins.focusRing`. *(tested)*
- **Named by a required prop** (`VisibleLabel` from `components/a11y.ts`, or `string`): no control without an
  accessible name.
- **Words as props**: the design system has no catalog; a screen passes `t(...)`.
- **Portalled parts carry the direction** (`dir` from the theme), since a dialog or a menu renders outside the
  mirrored tree.
- **Its entry in the docs**: a heading in its section's doc. *(tested)*

A component nothing imports any more goes, with its test and its doc heading; a section left empty goes with its
registry entry and its doc.

## Adding a component

The checklist: [`adding-a-component.md`](./adding-a-component.md).
