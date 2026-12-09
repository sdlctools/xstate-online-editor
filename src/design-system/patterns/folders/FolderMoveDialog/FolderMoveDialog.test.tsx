import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { expectNoAxeViolations } from "../../../../test/axe";
import { DEMO_FOLDERS } from "../../../gallery/demoFolders";
import { folderSubtree } from "../folderTree";
import FolderMoveDialog, { type FolderMoveDialogLabels } from "./FolderMoveDialog";

const LABELS: FolderMoveDialogLabels = { title: "Move folder", cancel: "Cancel", none: "Top level", untitled: "Untitled folder", picker: "Folder" };

describe("FolderMoveDialog", () => {
  it("offers every folder but the moved one's subtree, marks where it is, and moves on a pick", async () => {
    const onMove = vi.fn();
    const user = userEvent.setup();
    render(
      <FolderMoveDialog
        open
        folders={DEMO_FOLDERS}
        current="work"
        exclude={folderSubtree(DEMO_FOLDERS, "clients")}
        onMove={onMove}
        onClose={() => {}}
        labels={LABELS}
        testId="probe"
      />,
    );
    const dialog = screen.getByRole("dialog", { name: "Move folder" });
    expect(within(dialog).getAllByRole("listitem").map((row) => row.textContent)).toEqual(["Top level", "An empty folder", "Personal", "Work", "Archive"]);
    expect(within(dialog).getByRole("list", { name: "Folder" })).toBeInTheDocument();
    expect(screen.getByTestId("probe-picker-work")).toHaveAttribute("aria-current", "true");
    await user.click(screen.getByTestId("probe-move-top"));
    expect(onMove).toHaveBeenCalledWith(null);
    await expectNoAxeViolations(dialog);
  });

  it("cancels from the keyboard", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<FolderMoveDialog open folders={DEMO_FOLDERS} current={null} onMove={() => {}} onClose={onClose} labels={LABELS} testId="probe" />);
    screen.getByTestId("probe-move-cancel").focus();
    await user.keyboard("{Enter}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("cannot be nameless — the types refuse it without the picker's name", () => {
    const { picker: _picker, ...unnamed } = LABELS;
    // @ts-expect-error — the list is named by `labels.picker`.
    const dialog = <FolderMoveDialog open folders={DEMO_FOLDERS} current={null} onMove={() => {}} onClose={() => {}} labels={unnamed} testId="t" />;
    expect(dialog).toBeTruthy();
  });
});
