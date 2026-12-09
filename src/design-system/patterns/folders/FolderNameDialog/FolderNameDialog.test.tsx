import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { expectNoAxeViolations } from "../../../../test/axe";
import { DEMO_FOLDERS } from "../../../gallery/demoFolders";
import FolderNameDialog, { type FolderNameDialogLabels, type FolderNameDialogParents } from "./FolderNameDialog";

const LABELS: FolderNameDialogLabels = { name: "Folder name", cancel: "Cancel", save: "Save" };
/** Work (with Archive and Clients, and Clients' own two), Personal and an empty folder. */
const PARENTS: FolderNameDialogParents = { folders: DEMO_FOLDERS, labels: { picker: "Make it in", none: "Top level", untitled: "Untitled folder" } };

const mount = (initial = "", parents?: FolderNameDialogParents) => {
  const onSave = vi.fn();
  const onClose = vi.fn();
  const view = render(
    <FolderNameDialog open title="New folder" initial={initial} onSave={onSave} onClose={onClose} labels={LABELS} parents={parents} testId="probe" />,
  );
  return { onSave, onClose, ...view };
};

describe("FolderNameDialog", () => {
  it("is a dialog named by its title, its field focused and named, Save off while it is blank", async () => {
    mount();
    expect(screen.getByRole("dialog", { name: "New folder" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Folder name" })).toHaveFocus();
    expect(screen.getByTestId("probe-name-save")).toBeDisabled();
    expect(screen.getByTestId("probe-name-input")).toHaveAttribute("dir", "auto");
    await expectNoAxeViolations(screen.getByRole("dialog"));
  });

  it("saves a typed name, trimmed, on Enter and closes", async () => {
    const user = userEvent.setup();
    const { onSave, onClose } = mount();
    await user.keyboard("  Invoices {Enter}");
    expect(onSave).toHaveBeenCalledWith("Invoices", null);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("will not save a blank name, starts from the folder's own when renaming, and cancels", async () => {
    const user = userEvent.setup();
    const { onSave, onClose } = mount("Clients");
    expect(screen.getByTestId("probe-name-input")).toHaveValue("Clients");
    await user.clear(screen.getByTestId("probe-name-input"));
    await user.keyboard("   {Enter}");
    expect(onSave).not.toHaveBeenCalled();
    await user.click(screen.getByTestId("probe-name-cancel"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("is re-seeded every time it opens", () => {
    const { rerender } = mount("A");
    const props = { title: "Rename", onSave: () => {}, onClose: () => {}, labels: LABELS, testId: "probe" };
    rerender(<FolderNameDialog open={false} initial="B" {...props} />);
    rerender(<FolderNameDialog open initial="B" {...props} />);
    expect(screen.getByTestId("probe-name-input")).toHaveValue("B");
  });

  it("offers no parent without `parents`", () => {
    mount();
    expect(screen.queryByRole("list", { name: "Make it in" })).toBeNull();
  });

  it("picks a new folder's parent — the top level by default", async () => {
    const user = userEvent.setup();
    const { onSave } = mount("", PARENTS);
    const dialog = screen.getByRole("dialog", { name: "New folder" });
    const picker = within(dialog).getByRole("list", { name: "Make it in" });
    expect(within(picker).getAllByRole("listitem").map((row) => row.textContent)).toEqual([
      "Top level",
      "An empty folder",
      "Personal",
      "Work",
      "Archive",
      "Clients",
      "Acme",
      "Zenith",
    ]);
    expect(screen.getByTestId("probe-name-parent-top")).toHaveAttribute("aria-current", "true");
    await expectNoAxeViolations(dialog);

    await user.keyboard("Invoices");
    await user.click(screen.getByTestId("probe-name-parent-clients"));
    expect(screen.getByTestId("probe-name-parent-clients")).toHaveAttribute("aria-current", "true");
    await user.click(screen.getByTestId("probe-name-save"));
    expect(onSave).toHaveBeenCalledWith("Invoices", "clients");
  });

  it("opens on the parent it is given", () => {
    mount("", { ...PARENTS, initial: "personal" });
    expect(screen.getByTestId("probe-name-parent-personal")).toHaveAttribute("aria-current", "true");
  });

  it("cannot be nameless — the types refuse it without its field's label", () => {
    // @ts-expect-error — the field is named by `labels.name`.
    const nameless = <FolderNameDialog open title="New" initial="" onSave={() => {}} onClose={() => {}} labels={{ cancel: "Cancel", save: "Save" }} testId="t" />;
    expect(nameless).toBeTruthy();
  });
});
