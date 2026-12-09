import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { expectNoAxeViolations } from "../../../../test/axe";
import FolderActions from "./FolderActions";

const noop = () => {};

describe("FolderActions", () => {
  it("shows the actions it is given, in the one order, each named and id'd for its folder", () => {
    render(
      <FolderActions
        folderId="clients"
        actions={{
          delete: { label: "Delete Clients", onClick: noop },
          download: { label: "Download Clients", onClick: noop, disabled: true },
          rename: { label: "Rename Clients", onClick: noop },
        }}
        testId="probe-folder"
      />,
    );
    expect(screen.getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual([
      "Download Clients",
      "Rename Clients",
      "Delete Clients",
    ]);
    expect(screen.getByTestId("probe-folder-download-clients")).toBeDisabled();
    expect(screen.queryByTestId("probe-folder-move-clients")).toBeNull();
  });

  it("runs each from the keyboard", async () => {
    const rename = vi.fn();
    const remove = vi.fn();
    const user = userEvent.setup();
    render(
      <FolderActions folderId="f1" actions={{ rename: { label: "Rename", onClick: rename }, delete: { label: "Delete", onClick: remove } }} testId="probe" />,
    );
    await user.tab();
    await user.keyboard("{Enter}");
    expect(rename).toHaveBeenCalledTimes(1);
    await user.tab();
    await user.keyboard(" ");
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it("makes an action a link where it goes somewhere", () => {
    render(
      <FolderActions folderId="work" actions={{ upload: { label: "Upload into Work", link: { href: "/upload?folder=work" } } }} testId="probe" />,
    );
    expect(screen.getByRole("link", { name: "Upload into Work" })).toHaveAttribute("href", "/upload?folder=work");
  });

  it("cannot be nameless — the types refuse an action with no label, or with nothing to do", () => {
    // @ts-expect-error — an icon-only button is named by its label.
    const nameless = <FolderActions folderId="f" actions={{ rename: { onClick: noop } }} testId="t" />;
    // @ts-expect-error — an action does something: a callback or a link.
    const idle = <FolderActions folderId="f" actions={{ rename: { label: "Rename" } }} testId="t" />;
    expect([nameless, idle]).toHaveLength(2);
  });

  it("passes axe", async () => {
    render(
      <FolderActions
        folderId="work"
        actions={{ new: { label: "New folder in Work", onClick: noop }, delete: { label: "Delete Work", onClick: noop } }}
        testId="probe"
      />,
    );
    await expectNoAxeViolations();
  });
});
