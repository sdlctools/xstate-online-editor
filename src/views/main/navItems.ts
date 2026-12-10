import type { SvgIconComponent } from "@mui/icons-material";
import DeviceHubRoundedIcon from "@mui/icons-material/DeviceHubRounded";

import type { NavFolderId } from "./navFolders";

export type NavItem = {
  /** Route path, matched against `useLocation().pathname` for the active state. */
  to: string;
  /** i18n key. */
  labelKey: string;
  icon: SvgIconComponent;
  /** The folder this screen hangs under in the sidebar — an id from `navFolders`. */
  folder: NavFolderId;
};

/**
 * Every screen in the sidebar, in one place. The sidebar builds its tree from
 * this rather than repeating a list item per route, so adding a screen is one
 * entry here plus the route in `routes.tsx` and a string in both catalogs.
 *
 * A **function**, so a dev-only entry can be a spread gated on `import.meta.env.DEV`.
 */
export const navItems = (): readonly NavItem[] => [
  // Runtime v2, the home page: the one entry.
  { to: "/", labelKey: "nav.machinesRuntimeV2", icon: DeviceHubRoundedIcon, folder: "runtime" },
];

/** The screens filed under one folder, in registration order. */
export const navItemsInFolder = (folder: NavFolderId): readonly NavItem[] =>
  navItems().filter((item) => item.folder === folder);
