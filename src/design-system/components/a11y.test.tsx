import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Button from "@mui/material/Button";

import { BaseDialog, ConfirmDialog } from "./dialogs";
import { SelectField, SwitchField } from "./forms";
import { PanelTabs } from "./tabs";
import { IconAction } from "./toolbars";

/*
  The base tier's accessibility contract (docs/design/README.md, "The
  component rules"): what a component must be named by, how it announces,
  and that the keyboard operates it — asked by role and name, driven by the
  keyboard. Each component's own test covers the rest.
*/

describe("an accessible name is required", () => {
  it("by the types: none of these compiles without the words that name it", () => {
    const noop = () => {};
    const unnamed = [
      // @ts-expect-error — an icon-only action is named by its label.
      <IconAction key="1" onClick={noop} testId="t">x</IconAction>,
      // @ts-expect-error — a dialog is named by its title.
      <BaseDialog key="3" open onClose={noop} testId="t" />,
      // @ts-expect-error — and it cannot be switched off with `undefined`.
      <BaseDialog key="4" open onClose={noop} title={undefined} testId="t" />,
      // @ts-expect-error — a switch by its label.
      <SwitchField key="5" checked onChange={noop} testId="t" />,
      // @ts-expect-error — a select by its label.
      <SelectField key="8" value="" onChange={noop} options={[]} testId="t" />,
    ];
    expect(unnamed).toHaveLength(5);
  });

  it("and each is found by its role and that name", () => {
    render(
      <>
        <IconAction label="Flip the view" onClick={vi.fn()} testId="flip">
          ↻
        </IconAction>
        <SwitchField label="Sync" checked onChange={vi.fn()} testId="sync" />
        <SelectField label="Project" value="" onChange={vi.fn()} options={[{ value: "b20", label: "Website" }]} emptyOption="Any" testId="opening" />
      </>,
    );
    expect(screen.getByRole("button", { name: "Flip the view" })).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Sync" })).toBeChecked();
    expect(screen.getByRole("combobox", { name: "Project" })).toBeInTheDocument();
  });
});

describe("a busy action", () => {
  it("mark a busy confirm button, its spinner hidden from the name", () => {
    render(
      <ConfirmDialog open onClose={vi.fn()} onConfirm={vi.fn()} title="Delete?" confirmLabel="Delete" cancelLabel="Cancel" busy testId="c" />,
    );
    const confirm = screen.getByRole("button", { name: "Delete" });
    expect(confirm).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByRole("progressbar")).toBeNull();
  });
});

describe("the keyboard", () => {
  it("presses an icon action with Enter and Space", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <IconAction label="Flip the view" onClick={onClick} testId="flip">
        ↻
      </IconAction>,
    );
    await user.tab();
    expect(screen.getByRole("button", { name: "Flip the view" })).toHaveFocus();
    await user.keyboard("{Enter}");
    await user.keyboard(" ");
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("flips a switch with Space", async () => {
    const user = userEvent.setup();
    const onSync = vi.fn();
    render(<SwitchField label="Sync" checked={false} onChange={onSync} testId="sync" />);
    await user.tab();
    await user.keyboard(" ");
    expect(onSync).toHaveBeenCalledWith(true);
  });

  it("chooses from a select without a pointer", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SelectField
        label="Project"
        value=""
        onChange={onChange}
        options={[
          { value: "b20", label: "Website" },
          { value: "c00", label: "French" },
        ]}
        emptyOption="Any"
        testId="opening"
      />,
    );
    await user.tab();
    await user.keyboard("{ArrowDown}");
    const french = await screen.findByRole("option", { name: "French" });
    french.focus();
    await user.keyboard("{Enter}");
    expect(onChange).toHaveBeenCalledWith("c00");
  });

  it("moves between tabs with the arrow keys", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <PanelTabs
        tabs={[
          { id: "moves", label: "Moves" },
          { id: "sync", label: "Sync" },
        ]}
        value="moves"
        onChange={onChange}
        ariaLabel="Panel"
        testId="tabs"
      />,
    );
    await user.tab();
    expect(screen.getByRole("tab", { name: "Moves" })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Sync" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(onChange).toHaveBeenCalledWith("sync");
  });
});

/** A button that opens a dialog, as a screen's would. */
function Opener() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Rename</Button>
      <BaseDialog open={open} onClose={() => setOpen(false)} title="Rename the folder" testId="d" actions={<Button onClick={() => setOpen(false)}>Done</Button>}>
        <input aria-label="Name" />
      </BaseDialog>
    </>
  );
}

describe("a dialog", () => {
  it("is named by its title, keeps the focus inside while open, and gives it back to what opened it", async () => {
    const user = userEvent.setup();
    render(<Opener />);
    const opener = screen.getByRole("button", { name: "Rename" });
    await user.tab();
    await user.keyboard("{Enter}");
    const dialog = await screen.findByRole("dialog", { name: "Rename the folder" });
    await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement));
    // No way out by Tab alone: the focus cycles inside.
    for (let step = 0; step < 4; step += 1) {
      await user.tab();
      expect(dialog).toContainElement(document.activeElement as HTMLElement);
    }
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(opener).toHaveFocus();
  });
});
