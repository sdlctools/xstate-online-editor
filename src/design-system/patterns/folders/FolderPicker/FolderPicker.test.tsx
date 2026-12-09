import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { expectNoAxeViolations } from "../../../../test/axe";
import { DEMO_CLIENTS_SUBTREE, DEMO_UNTITLED_FOLDERS } from "../../../gallery/demoFolders";
import { folderSubtree } from "../folderTree";
import FolderPicker, { type FolderPickerProps } from "./FolderPicker";

const mount = (props: Partial<FolderPickerProps> = {}) =>
  render(
    <FolderPicker
      folders={DEMO_UNTITLED_FOLDERS}
      value={null}
      onChange={() => {}}
      noneLabel="Unfiled"
      untitledLabel="Untitled"
      ariaLabel="Folder"
      testId="probe-picker"
      {...props}
    />,
  );

const rows = () => within(screen.getByRole("list", { name: "Folder" })).getAllByRole("button").map((row) => row.textContent);

describe("FolderPicker", () => {
  it("lists none, then every folder parent first, named, with the chosen one marked", () => {
    mount({ value: "clients" });
    expect(rows()).toEqual(["Unfiled", "Untitled", "An empty folder", "Personal", "Work", "Archive", "Clients", "Acme", "Zenith"]);
    expect(screen.getByTestId("probe-picker-clients")).toHaveAttribute("aria-current", "true");
    expect(screen.getByTestId("probe-picker-none")).not.toHaveAttribute("aria-current");
  });

  it("marks the none row for null, and nothing for undefined", () => {
    const { unmount } = mount();
    expect(screen.getByTestId("probe-picker-none")).toHaveAttribute("aria-current", "true");
    unmount();
    mount({ value: undefined });
    expect(screen.getByRole("list", { name: "Folder" }).querySelector("[aria-current]")).toBeNull();
  });

  it("leaves out what it is told to — an array or a folder's subtree as a set — and takes the none row's own id", () => {
    const { unmount } = mount({ exclude: DEMO_CLIENTS_SUBTREE, noneTestId: "move-top" });
    expect(screen.queryByTestId("probe-picker-clients")).toBeNull();
    expect(screen.queryByTestId("probe-picker-acme")).toBeNull();
    expect(screen.getByTestId("move-top")).toHaveTextContent("Unfiled");
    unmount();
    mount({ exclude: folderSubtree(DEMO_UNTITLED_FOLDERS, "work") });
    expect(rows()).toEqual(["Unfiled", "Untitled", "An empty folder", "Personal"]);
  });

  it("names folders in the reader's own direction", () => {
    mount();
    expect(within(screen.getByTestId("probe-picker-work")).getByText("Work")).toHaveAttribute("dir", "auto");
  });

  it("picks from the keyboard", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    mount({ onChange });
    await user.tab();
    await user.tab();
    await user.keyboard("{Enter}");
    expect(onChange).toHaveBeenCalledWith("unnamed");
  });

  it("passes axe, boxed in a frame too", async () => {
    mount({ maxHeight: 200 });
    await expectNoAxeViolations();
  });
});
