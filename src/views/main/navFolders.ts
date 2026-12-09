import type { SvgIconComponent } from "@mui/icons-material";
import AccountTreeRoundedIcon from "@mui/icons-material/AccountTreeRounded";
import ConstructionRoundedIcon from "@mui/icons-material/ConstructionRounded";
import InfoRoundedIcon from "@mui/icons-material/InfoRounded";
import MenuBookRoundedIcon from "@mui/icons-material/MenuBookRounded";
import WidgetsRoundedIcon from "@mui/icons-material/WidgetsRounded";

import type { LocalizedText } from "../../lib/localizedText";
import { BLOG_FOLDERS, blogNavFolderId, blogParentOf } from "../blog/articles";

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
 * screens that join it.
 */
export type NavFolderId = string;

export type NavFolder = {
  id: NavFolderId;
  /** i18n key. */
  labelKey: string;
  /** A data label (a Blog folder's name) instead of chrome; `labelKey` still names its kind. */
  label?: LocalizedText;
  icon: SvgIconComponent;
  /**
   * The folder is a page of its own as well as a grouping (the Blog's
   * folders, each its index page): its row links there and a chevron beside
   * it opens and closes it. Being on that page opens the folder.
   */
  to?: string;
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
};

/** The Blog's folders under `parent` (`""` its root), as sidebar folders, nested — each a destination: its index page. */
const blogNavFolders = (parent: string): NavFolder[] =>
  BLOG_FOLDERS.filter((folder) => blogParentOf(folder.path) === parent).map((folder) => ({
    id: blogNavFolderId(folder.path),
    labelKey: "nav.folders.blog",
    label: folder.title,
    icon: MenuBookRoundedIcon,
    keepFolder: true,
    to: `/blog/${folder.path}`,
    children: blogNavFolders(folder.path),
  }));

/**
 * The folder tree, top to bottom. **A function, not a constant**, so a
 * dev-only folder can be a spread gated on `import.meta.env.DEV`, evaluated
 * when the tree is asked for.
 */
export const navFolders = (): readonly NavFolder[] => [
  // Settle's machines (`views/machines/`): a destination of its own (`/machines`, the Machines page), a screen per
  // machine under it (`navItems`), read off the generated index (`scripts/build-machines.mjs`).
  {
    id: "machines",
    labelKey: "nav.folders.machines",
    icon: AccountTreeRoundedIcon,
    keepFolder: true,
    to: "/machines",
  },
  // The example screens (`views/items/`): a folder of two screens.
  {
    id: "examples",
    labelKey: "nav.folders.examples",
    icon: WidgetsRoundedIcon,
  },
  // The Blog (`views/blog/`): a destination of its own (`/blog`), its sub-folders the articles' folders and its
  // screens the articles (`navItems`), all read off the articles' frontmatter.
  {
    id: "blog",
    labelKey: "nav.folders.blog",
    icon: MenuBookRoundedIcon,
    keepFolder: true,
    to: "/blog",
    children: blogNavFolders(""),
  },
  // A single-entry folder: drawn as one row, straight to its one screen.
  {
    id: "about",
    labelKey: "nav.folders.about",
    icon: InfoRoundedIcon,
    singleEntry: true,
  },
  // The Development section — dev-only: the design gallery and the theme editor (`routes.tsx`'s `devRoutes`).
  ...(import.meta.env.DEV
    ? [{ id: "development", labelKey: "nav.folders.development", icon: ConstructionRoundedIcon }]
    : []),
  // Settings is not here: it is the app's own chrome, an icon in the header (`Layout.tsx`).
];
