# The design system

`src/design-system/` — the app's library of components, ported from chessapp-analyze-v1 without its chess parts, then
grown with the generic parts of the apps cloned from this boilerplate (`.claude/rules/design-system.md` §5).
Everything in it is **generic**: it knows no record, no store, no route and no catalog. Words arrive as props, a link
as a `LinkTarget` (`components/link.ts`), and colours from the theme.

The gallery shows every component, every variation, under any theme, either colour scheme and either direction:
**`/dev/design`** in `yarn dev` (the sidebar's *Development* folder). It is dev-only and never reaches a build.

## The tiers

| Tier | Folder | What | Imports |
| --- | --- | --- | --- |
| **Base** | `components/<section>/<Name>/` | One MUI job, wrapped with the house rules: a dialog, a field, a table cell, a menu | MUI, `theme/`, other base sections |
| **Patterns** | `patterns/<section>/<Name>/` | A whole generic widget composed from base components: a data table, a tree, an upload panel | MUI, `theme/`, base sections |
| **Blocks** | `src/blocks/<family>/<Name>/` (outside the design system) | The app's own components: know its records, word themselves through `useTranslation()`, but take their data as props — a record's card, its status chip, a table of them. Ships empty: [blocks.md](./blocks.md) | the design system, `src/lib/`, MUI's layout atoms, `react-i18next` — no screen, router, API or data, none of the MUI atoms the design system wraps |
| *(screens)* | `src/views/<module>/` | The app: reads routes, stores and the server, passes words through `t()` | anything |

The decision, in order: reads a store/route/the server → a screen's part; knows the app's records and is wanted on
more than one screen → a block; composes several base components into a widget → a pattern; wraps one MUI job → a
base component. A base component never imports a pattern; nothing in the design system imports the app, a block or a
catalog (`src/design-system/boundary.test.ts`, `src/blocks/boundary.test.ts`).

Each section is a folder with an `index.ts` that is its **whole public surface**: import from
`design-system/components/dialogs`, never from `.../dialogs/ConfirmDialog/ConfirmDialog`. The registries are
`components/sections.ts` (`SECTIONS`) and `patterns/sections.ts` (`PATTERN_SECTIONS`), in gallery order.

## The sections

| Section | Components | Doc |
| --- | --- | --- |
| Dialogs | `BaseDialog`, `ConfirmDialog`, `DeleteManyDialog`, `FormDialog`, `FullScreenDialog`, `ProgressDialog` (+ `useCancellableJob`), `SectionedDialog`, `NoticeDialog` (+ `useNoticeDismissal`) | [dialogs.md](./sections/dialogs.md) |
| Tables | `TableFrame`, `SortHeaderCell`, `PickHeaderCell`, `PickCell`, `RowActionsCell`, `TablePager`, `EmptyTableRow`, `LoadingTableRow`, `NumberCell`, `DateCell`, `ResultMark`, `LabelChip`, `Flag`, `useTableUrlState` (+ `sortRows`) | [tables.md](./sections/tables.md) |
| Forms | `TextInputField`, `SearchField`, `SelectField`, `CheckboxField`, `SwitchField`, `RadioGroupField`, `SliderField`, `ColorField`, `CopyField`, `NumberField`, `DateRangeFields`, `FileInputButton`, `ImageSlot`, `FieldLabel`, `SegmentedToggle`, `SettingsFrame` (+ `useDraft`), `SettingsSection` | [forms.md](./sections/forms.md) |
| Autocompletes | `SelectAutocomplete`, `SuggestAutocomplete`, `ChipsAutocomplete` | [autocompletes.md](./sections/autocompletes.md) |
| Feedback | `InlineAlert`, `FeedbackStrip`, `StatusText`, `SnackbarProvider` (+ `useSnackbar`), `StateBadge` (+ `STATE_PALETTE`, `STATE_ICON`), `DurationText` (+ `formatDuration`), `ToastStack`, `ChangesStrip` | [feedback.md](./sections/feedback.md) |
| States | `EmptyState`, `MissState`, `LoadingLine`, `LoadingSpinnerLine`, `ProgressLine`, `ProgressChip` | [states.md](./sections/states.md) |
| Toolbars | `IconAction`, `ToggleIconAction`, `HintButton`, `SplitMenuButton`, `PopoverIconAction`, `FloatingAction`, `ActionBar`, `SelectionBar`, `ListScreenHeader`, `ViewToggle` | [toolbars.md](./sections/toolbars.md) |
| Navigation | `NavDrawer`, `NavRail`, `NavLinkList`, `IconLinkRow`, `SidebarFooter`, `Breadcrumbs`, `BackButton`, `FormSteps`, `ExpandToggle` | [navigation.md](./sections/navigation.md) |
| Tabs | `PanelTabs` | [tabs.md](./sections/tabs.md) |
| Menus | `AnchoredMenu`, `ContextMenu` | [menus.md](./sections/menus.md) |
| Lists | `RecordRow`, `FolderRow`, `PickerList`, `KeyValueList`, `ExpandableRow`, `IconList`, `Checklist` | [lists.md](./sections/lists.md) |
| Cards | `CardGrid`, `RecordCard`, `FolderCard`, `IconCard`, `StatTile` | [cards.md](./sections/cards.md) |
| Surfaces | `Panel`, `PanelSection`, `PreviewFrame`, `PicturePane`, `WorkspaceColumns` — non-interactive containers | [surfaces.md](./sections/surfaces.md) |
| Charts | `SeriesChart`, `Sparkline` (+ `trendDirection`), `StackedChart`, `ShareBars` — plain SVG in the theme's series colours | [charts.md](./sections/charts.md) |
| Content | `CodeBlock`, `InlineCode`, `ProseTable`, `Figure` — the article kit: code, a table and an image in prose | [content.md](./sections/content.md) |
| **Patterns:** Tables | `DataTable` — toolbar, filters, sortable/pickable columns, row actions, row links, groups, paging; `LocalDataTable` (+ `useLocalTableState`) — one that keeps its own sort and page; the competition tables `StandingsTable`, `CrossTable` and `Bracket` | [patterns/tables.md](./sections/patterns/tables.md) |
| **Patterns:** Trees | `TreeView` (a WAI-ARIA tree with the keyboard), `TreePicker` (a tree hung from a button) | [patterns/trees.md](./sections/patterns/trees.md) |
| **Patterns:** Forms | `UploadPanel` — a file picked or dropped, read, its problems shown | [patterns/forms.md](./sections/patterns/forms.md) |
| **Patterns:** Folders | `FolderTree`, `FolderPicker`, `FolderActions`, `FolderNameDialog`, `FolderMoveDialog`, `FolderDeleteDialog` over the `FolderNode` model (`folderTree.ts`) — a reader's own nested folders | [patterns/folders.md](./sections/patterns/folders.md) |
| **Patterns:** Layout | `SplitPanes` (resizable panes), `InspectorPanel` (a side panel with tabs), `DetailTabs` (a record's tabs beside an aside) | [patterns/layout.md](./sections/patterns/layout.md) |
| **Patterns:** Toolbars | `ListToolbar` — a list's search, filters and actions in a sticky bar | [patterns/toolbars.md](./sections/patterns/toolbars.md) |
| **Patterns:** Cards | `DetailCard` — a record as a card: header, picture, tags, facts, actions | [patterns/cards.md](./sections/patterns/cards.md) |
| **Patterns:** Content | `MarkdownText` (+ `markdownComponents`, `isSafeHref`), `MarkdownField` (Write / Preview), `MermaidDiagram` (mermaid loaded on first use), `DocumentSections` ("On this page") | [patterns/content.md](./sections/patterns/content.md) |
| **Patterns:** Timelines | `TimeAxis` (+ `createTimeScale`, `findIdleGaps`, `formatTick`), `TraceTimeline` (a Gantt-like WAI-ARIA tree, idle gaps compressed, zoom), `ReplayControls` (+ `useReplayClock`), `StatusTimeline` (a run's stages in order) | [patterns/timelines.md](./sections/patterns/timelines.md) |
| **Patterns:** Graphs | `CommitGraph` (+ `layoutCommitGraph`) — a git history as lanes in the series colours | [patterns/graphs.md](./sections/patterns/graphs.md) |

The app's shell already uses some: `IconAction` (header), `NavDrawer` (narrow sidebar), `ConfirmDialog` (language
switch), `SnackbarProvider` (in `AppThemeWithLang`, so any screen calls `useSnackbar()`).

## The component rules

Checked over the source by each tier's `conventions.test.ts` (`src/test/tierConventions.ts`) where a test can:

- **A folder of four files** — `Name.tsx`, `Name.test.tsx`, `Name.gallery.tsx`, `index.ts` — re-exported from its
  section's `index.ts`. *(tested)*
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

## The gallery — `src/design-system/gallery/`

- **Discovery**: every `*.gallery.tsx` under `components/` and `patterns/` is found by `import.meta.glob`
  (`discover.ts`) — a new component's demos appear with no registration. Its page is
  `/dev/design/<section>/<Name>` (base) or `/dev/design/patterns/<section>/<Name>`.
- **A gallery module** default-exports `{ section, group?, title, demos: [{ name, render }] }` (`types.ts`) and
  declares no component: live state goes through `WithState`, a hook through `WithHook`, an open dialog through
  `DialogFrame` (it portals into the demo's box, so several dialogs show open side by side).
- **Categories**: a section whose list grows long lists its `groups` in its registry entry (`components/sections.ts`
  — Forms: Text, Numbers, Choices, Dates and files, Labels and layout), and each of its galleries names one
  (`group: "numbers"`). The menu then nests tier → section → category → component, each category with its count,
  and the breadcrumbs name the category, unlinked (it has no page); the page's address stays `<section>/<Name>`, and
  a section's landing is the first component of its first category. A section without `groups` lists its components
  directly, as before. `discover.test.ts` fails on a component of a section with categories that names none (or one
  not registered), and on a registered category left empty. A tier handed in through `tiers` gets the same: its
  sections may carry `groups` (`groupGallery(modules, registry)` fills them from a registry that lists them).
- **The preview** is its own theme — `buildTheme(theme, "light" | "dark", direction)`, one scheme, no CSS variables
  — with its own emotion cache and `dir`, so the switches (theme, scheme, LTR/RTL) change the preview only.
- **Tiers from outside**: `DesignGallery` takes `tiers` — the route hands in the third, **Blocks**
  (`src/views/dev/design/blocksTier.ts`, every `src/blocks/**/*.gallery.tsx` grouped by `BLOCK_FAMILIES`), at
  `/dev/design/blocks/<family>/<Name>`. A tier with nothing in it (Blocks before the first block) is left out.
- The route (`src/views/dev/design/DesignMain.tsx`) is `lazy` and exists only under `import.meta.env.DEV`, so a
  production build has no gallery chunk.

## Adding a component

The checklist: [`adding-a-component.md`](./adding-a-component.md).
