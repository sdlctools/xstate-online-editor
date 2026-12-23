import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { expectNoAxeViolations } from "../../../../test/axe";
import SelectField from "./SelectField";

const OPTIONS = [
  { value: "a", label: "Alpha" },
  { value: "b", label: "Beta" },
];

describe("SelectField", () => {
  it("offers its choices after the “any” one, and reports the pick", () => {
    const onChange = vi.fn();
    render(<SelectField label="Project" value="" onChange={onChange} options={OPTIONS} emptyOption="All" testId="probe" />);
    fireEvent.mouseDown(screen.getByRole("combobox"));
    const options = within(screen.getByRole("listbox")).getAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual(["All", "Alpha", "Beta"]);
    fireEvent.click(options[2]);
    expect(onChange).toHaveBeenCalledWith("b");
  });

  it("shows the “any” choice's words while nothing is chosen", () => {
    render(<SelectField label="Project" value="" onChange={() => {}} options={OPTIONS} emptyOption="All projects" testId="probe" />);
    expect(screen.getByRole("combobox")).toHaveTextContent("All projects");
    expect(screen.getByTestId("probe").tagName).toBe("INPUT");
  });

  it("still shows a chosen value its options no longer hold", () => {
    render(<SelectField label="Project" value="gone" onChange={() => {}} options={OPTIONS} testId="probe" />);
    expect(screen.getByRole("combobox")).toHaveTextContent("gone");
  });

  it("is marked invalid with `error`, its helper saying why", () => {
    const { rerender } = render(<SelectField label="Project" value="" onChange={() => {}} options={OPTIONS} helperText="Pick one" testId="probe" />);
    expect(screen.getByRole("combobox")).not.toBeInvalid();
    rerender(<SelectField label="Project" value="" onChange={() => {}} options={OPTIONS} helperText="Pick one" error testId="probe" />);
    expect(screen.getByRole("combobox")).toBeInvalid();
    expect(screen.getByRole("combobox")).toHaveAccessibleDescription("Pick one");
  });

  it("is at least 160 px wide, or as wide as a container that is narrower", () => {
    render(<SelectField label="Project" value="a" onChange={() => {}} options={OPTIONS} testId="probe" />);
    // jsdom lays nothing out, so the floor is read off the rule emotion wrote.
    const css = [...document.querySelectorAll("style")].map((style) => style.textContent).join("");
    expect(css).toMatch(/min-width:\s*min\(160px,\s*100%\)/);
  });

  it("keeps its label as the name, undrawn, where `labelHidden` — a filter under its column's header", () => {
    render(<SelectField label="Status" labelHidden value="" onChange={() => {}} options={OPTIONS} emptyOption="Any status" testId="probe" />);
    expect(screen.getByRole("combobox", { name: "Status" })).toHaveTextContent("Any status");
    // The label is there for the name, hidden from sight.
    expect(screen.getByText("Status", { selector: ".MuiInputLabel-root" })).toBeInTheDocument();
    // Nor has the outline a gap for it, though the empty choice's words are shown.
    expect(document.querySelector("legend")).not.toHaveTextContent("Status");
  });

  it("can put its test id on the visible select instead", async () => {
    render(<SelectField label="Square" value="" onChange={() => {}} options={[{ value: "e6", label: "e6" }]} testIdOn="display" testId="probe" />);
    expect(screen.getByTestId("probe")).toHaveAttribute("role", "combobox");
  });

  it("lists grouped choices under their headings, which can't be picked", () => {
    const onChange = vi.fn();
    render(
      <SelectField
        label="Shape"
        value="r"
        onChange={onChange}
        testId="probe"
        options={[
          { value: "r", label: "Rectangle", group: "Basic shapes" },
          { value: "c", label: "Circle", group: "Basic shapes" },
          { value: "p", label: "Path", group: "Advanced shapes" },
          { value: "n", label: "None" },
        ]}
      />,
    );
    fireEvent.mouseDown(screen.getByRole("combobox"));
    const list = screen.getByRole("listbox");
    expect(within(list).getAllByTestId("probe-group").map((group) => group.textContent)).toEqual(["Basic shapes", "Advanced shapes"]);
    expect(within(list).getAllByTestId("probe-option").map((option) => option.textContent)).toEqual(["Rectangle", "Circle", "Path", "None"]);
    fireEvent.click(within(list).getByText("Advanced shapes"));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(within(list).getByText("Path"));
    expect(onChange).toHaveBeenCalledWith("p");
  });

  it("heads each run of a group's options, a name that recurs included, without a duplicate key", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <SelectField
        label="Shape"
        value="r"
        onChange={() => {}}
        testId="probe"
        options={[
          { value: "r", label: "Rectangle", group: "Basic" },
          { value: "p", label: "Path", group: "Advanced" },
          { value: "c", label: "Circle", group: "Basic" },
        ]}
      />,
    );
    fireEvent.mouseDown(screen.getByRole("combobox"));
    expect(within(screen.getByRole("listbox")).getAllByTestId("probe-group").map((group) => group.textContent)).toEqual(["Basic", "Advanced", "Basic"]);
    expect(error.mock.calls.flat().join(" ")).not.toMatch(/same key/);
  });

  it("gives an option an icon, a line under it and a group heading", async () => {
    const onChange = vi.fn();
    render(
      <SelectField
        label="Folder"
        value="shared"
        onChange={onChange}
        options={[
          { value: "drafts", label: "Drafts", secondary: "private · 29/04/2026", icon: <span>▣</span>, group: "My folders" },
          { value: "shared", label: "Shared", secondary: "public · 21/05/2026", icon: <span>▣</span>, group: "My folders" },
        ]}
        testId="probe"
      />,
    );
    await userEvent.click(screen.getByRole("combobox", { name: "Folder" }));
    const listbox = screen.getByRole("listbox");
    expect(within(listbox).getByText("My folders")).toBeInTheDocument();
    expect(within(listbox).getByRole("option", { name: /Drafts/ })).toHaveTextContent("private · 29/04/2026");
    await userEvent.click(within(listbox).getByRole("option", { name: /Drafts/ }));
    expect(onChange).toHaveBeenCalledWith("drafts");
  });

  it("ends the list with actions that run rather than being picked", async () => {
    const onChange = vi.fn();
    const onAdd = vi.fn();
    const onManage = vi.fn();
    render(
      <SelectField
        label="Folder"
        value="shared"
        onChange={onChange}
        options={[
          { value: "drafts", label: "Drafts", group: "My folders" },
          { value: "shared", label: "Shared", group: "My folders" },
        ]}
        actions={[
          { id: "add", label: "Add a folder", secondary: "Opens a form", icon: <span>+</span>, onSelect: onAdd },
          { id: "manage", label: "Manage folders", secondary: "Opens the settings", onSelect: onManage, disabled: true },
        ]}
        testId="probe"
      />,
    );
    await userEvent.click(screen.getByRole("combobox", { name: "Folder" }));
    const listbox = screen.getByRole("listbox");
    // Each action under a divider drawn as its border, not a <Divider> the Select would make an empty option.
    expect(listbox.querySelector("hr")).toBeNull();
    expect(within(listbox).getByRole("option", { name: /Add a folder/ })).toBe(screen.getByTestId("probe-action-add"));
    expect(screen.getByTestId("probe-action-add")).toHaveTextContent("Opens a form");
    expect(screen.getByTestId("probe-action-manage")).toHaveAttribute("aria-disabled", "true");
    await expectNoAxeViolations();
    await userEvent.click(screen.getByTestId("probe-action-add"));
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("combobox", { name: "Folder" })).toHaveTextContent("Shared");
    expect(screen.getByTestId("probe")).toHaveValue("shared");
  });

  it("runs an action in a multiple select without changing the picks", async () => {
    const onChange = vi.fn();
    const onManage = vi.fn();
    render(
      <SelectField
        label="Translations"
        multiple
        value={["en"]}
        onChange={onChange}
        options={[
          { value: "en", label: "English" },
          { value: "he", label: "Hebrew" },
        ]}
        actions={[{ id: "manage", label: "Manage languages", onSelect: onManage }]}
        testId="probe"
      />,
    );
    await userEvent.click(screen.getByRole("combobox", { name: "Translations" }));
    await userEvent.click(screen.getByTestId("probe-action-manage"));
    expect(onManage).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("indents an option by its depth in a tree, with something at its end — a parent category", async () => {
    render(
      <SelectField
        label="Parent category"
        value=""
        onChange={() => {}}
        options={[
          { value: "tools", label: "Tools", end: <span>1</span> },
          { value: "saws", label: "Hand saws", level: 1, end: <span>0</span> },
        ]}
        testId="probe"
      />,
    );
    await userEvent.click(screen.getByRole("combobox", { name: "Parent category" }));
    const indent = (name: RegExp) => parseFloat(getComputedStyle(screen.getByRole("option", { name })).paddingInlineStart);
    expect(indent(/Hand saws/)).toBeGreaterThan(indent(/^Tools/));
    expect(screen.getByRole("option", { name: /Hand saws/ })).toHaveTextContent("0");
  });

  it("picks several with `multiple`, shown by their short words, a locked one kept and off", async () => {
    const onChange = vi.fn();
    render(
      <SelectField
        label="Translations"
        multiple
        value={["he", "en"]}
        locked={["he"]}
        onChange={onChange}
        options={[
          { value: "en", label: "[EN] English", short: "en" },
          { value: "he", label: "[HE] עברית", short: "he" },
          { value: "ja", label: "[JA] 日本語", short: "ja" },
        ]}
        testId="probe"
      />,
    );
    const select = screen.getByRole("combobox", { name: "Translations" });
    expect(select).toHaveTextContent("he, en");
    await userEvent.click(select);
    const listbox = screen.getByRole("listbox");
    expect(within(listbox).getByRole("option", { name: "[HE] עברית" })).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(within(listbox).getByRole("option", { name: "[JA] 日本語" }));
    expect(onChange).toHaveBeenLastCalledWith(["he", "en", "ja"]);
    await userEvent.click(within(listbox).getByRole("option", { name: "[EN] English" }));
    expect(onChange).toHaveBeenLastCalledWith(["he"]);
  });

  it("shows the “any” choice's words while nothing is chosen, though its options have short words", () => {
    const { rerender } = render(
      <SelectField
        label="Language"
        value=""
        onChange={() => {}}
        emptyOption="Any language"
        options={[
          { value: "en", label: "English", short: "EN" },
          { value: "he", label: "Hebrew", short: "HE" },
        ]}
        testId="probe"
      />,
    );
    expect(screen.getByRole("combobox", { name: "Language" })).toHaveTextContent("Any language");
    rerender(
      <SelectField
        label="Language"
        value="he"
        onChange={() => {}}
        emptyOption="Any language"
        options={[
          { value: "en", label: "English", short: "EN" },
          { value: "he", label: "Hebrew", short: "HE" },
        ]}
        testId="probe"
      />,
    );
    expect(screen.getByRole("combobox", { name: "Language" })).toHaveTextContent("HE");
  });

  it("takes no “any” choice with `multiple`: none picked is already any", () => {
    render(
      // @ts-expect-error — several choices take no empty one.
      <SelectField
        label="Translations"
        multiple
        value={[]}
        onChange={() => {}}
        emptyOption="Any"
        options={OPTIONS}
        testId="probe"
      />,
    );
    // Ignored, should a caller get past the type.
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Translations" }));
    expect(within(screen.getByRole("listbox")).getAllByRole("option").map((option) => option.textContent)).toEqual(["Alpha", "Beta"]);
  });

  it("says `noneText` while none of several is picked, no choice of the list's; blank without it", async () => {
    const several = { label: "Tools", multiple: true, onChange: () => {}, options: OPTIONS, testId: "probe" } as const;
    const { rerender } = render(<SelectField {...several} value={[]} noneText="none" />);
    const select = screen.getByRole("combobox", { name: "Tools" });
    expect(select).toHaveTextContent(/^none$/);
    await expectNoAxeViolations();
    fireEvent.mouseDown(select);
    expect(within(screen.getByRole("listbox")).getAllByRole("option").map((option) => option.textContent)).toEqual(["Alpha", "Beta"]);
    rerender(<SelectField {...several} value={["b"]} noneText="none" />);
    expect(select).toHaveTextContent(/^Beta$/);
    rerender(<SelectField {...several} value={[]} />);
    expect(select).not.toHaveTextContent(/\w/);
  });

  it("bar: named and titled by its label, not drawn; an icon at its start; its short words when closed", async () => {
    const onChange = vi.fn();
    render(
      <SelectField
        look="bar"
        label="Switch language"
        startIcon={<svg data-testid="start-icon" />}
        options={[
          { value: "en", label: "English", short: "EN" },
          { value: "he", label: "Hebrew", short: "HE" },
        ]}
        value="en"
        onChange={onChange}
        testId="probe"
      />,
    );
    const combobox = screen.getByRole("combobox", { name: "Switch language" });
    expect(combobox).toHaveTextContent("EN");
    expect(combobox).toHaveAttribute("title", "Switch language");
    expect(screen.getByTestId("start-icon")).toBeInTheDocument();
    await userEvent.click(combobox);
    // The list names each in full.
    await userEvent.click(screen.getByRole("option", { name: "Hebrew" }));
    expect(onChange).toHaveBeenCalledWith("he");
    await expectNoAxeViolations();
  });
});
