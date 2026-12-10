import type { SvgIconComponent } from "@mui/icons-material";
import AddCircleOutlineRoundedIcon from "@mui/icons-material/AddCircleOutlineRounded";
import DashboardCustomizeRoundedIcon from "@mui/icons-material/DashboardCustomizeRounded";
import EditNoteRoundedIcon from "@mui/icons-material/EditNoteRounded";
import DeviceHubRoundedIcon from "@mui/icons-material/DeviceHubRounded";
import HubRoundedIcon from "@mui/icons-material/HubRounded";
import InfoRoundedIcon from "@mui/icons-material/InfoRounded";
import PaletteRoundedIcon from "@mui/icons-material/PaletteRounded";
import SchemaRoundedIcon from "@mui/icons-material/SchemaRounded";
import ScienceRoundedIcon from "@mui/icons-material/ScienceRounded";
import TabRoundedIcon from "@mui/icons-material/TabRounded";
import ViewListRoundedIcon from "@mui/icons-material/ViewListRounded";

import ArticleRoundedIcon from "@mui/icons-material/ArticleRounded";
import SourceRoundedIcon from "@mui/icons-material/SourceRounded";

import type { LocalizedText } from "../../lib/localizedText";
import { MDX_EDITOR_ENABLED } from "../../mdxEditor/enabled";
import { MACHINES } from "../machines/machineData";
import { blogArticlesInTreeOrder, blogNavFolderId, blogParentOf } from "../blog/articles";
import type { NavFolderId } from "./navFolders";

export type NavItem = {
  /** Route path, matched against `useLocation().pathname` for the active state. */
  to: string;
  /** i18n key. */
  labelKey: string;
  /** A data label (a Blog article's title) instead of chrome; `labelKey` still names its kind. */
  label?: LocalizedText;
  /** A draft Blog article, listed only in dev — marked. */
  draft?: boolean;
  icon: SvgIconComponent;
  /** The folder this screen hangs under in the sidebar — an id from `navFolders`. */
  folder: NavFolderId;
};

/**
 * Every screen in the sidebar, in one place. The sidebar builds its tree from
 * this rather than repeating a list item per route, so adding a screen is one
 * entry here plus the route in `routes.tsx` and a string in both catalogs.
 * A record's own page (`/items/:itemId`) is a route only, reached from its
 * list.
 *
 * A **function**, for the reason `navFolders` is one: a dev-only entry is a
 * spread gated on `import.meta.env.DEV`.
 */
export const navItems = (): readonly NavItem[] => [
  // Settle's machines: the Playground first (any XState machine, written and run), then one simulator per machine,
  // each named by its title (data). No "/machines" screen: the Machines folder itself is that destination
  // (`navFolders.ts`).
  { to: "/machines/playground", labelKey: "nav.machinesPlayground", icon: ScienceRoundedIcon, folder: "machines" },
  { to: "/machines/playground-tabs", labelKey: "nav.machinesPlaygroundTabs", icon: TabRoundedIcon, folder: "machines" },
  { to: "/machines/runtime-v1", labelKey: "nav.machinesRuntimeV1", icon: HubRoundedIcon, folder: "machines" },
  { to: "/machines/runtime-v2", labelKey: "nav.machinesRuntimeV2", icon: DeviceHubRoundedIcon, folder: "machines" },
  ...MACHINES.map(
    (machine): NavItem => ({
      to: `/machines/${machine.id}`,
      labelKey: "nav.machine",
      label: { en: machine.title },
      icon: SchemaRoundedIcon,
      folder: "machines",
    }),
  ),
  { to: "/items", labelKey: "nav.items", icon: ViewListRoundedIcon, folder: "examples" },
  { to: "/items/new", labelKey: "nav.newItem", icon: AddCircleOutlineRoundedIcon, folder: "examples" },
  // The Blog: every article in its folder, read off `views/blog/articles.ts`; a draft is marked. No "/blog"
  // screen: the Blog folder itself is that destination (`navFolders.ts`).
  ...blogArticlesInTreeOrder().map(
    (article): NavItem => ({
      to: `/blog/${article.path}`,
      labelKey: "nav.blogArticle",
      label: article.title,
      icon: ArticleRoundedIcon,
      folder: blogNavFolderId(blogParentOf(article.path)),
      ...(article.draft ? { draft: true } : {}),
    }),
  ),
  { to: "/about", labelKey: "nav.about", icon: InfoRoundedIcon, folder: "about" },
  // Dev-only: the design gallery and the theme editor.
  ...(import.meta.env.DEV
    ? [
        { to: "/dev/design", labelKey: "nav.designSystem", icon: DashboardCustomizeRoundedIcon, folder: "development" },
        { to: "/dev/theme-editor", labelKey: "nav.themeEditor", icon: PaletteRoundedIcon, folder: "development" },
        // The MDX editor — only under `yarn mdx-editor` (`src/mdxEditor/enabled.ts`).
        ...(MDX_EDITOR_ENABLED
          ? [
              { to: "/dev/mdx-editor", labelKey: "nav.mdxArticles", icon: SourceRoundedIcon, folder: "development" },
              { to: "/dev/mdx-editor/edit", labelKey: "nav.mdxEditor", icon: EditNoteRoundedIcon, folder: "development" },
            ]
          : []),
      ]
    : []),
];

/** The screens filed under one folder, in registration order. */
export const navItemsInFolder = (folder: NavFolderId): readonly NavItem[] =>
  navItems().filter((item) => item.folder === folder);
