# Folders patterns — `src/design-system/patterns/folders/`

A reader's own nested folders, whatever an app files in them (documents,
projects, saved searches): the model and its reads, the tree, the picker, a
folder's actions, and the three dialogs that create or rename, move and delete
one. Built from the [`TreeView`](./trees.md#treeview) pattern and the base
[`PickerList`](../lists.md), [`IconAction`](../toolbars.md) and
[dialogs](../dialogs.md). Import from `patterns/folders`. Every word is a prop
(a screen passes `t(…)`), including the "none" row's ("Unfiled", "Top level")
and the name of a folder with no name ("Untitled folder").

Gallery: `/dev/design/patterns/folders/FolderTree` and its neighbours.

## The model — `folderTree.ts`

- **`FolderNode = { id, name, parentId: string | null }`** — `null` the top
  level. A folder holds no list of its children (they are derived from the
  list) and knows nothing of what is filed in it: an app's records name their
  folder (`FiledRecord = { folderId: string | null }`, `null` unfiled). An
  app's folder may carry more fields; the helpers are generic over it and keep
  it whole.
- **The rules every read applies** — a `parentId` that does not resolve (or
  names the folder itself) reads as the top level, so a half-broken list
  still shows every folder; a cycle (`a → b → a`) is cut, never walked for
  ever. A move should refuse a folder's own subtree (`folderSubtree`), so the
  cuts are defence in depth.
- **The reads** — `folderChildren(folders, parentId)` (direct children,
  sorted by name with `localeCompare`, so Hebrew sorts in Hebrew order);
  `folderPath(folders, id)` (the chain from the top level down to and
  including the folder — a breadcrumb; empty for an unknown id);
  `folderSubtree(folders, id)` (a `Set` of the folder's id and everything
  under it — what a move leaves out, what a delete takes); `folderForest(folders)`
  (the whole tree nested, `FolderBranch = { folder, children }` — every
  folder once, a cycle's folders set at the top level after the rest);
  `flattenFolders(folders)` (the same as one list, parents first,
  `FlattenedFolder = { folder, depth }`); `recordsInFolder(records, folders, id)`
  (the records in the folder and in every folder beneath, in the order given).
  Unit-tested in `folderTree.test.ts`.

## FolderTree

- **Purpose** — the reader's folders as a tree: `folderForest` drawn by
  `TreeView`, each folder a destination (its row selects it, its chevron or
  the arrow keys open it), an optional count beside each, and an optional
  top-level row for "everything" (`labels.root`; it answers `null`).
- **Props** — `folders`, `counts?` (by folder id), `rootCount?`,
  `selectedId: string | null | undefined` (`null` the top-level row,
  `undefined` none), `onSelect(id | null)`, `open` + `onToggle` (controlled:
  the screen opens the selected folder's ancestors, `ancestorsOf` from
  `patterns/trees`), `labels: { tree, hint, root?, toggle(name, open),
  untitled }` (build them once — the nodes are rebuilt when they change),
  `testId`. `folderTreeNodes(folders, { counts?, icon?, untitled })` is the
  conversion alone; `FOLDER_TREE_ROOT` (`"folders-root"`) is the top-level
  row's id, which no folder may have.
- **Accessible** — `TreeView`'s: a WAI-ARIA tree named by `labels.tree`,
  its keys explained by the **required** `labels.hint` (`aria-describedby`),
  the selection `aria-current="page"`, names `dir="auto"`.
- **Test ids** — `testId` (the tree), `-<folder id>` (a row; its chevron
  `-toggle`, its open children `-group`), `-folders-root`.
- **Variations** (one demo each) — counts, opened on the selection; the
  top-level row selected; no top-level row; no folders; one folder; an
  untitled folder; a half-broken list; long names; Hebrew (RTL); 1,100
  folders.

## FolderPicker

- **Purpose** — pick a folder: the tree as one flat list of choices
  (`PickerList`), parents before children, indented by depth from the inline
  start, a "none" row first. Flat rather than collapsible — a closed branch
  would hide the folder the reader means to pick. Filing a record and moving
  a folder pick through it.
- **Props** — `folders`, `value: string | null | undefined` (`null` the
  none row, `undefined` nothing chosen), `onChange(id | null)`, `noneLabel`
  ("Unfiled", "Top level"), `untitledLabel`, `ariaLabel` (**required**),
  `exclude?` (any iterable of ids — an array, or `folderSubtree`'s set),
  `maxHeight?` (a bordered frame that scrolls, in a form), `testId`,
  `noneTestId?`.
- **Accessible** — `PickerList`'s: a named list of buttons, the chosen one
  `aria-current`; names `dir="auto"`.
- **Test ids** — `testId` (the list), `-<folder id>`, `-none` (or
  `noneTestId`).
- **Variations** (one demo each) — filing a record (with an untitled
  folder); moving a folder (its subtree left out); no folders; sixty-six in a
  frame; Hebrew (RTL — the indent mirrors).

## FolderActions

- **Purpose** — a folder's actions, the same icons in the same order on
  every folder an app shows (`FOLDER_ACTIONS`: new folder inside, upload
  into, download, rename, move, delete). A list offers the ones it passes.
- **Props** — `folderId` (the tail of each test id), `actions:
  Partial<Record<FolderAction, FolderActionSpec>>` — each `{ label,
  disabled?, onClick }` or `{ label, disabled?, link }` (a `LinkTarget`); the
  `label` is **required** (the tooltip and the accessible name: name the
  folder in it, "Rename Clients"), and an action does something — the types
  refuse one with neither a callback nor a link — `testId`.
- **Accessible** — each an `IconAction`: a button (or a link) named by its
  label, its tooltip the same words.
- **Test ids** — `<testId>-<action>-<folderId>`.
- **Variations** (one demo each) — four actions; an empty folder (download
  off, no move); all six with the upload a link, in Hebrew (RTL).

## FolderNameDialog

- **Purpose** — the one dialog a new folder and a renamed one open: a
  `FormDialog` with one field, re-seeded each time it opens, Save off while
  the name is blank, Enter saving, the name trimmed. A new folder can be
  given its parent too (`parents`): a `FolderPicker` under the name, the top
  level by default.
- **Props** — `open`, `title` ("New folder", "Rename folder"), `initial`
  (the folder's own name, or `""`), `onSave(name, parentId)` (the dialog
  closes after it; `parentId` is `null` without a picker), `onClose`,
  `labels: { name, cancel, save }`, `parents?: { folders, initial?, labels:
  { picker, none, untitled } }`, `testId`, `dialogProps?`.
- **Accessible** — a dialog named by its title (direction from the theme,
  `BaseDialog`'s), the field named by `labels.name`, focused as it opens,
  `dir="auto"`; the picker a list named `parents.labels.picker`.
- **Test ids** — `<testId>-name` (the dialog), `-name-input`, `-name-cancel`,
  `-name-save`, `-name-parent` (each folder `-name-parent-<id>`, the top
  level `-name-parent-top`).
- **Variations** (one demo each) — a new folder; with its parent; inside the
  folder on screen; renaming; Hebrew (RTL).

## FolderMoveDialog

- **Purpose** — where something moves: a folder into another (never into
  its own subtree — pass `exclude={folderSubtree(folders, id)}`) or a record
  into a folder. A `FolderPicker` in a `BaseDialog`, a pick moving it at
  once, Cancel the only button.
- **Props** — `open`, `folders`, `current` (where it is now — marked),
  `exclude?`, `onMove(id | null)` (the dialog does not close itself),
  `onClose`, `labels: { title, cancel, none, untitled, picker }`, `testId`,
  `dialogProps?`.
- **Test ids** — `<testId>-move-dialog`, `-picker` (each folder
  `-picker-<id>`), `-move-top` (the none row), `-move-cancel`.
- **Variations** (one demo each) — moving a folder; moving a record; Hebrew
  (RTL).

## FolderDeleteDialog

- **Purpose** — delete a folder that is not empty: the destructive confirm
  (`ConfirmDialog tone="destructive"`, a contained red button) saying before
  it runs what becomes of the contents (`message` — the app's rule: kept and
  moved up, or deleted with it) and how much there is (`counts?`). An empty
  folder need not ask.
- **Props** — `open`, `title` ("Delete folder: Clients"), `message`,
  `counts?`, `confirmLabel`, `cancelLabel`, `onConfirm` (the dialog closes
  after it), `onClose`, `testId`, `dialogProps?`.
- **Test ids** — `<testId>-delete` (the dialog), `-delete-text`,
  `-delete-counts`, `-delete-cancel`, `-delete-confirm`.
- **Variations** (one demo each) — with counts; the message alone; Hebrew
  (RTL).
