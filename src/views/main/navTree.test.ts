import { describe, expect, it } from "vitest";
import FolderRoundedIcon from "@mui/icons-material/FolderRounded";

import { navItems } from "./navItems";
import { navFolders } from "./navFolders";
import {
  allFolderIds,
  buildNavTree,
  collapseLeafCategories,
  folderChain,
  folderContents,
  folderPath,
  foldSingleEntryFolders,
  linkTo,
  navLabelOf,
  navTree,
  type NavTreeNode,
} from "./navTree";

const icon = FolderRoundedIcon;

/** A fixture three levels deep: a top folder with a sub-folder (two screens) and a leaf sub-folder (one screen). */
const folders = [
  {
    id: "top",
    labelKey: "top",
    icon,
    children: [
      { id: "group", labelKey: "group", icon },
      { id: "leaf", labelKey: "leaf", icon },
      { id: "kept", labelKey: "kept", icon, keepFolder: true },
    ],
  },
  { id: "single", labelKey: "single", icon, singleEntry: true },
  { id: "pinned", labelKey: "pinned", icon, pinToBottom: true },
];
const screens: Record<string, { to: string; labelKey: string; icon: typeof icon }[]> = {
  top: [{ to: "/top", labelKey: "s.top", icon }],
  group: [
    { to: "/group/a", labelKey: "s.a", icon },
    { to: "/group/b", labelKey: "s.b", icon },
  ],
  leaf: [{ to: "/leaf", labelKey: "s.leaf", icon }],
  kept: [{ to: "/kept", labelKey: "s.kept", icon }],
  single: [{ to: "/single", labelKey: "s.single", icon }],
  pinned: [{ to: "/pinned", labelKey: "s.pinned", icon }],
};
const built = () => buildNavTree(folders, (id) => screens[id] ?? []);
const tree = () => collapseLeafCategories(foldSingleEntryFolders(built()));

const ids = (nodes: readonly NavTreeNode[] = []) => nodes.map((node) => `${node.kind}:${node.id}`);

describe("buildNavTree", () => {
  it("orders a folder's sub-folders before its own screens", () => {
    const [top] = built();
    expect(ids(top.children)).toEqual(["folder:group", "folder:leaf", "folder:kept", "screen:/top"]);
  });

  it("carries the folder flags", () => {
    const [, single, pinned] = built();
    expect(single.singleEntry).toBe(true);
    expect(pinned.pinToBottom).toBe(true);
  });
});

describe("the folds", () => {
  it("draws a single-entry top-level folder as its screen, under the folder's name", () => {
    const single = tree()[1];
    expect(single).toMatchObject({ kind: "screen", id: "/single", to: "/single", labelKey: "single" });
  });

  it("draws a sub-folder holding one screen as that screen, unless it is kept", () => {
    const [top] = tree();
    expect(ids(top.children)).toEqual(["folder:group", "screen:/leaf", "folder:kept", "screen:/top"]);
  });

  it("leaves a top-level folder with one screen a folder unless it is single-entry", () => {
    const pinned = tree()[2];
    expect(pinned.kind).toBe("folder");
  });
});

describe("folderPath and folderChain", () => {
  it("lists the folders above a screen, top down", () => {
    expect(folderPath("/group/b", tree())).toEqual(["top", "group"]);
    expect(folderPath("/leaf", tree())).toEqual(["top"]);
  });

  it("is empty for a path that is no screen, and for a folded top-level screen", () => {
    expect(folderPath("/nowhere", tree())).toEqual([]);
    expect(folderPath("/single", tree())).toEqual([]);
  });

  it("lists a folder's chain including itself", () => {
    expect(folderChain("group", tree())).toEqual(["top", "group"]);
    expect(folderChain("top", tree())).toEqual(["top"]);
    expect(folderChain("nope", tree())).toEqual([]);
  });
});

describe("folderContents and allFolderIds", () => {
  it("is a folder's sub-folders and screens without the folder itself, and every folder id under them", () => {
    const contents = folderContents("top", tree());
    expect(contents.some((node) => node.id === "top")).toBe(false);
    expect(contents.filter((node) => node.kind === "folder").map((node) => node.id)).toEqual(["group", "kept"]);
    expect(contents.some((node) => node.kind === "screen" && node.to === "/top")).toBe(true);
    expect(allFolderIds(contents)).toEqual(["group", "kept"]);
    expect(folderContents("nope")).toEqual([]);
  });
});

describe("data labels and destination folders", () => {
  /* A Blog-like tree: a folder that is a page of its own, holding a sub-folder (a page too) with one article. */
  const blogFolders = [
    {
      id: "blog",
      labelKey: "docs",
      icon,
      to: "/blog",
      children: [{ id: "blog/guides", labelKey: "docs", label: { en: "Guides", he: "מדריכים" }, icon, to: "/blog/guides" }],
    },
  ];
  const blogScreens: Record<string, { to: string; labelKey: string; label?: { en: string; he?: string }; icon: typeof icon }[]> = {
    "blog/guides": [{ to: "/blog/guides/one", labelKey: "article", label: { en: "One" }, icon }],
  };
  const blogTree = () => collapseLeafCategories(foldSingleEntryFolders(buildNavTree(blogFolders, (id) => blogScreens[id] ?? [])));

  it("carries a node's data label and a folder's own route", () => {
    const [blog] = blogTree();
    expect(blog).toMatchObject({ kind: "folder", id: "blog", to: "/blog" });
    const [guides] = blog.children!;
    expect(guides).toMatchObject({ kind: "folder", label: { en: "Guides", he: "מדריכים" }, to: "/blog/guides" });
    expect(guides.children![0]).toMatchObject({ kind: "screen", label: { en: "One" } });
  });

  it("never folds a destination folder into its one screen", () => {
    expect(blogTree()[0].children!.map((node) => `${node.kind}:${node.id}`)).toEqual(["folder:blog/guides"]);
  });

  it("opens a destination folder's chain on its own page, the folder included", () => {
    expect(folderPath("/blog", blogTree())).toEqual(["blog"]);
    expect(folderPath("/blog/guides", blogTree())).toEqual(["blog", "blog/guides"]);
    expect(folderPath("/blog/guides/one", blogTree())).toEqual(["blog", "blog/guides"]);
  });

  it("names a node by its data label in the reader's language, else English, else by its catalog key", () => {
    const t = (key: string) => `t(${key})`;
    expect(navLabelOf({ labelKey: "x", label: { en: "Guides", he: "מדריכים" } }, t, "he")).toEqual({ text: "מדריכים", language: "he" });
    expect(navLabelOf({ labelKey: "x", label: { en: "One" } }, t, "he")).toEqual({ text: "One", language: "en" });
    expect(navLabelOf({ labelKey: "nav.about" }, t, "he")).toEqual({ text: "t(nav.about)", language: "he" });
  });
});

describe("the shipped tree", () => {
  it("files every screen under a folder that exists", () => {
    const folderIds = new Set<string>();
    const walk = (list: ReturnType<typeof navFolders>) =>
      list.forEach((folder) => {
        folderIds.add(folder.id);
        walk(folder.children ?? []);
      });
    walk(navFolders());
    for (const item of navItems()) expect(folderIds, item.to).toContain(item.folder);
  });

  it("lists every screen once", () => {
    const routes = navItems().map((item) => item.to);
    expect(new Set(routes).size).toBe(routes.length);
  });

  it("is Runtime v2, the home page, as one row, then the Examples folder and My projects; Settings is not in it", () => {
    const shipped = navTree();
    // The places' contents are generated from their trees (`machines/projects/projectNav.test.ts`).
    expect(ids(shipped)).toEqual(["screen:/", "folder:examples", "folder:projects"]);
    expect(shipped[0]).toMatchObject({ labelKey: "nav.machinesRuntimeV2", to: "/" });
    expect(shipped[1]).toMatchObject({ labelKey: "nav.folders.examples" });
    expect(shipped[2]).toMatchObject({ labelKey: "nav.folders.myProjects" });
    expect(folderPath("/")).toEqual([]);
  });

  it("carries a screen's keepSearch into its node, and its link takes the query along only then", () => {
    const [folder] = buildNavTree([{ id: "f", labelKey: "f", icon }], () => [
      { to: "/kept", labelKey: "kept", icon, keepSearch: true },
      { to: "/plain", labelKey: "plain", icon },
    ]);
    const [kept, plain] = folder.children!;
    expect(kept.keepSearch).toBe(true);
    expect(linkTo(kept, "?tab=graph")).toBe("/kept?tab=graph");
    expect(linkTo(plain, "?tab=graph")).toBe("/plain");
  });
});
