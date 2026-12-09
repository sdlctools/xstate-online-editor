import { describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { expectNoAxeViolations } from "../../../../test/axe";
import { DEMO_BROKEN_FOLDERS, DEMO_FOLDER_COUNTS, DEMO_FOLDERS, DEMO_UNTITLED_FOLDERS } from "../../../gallery/demoFolders";
import type { TreeNode } from "../../trees";
import FolderTree, { type FolderTreeLabels, type FolderTreeProps } from "./FolderTree";
import { FOLDER_TREE_ROOT, folderTreeNodes } from "./folderTreeNodes";

const LABELS: FolderTreeLabels = {
  tree: "Folders",
  hint: "Arrow keys to move, Enter to go.",
  root: "All documents",
  toggle: (name, open) => `${open ? "Close" : "Open"} ${name}`,
  untitled: "Untitled folder",
};

const mount = (props: Partial<FolderTreeProps> = {}) => {
  const onSelect = vi.fn();
  const onToggle = vi.fn();
  render(
    <FolderTree
      folders={DEMO_FOLDERS}
      counts={DEMO_FOLDER_COUNTS}
      rootCount={47}
      selectedId={null}
      onSelect={onSelect}
      open={new Set()}
      onToggle={onToggle}
      labels={LABELS}
      testId="ft"
      {...props}
    />,
  );
  return { onSelect, onToggle };
};

const topLevel = () =>
  within(screen.getByRole("tree", { name: "Folders" }))
    .getAllByRole("treeitem")
    .filter((item) => item.getAttribute("aria-level") === "1")
    .map((item) => item.textContent);

describe("FolderTree", () => {
  it("lists the top-level row, then the top-level folders by name, each with its count", () => {
    mount();
    expect(topLevel()).toEqual(["All documents47", "An empty folder0", "Personal8", "Work3"]);
  });

  it("is described by its hint", () => {
    mount();
    expect(screen.getByRole("tree", { name: "Folders" })).toHaveAccessibleDescription("Arrow keys to move, Enter to go.");
  });

  it("opens the folders it is told are open, sub-folders by name", () => {
    mount({ open: new Set(["work", "clients"]) });
    expect(within(screen.getByTestId("ft-work-group")).getByTestId("ft-archive")).toBeInTheDocument();
    expect(
      within(screen.getByTestId("ft-clients-group"))
        .getAllByTestId(/^ft-(acme|zenith)$/)
        .map((row) => row.textContent),
    ).toEqual(["Acme20", "Zenith8"]);
  });

  it("selects a folder from its row and opens it from its chevron", async () => {
    const user = userEvent.setup();
    const { onSelect, onToggle } = mount();
    await user.click(screen.getByTestId("ft-work"));
    expect(onSelect).toHaveBeenCalledWith("work");
    const chevron = screen.getByTestId("ft-work-toggle");
    expect(chevron).toHaveAttribute("title", "Open Work");
    await user.click(chevron);
    expect(onToggle).toHaveBeenCalledWith("work");
  });

  it("is reached with Tab on the folder on screen, opened with → and chosen with Enter", async () => {
    const user = userEvent.setup();
    const { onSelect, onToggle } = mount({ selectedId: "work" });
    await user.tab();
    expect(screen.getByRole("treeitem", { name: /^Work/ })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(onToggle).toHaveBeenCalledWith("work");
    // The top-level row is the first.
    await user.keyboard("{Home}{Enter}");
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it("gives a folder without sub-folders no chevron", () => {
    mount();
    expect(screen.queryByTestId("ft-personal-toggle")).toBeNull();
  });

  it("answers null for the top-level row, and marks the selection", async () => {
    const user = userEvent.setup();
    const { onSelect } = mount({ selectedId: "personal" });
    expect(screen.getByTestId("ft-personal")).toHaveAttribute("aria-current", "page");
    await user.click(screen.getByTestId(`ft-${FOLDER_TREE_ROOT}`));
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it("marks the top-level row when the selection is null, and nothing when it is undefined", () => {
    mount();
    expect(screen.getByTestId(`ft-${FOLDER_TREE_ROOT}`)).toHaveAttribute("aria-current", "page");
    cleanup();
    mount({ selectedId: undefined });
    expect(screen.getByRole("tree").querySelector("[aria-current]")).toBeNull();
  });

  it("leaves the top-level row out without its label", () => {
    mount({ labels: { ...LABELS, root: undefined } });
    expect(screen.queryByTestId(`ft-${FOLDER_TREE_ROOT}`)).toBeNull();
  });

  it("names a folder with no name by its untitled label, and folders in the reader's own direction", () => {
    mount({ folders: DEMO_UNTITLED_FOLDERS });
    expect(within(screen.getByTestId("ft-unnamed")).getByText("Untitled folder")).toBeInTheDocument();
    expect(within(screen.getByTestId("ft-work")).getByText("Work")).toHaveAttribute("dir", "auto");
  });

  it("passes axe", async () => {
    mount({ open: new Set(["work"]), selectedId: "archive" });
    await expectNoAxeViolations();
  });

  it("cannot be unexplained — the types refuse a tree with no hint", () => {
    const { hint: _hint, ...unexplained } = LABELS;
    // @ts-expect-error — a tree's keys are not a page's: its hint is required.
    const labels: FolderTreeLabels = unexplained;
    expect(labels).toBeTruthy();
  });
});

describe("folderTreeNodes", () => {
  it("shows every folder of a half-broken list once — a missing parent at the top, a cycle cut", () => {
    const ids: string[] = [];
    const walk = (level: readonly TreeNode[]) => {
      for (const node of level) {
        ids.push(node.id);
        walk(node.children ?? []);
      }
    };
    walk(folderTreeNodes(DEMO_BROKEN_FOLDERS, { untitled: "Untitled" }));
    expect([...ids].sort()).toEqual(["loop-a", "loop-b", "orphan"]);
  });
});
