import type { SvgIconComponent } from "@mui/icons-material";
import DeviceHubRoundedIcon from "@mui/icons-material/DeviceHubRounded";

import type { LocalizedText } from "../../lib/localizedText";
import { navBranches, type NavBranchData } from "./navBranches";
import type { NavHint } from "./navItems";

/**
 * Folders are the groupings in the sidebar. Each screen names exactly one of
 * them in `NavItem.folder`; the folder itself is an id with a name and an
 * icon. Routes stay global — a folder is an organisational overlay over
 * `routes.tsx`, not a route of its own, so nothing here appears in a URL.
 *
 * `navFolders` is a **tree**: a folder can hold sub-folders and screens at the
 * same time, to any depth. Nesting one is a data edit here; the renderer in
 * `Sidebar.tsx` recurses and needs no change.
 *
 * To add a folder: place it in `navFolders` (nested or not), give it a
 * `labelKey` present in both `en.ts` and `he.ts`, and set `folder` on the
 * screens that join it. A folder whose sub-folders and screens are made from
 * data (the examples) is a **branch** instead (`navBranches.ts`): it joins
 * this list after the hand-written folders.
 */
export type NavFolderId = string;

/**
 * An action on a folder, in the ⋮ menu beside its row (`Sidebar.tsx`): its words (a catalog key and its values) and
 * what it does. The folders of My projects and the Local folder have them (New folder, Rename, Move, Delete).
 */
export type NavAction = { id: string; labelKey: string; values?: Readonly<Record<string, string | number>>; onSelect: () => void };

export type NavFolder = {
  id: NavFolderId;
  /** i18n key. */
  labelKey: string;
  /** A data label instead of chrome; `labelKey` still names its kind. */
  label?: LocalizedText;
  icon: SvgIconComponent;
  /**
   * The folder is a page of its own as well as a grouping: its row links there and a chevron beside
   * it opens and closes it. Being on that page opens the folder.
   */
  to?: string;
  /** A destination folder's link carries the address's query along, as a screen's may (`NavItem.keepSearch`). */
  keepSearch?: boolean;
  /** Sub-folders. A folder may carry these *and* screens of its own. */
  children?: NavFolder[];
  /**
   * The folder is one destination, not a grouping: the top level renders its
   * single screen as one clickable row under the **folder's** own name and
   * icon, navigating straight to that screen — no expand toggle, one click
   * (`navTree.ts`, `foldSingleEntryFolders`).
   */
  singleEntry?: boolean;
  /**
   * The folder is the app's own chrome, not a place in it: a **top-level**
   * folder so marked renders in its own section at the sidebar's foot, under
   * a divider, apart from the screens above (`Sidebar.tsx`).
   */
  pinToBottom?: boolean;
  /** The folder stays a folder whatever it holds: a sub-folder with a single screen is otherwise drawn as that screen. */
  keepFolder?: boolean;
  /** What its row's tooltip says (and its accessible description), as a screen's `hint`: the Local folder's path on disk. */
  hint?: NavHint;
  /**
   * A line of words inside it, before its contents, when it has something to say instead of (or before) them: the
   * Local folder's "the dev server isn't answering", "no project yet". On the rail, its menu's first, inactive entry.
   */
  note?: NavHint;
  /** Actions on the folder, in a ⋮ menu beside its row (the wide sidebar and the drawer; not on the rail). */
  actions?: readonly NavAction[];
};

/**
 * The folder tree, top to bottom. **A function, not a constant**, so a
 * dev-only folder can be a spread gated on `import.meta.env.DEV`, evaluated
 * when the tree is asked for.
 */
export const navFolders = (data?: NavBranchData): readonly NavFolder[] => [
  // Runtime v2, the home page: a single-entry folder, drawn as one row straight to it.
  {
    id: "runtime",
    labelKey: "nav.machinesRuntimeV2",
    icon: DeviceHubRoundedIcon,
    singleEntry: true,
  },
  // The branches: the Examples folder beside Runtime v2, its sub-folders generated from the examples.
  ...navBranches(data).map((branch) => branch.folder),
  // Settings is not here: it is the app's own chrome, an icon in the header (`Layout.tsx`).
];
