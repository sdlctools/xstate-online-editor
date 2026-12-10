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

describe("data labels, drafts and destination folders", () => {
  /* A Blog-like tree: a folder that is a page of its own, holding a sub-folder (a page too) with one article. */
  const blogFolders = [
    {
      id: "blog",
      labelKey: "nav.folders.blog",
      icon,
      to: "/blog",
      children: [{ id: "blog/guides", labelKey: "nav.folders.blog", label: { en: "Guides", he: "מדריכים" }, icon, to: "/blog/guides" }],
    },
  ];
  const blogScreens: Record<string, { to: string; labelKey: string; label?: { en: string; he?: string }; draft?: boolean; icon: typeof icon }[]> = {
    "blog/guides": [{ to: "/blog/guides/one", labelKey: "nav.blogArticle", label: { en: "One" }, draft: true, icon }],
  };
  const blogTree = () => collapseLeafCategories(foldSingleEntryFolders(buildNavTree(blogFolders, (id) => blogScreens[id] ?? [])));

  it("carries a node's data label, its draft flag and a folder's own route", () => {
    const [blog] = blogTree();
    expect(blog).toMatchObject({ kind: "folder", id: "blog", to: "/blog" });
    const [guides] = blog.children!;
    expect(guides).toMatchObject({ kind: "folder", label: { en: "Guides", he: "מדריכים" }, to: "/blog/guides" });
    expect(guides.children![0]).toMatchObject({ kind: "screen", label: { en: "One" }, draft: true });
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

  it("is Machines, Examples, the Blog, About as one row, then Development (dev-only); Settings is not in it", () => {
    const shipped = navTree();
    // Vitest runs with `import.meta.env.DEV` on, so the dev-only folder is there.
    expect(ids(shipped)).toEqual(["folder:machines", "folder:examples", "folder:blog", "screen:/about", "folder:development"]);
    expect(folderPath("/dev/design")).toEqual(["development"]);
    expect(folderPath("/dev/theme-editor")).toEqual(["development"]);
    expect(folderPath("/items/new")).toEqual(["examples"]);
  });

  it("files the Playground, its tabbed copy, Runtime v1 and v2, then a screen per machine under Machines, itself a page, each named by its title (data)", () => {
    const machines = navTree().find((node) => node.id === "machines")!;
    expect(machines).toMatchObject({ kind: "folder", to: "/machines" });
    expect(ids(machines.children)).toEqual([
      "screen:/machines/playground",
      "screen:/machines/playground-tabs",
      "screen:/machines/runtime-v1",
      "screen:/machines/runtime-v2",
      "screen:/machines/issue-layer1",
    ]);
    expect(machines.children![0]).toMatchObject({ labelKey: "nav.machinesPlayground" });
    expect(machines.children![1]).toMatchObject({ labelKey: "nav.machinesPlaygroundTabs" });
    expect(machines.children![2]).toMatchObject({ labelKey: "nav.machinesRuntimeV1" });
    expect(machines.children![3]).toMatchObject({ labelKey: "nav.machinesRuntimeV2" });
    expect(machines.children![4]).toMatchObject({ labelKey: "nav.machine", label: { en: "Issue lifecycle (layer 1: one branch's PR set)" } });
    expect(folderPath("/machines/playground")).toEqual(["machines"]);
    expect(folderPath("/machines/playground-tabs")).toEqual(["machines"]);
    expect(folderPath("/machines/runtime-v1")).toEqual(["machines"]);
    expect(folderPath("/machines/runtime-v2")).toEqual(["machines"]);
    expect(folderPath("/machines/issue-layer1")).toEqual(["machines"]);
    expect(folderPath("/machines")).toEqual(["machines"]);
  });

  it("files the Blog's articles in its folders, read off the articles: each folder a page, the draft marked", () => {
    const blog = navTree().find((node) => node.id === "blog")!;
    expect(blog.to).toBe("/blog");
    expect(ids(blog.children)).toEqual(["folder:blog/getting-started", "folder:blog/writing-an-article"]);
    const [gettingStarted, writing] = blog.children!;
    expect(gettingStarted).toMatchObject({ to: "/blog/getting-started", label: { en: "Getting started", he: "תחילת העבודה" } });
    expect(ids(gettingStarted.children)).toEqual(["screen:/blog/getting-started/first-steps"]);
    expect(ids(writing.children)).toEqual([
      "screen:/blog/writing-an-article/the-blog-and-its-tools",
      "screen:/blog/writing-an-article/guide",
      "screen:/blog/writing-an-article/a-draft",
      "screen:/blog/writing-an-article/agent-guide",
    ]);
    expect(writing.children!.filter((node) => node.draft).map((node) => node.id)).toEqual(["/blog/writing-an-article/a-draft"]);
    expect(folderPath("/blog/writing-an-article/guide")).toEqual(["blog", "blog/writing-an-article"]);
    expect(folderPath("/blog")).toEqual(["blog"]);
  });
});
