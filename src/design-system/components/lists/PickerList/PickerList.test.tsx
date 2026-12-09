import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { expectNoAxeViolations } from "../../../../test/axe";

import PickerList from "./PickerList";

const ITEMS = [
  { id: null, label: "Unfiled" },
  { id: "a", label: "Projects" },
  { id: "b", label: "Website", depth: 1 },
];

describe("PickerList", () => {
  it("marks the chosen row and reports a pick — the none row as null", () => {
    const onChange = vi.fn();
    render(<PickerList items={ITEMS} value="a" onChange={onChange} ariaLabel="Folder" testId="probe" />);
    expect(screen.getByRole("list", { name: "Folder" })).toBeInTheDocument();
    expect(screen.getByTestId("probe-a")).toHaveAttribute("aria-current", "true");
    expect(screen.getByTestId("probe-none")).not.toHaveAttribute("aria-current");
    fireEvent.click(screen.getByTestId("probe-none"));
    expect(onChange).toHaveBeenCalledWith(null);
    fireEvent.click(screen.getByTestId("probe-b"));
    expect(onChange).toHaveBeenCalledWith("b");
  });

  it("takes the none row's own test id", () => {
    render(<PickerList items={ITEMS} value={null} onChange={() => {}} ariaLabel="Folder" noneTestId="move-top" testId="probe" />);
    expect(screen.getByTestId("move-top")).toHaveTextContent("Unfiled");
    expect(screen.queryByTestId("probe-none")).toBeNull();
  });

  it("chooses nothing while its value is undefined, and can mark the none row", () => {
    const { rerender } = render(<PickerList items={ITEMS} value={undefined} onChange={() => {}} ariaLabel="Folder" testId="probe" />);
    expect(document.querySelector("[aria-current]")).toBeNull();
    rerender(<PickerList items={ITEMS} value={null} onChange={() => {}} ariaLabel="Folder" testId="probe" />);
    expect(screen.getByTestId("probe-none")).toHaveAttribute("aria-current", "true");
  });

  it("indents a deeper row further from the inline start", () => {
    render(<PickerList items={ITEMS} value="a" onChange={() => {}} ariaLabel="Folder" testId="probe" />);
    const top = parseFloat(getComputedStyle(screen.getByTestId("probe-a")).paddingInlineStart || "0");
    const deeper = parseFloat(getComputedStyle(screen.getByTestId("probe-b")).paddingInlineStart || "0");
    expect(deeper).toBeGreaterThan(top);
  });

  it("draws a caption under the words and a picture before them", () => {
    render(
      <PickerList
        items={[{ id: "a", label: "Projects", caption: "12 records", image: "/favicon.svg" }]}
        value="a"
        onChange={() => {}}
        ariaLabel="Folder"
        testId="probe"
      />,
    );
    expect(screen.getByTestId("probe-a")).toHaveTextContent("12 records");
    expect(screen.getByTestId("probe-a").querySelector("img")).toHaveAttribute("alt", "");
  });

  describe("several at once (multiple)", () => {
    const GROUPS = [
      { id: "a", label: "Design team", caption: "29/04/2026" },
      { id: "b", label: "צוות פיתוח", caption: "21/05/2026" },
      { id: "c", label: "Archived team", caption: "01/01/2025", disabled: true },
    ];

    it("ticks and unticks rows by their names, a click anywhere on a row", async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      const { rerender } = render(<PickerList multiple items={GROUPS} value={["a"]} onChange={onChange} ariaLabel="Teams" testId="probe" />);
      const list = screen.getByRole("list", { name: "Teams" });
      expect(within(list).getByRole("checkbox", { name: "Design team" })).toBeChecked();
      await user.click(screen.getByText("צוות פיתוח"));
      expect(onChange).toHaveBeenLastCalledWith(["a", "b"]);
      rerender(<PickerList multiple items={GROUPS} value={["a", "b"]} onChange={onChange} ariaLabel="Teams" testId="probe" />);
      await user.click(screen.getByRole("checkbox", { name: "Design team" }));
      expect(onChange).toHaveBeenLastCalledWith(["b"]);
      expect(screen.getByRole("checkbox", { name: "Archived team" })).toBeDisabled();
      await expectNoAxeViolations();
    });

    it("is one tab stop per row, the tick box, toggled by Space", async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<PickerList multiple items={GROUPS} value={[]} onChange={onChange} ariaLabel="Teams" testId="probe" />);
      await user.tab();
      expect(screen.getByRole("checkbox", { name: "Design team" })).toHaveFocus();
      await user.tab();
      expect(screen.getByRole("checkbox", { name: "צוות פיתוח" })).toHaveFocus();
      await user.keyboard(" ");
      expect(onChange).toHaveBeenLastCalledWith(["b"]);
    });

    it("keeps the row's test id on the row's own box, as a single pick does", () => {
      render(<PickerList multiple items={GROUPS} value={["a"]} onChange={() => {}} ariaLabel="Teams" testId="probe" />);
      expect(screen.getByTestId("probe-a").tagName).toBe("LABEL");
      expect(screen.getByTestId("probe-a").parentElement?.tagName).toBe("LI");
    });

    it("reads the picks back when read only: the picked rows, nothing to pick", async () => {
      render(<PickerList multiple items={GROUPS} value={["b"]} readOnly ariaLabel="Teams" testId="probe" />);
      expect(screen.queryByRole("checkbox")).toBeNull();
      expect(screen.queryByTestId("probe-a")).toBeNull();
      expect(screen.getByTestId("probe-b")).toHaveTextContent("21/05/2026");
      expect(screen.getAllByRole("listitem")).toHaveLength(1);
      await expectNoAxeViolations();
    });
  });
});
