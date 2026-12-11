import type { SvgIconComponent } from "@mui/icons-material";
import DeviceHubRoundedIcon from "@mui/icons-material/DeviceHubRounded";

import type { LocalizedText } from "../../lib/localizedText";
import { navBranches, type NavBranchData } from "./navBranches";
import type { NavFolderId } from "./navFolders";

/**
 * A screen's **hint**: its row's tooltip, and the row's accessible description (its name stays its label). A catalog
 * key with its values, which may be data (a file's path, its machines' names): worded by the sidebar, in the reader's
 * language.
 */
export type NavHint = { key: string; values?: Readonly<Record<string, string | number>> };

export type NavItem = {
  /** Route path, matched against `useLocation().pathname` for the active state. */
  to: string;
  /** i18n key. */
  labelKey: string;
  /** A data label instead of chrome (a generated entry's title); `labelKey` still names its kind. */
  label?: LocalizedText;
  icon: SvgIconComponent;
  /** What the row's tooltip says, when it says more than its label (a project's file that defines a machine). */
  hint?: NavHint;
  /** The folder this screen hangs under in the sidebar — an id from `navFolders`. */
  folder: NavFolderId;
  /**
   * Its link carries the address's query along: the screens of one page (its examples) keep the page's own state
   * there (a tab, a view) as the reader moves between them.
   */
  keepSearch?: boolean;
};

/**
 * Every screen in the sidebar, in one place. The sidebar builds its tree from
 * this rather than repeating a list item per route, so adding a screen is one
 * entry here plus the route in `routes.tsx` and a string in both catalogs.
 * A branch's screens (`navBranches.ts`) are generated from its data and join
 * the list after the hand-written ones.
 *
 * A **function**, so a dev-only entry can be a spread gated on `import.meta.env.DEV`.
 */
export const navItems = (data?: NavBranchData): readonly NavItem[] => [
  // Runtime v2, the home page.
  { to: "/", labelKey: "nav.machinesRuntimeV2", icon: DeviceHubRoundedIcon, folder: "runtime" },
  ...navBranches(data).flatMap((branch) => branch.items),
];

/** The screens filed under one folder, in registration order. */
export const navItemsInFolder = (folder: NavFolderId, data?: NavBranchData): readonly NavItem[] =>
  navItems(data).filter((item) => item.folder === folder);
