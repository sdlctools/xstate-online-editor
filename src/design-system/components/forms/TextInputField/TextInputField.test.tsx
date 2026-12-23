import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { expectNoAxeViolations } from "../../../../test/axe";
import TextInputField from "./TextInputField";

function Host({ onChange }: { onChange: (value: string) => void }) {
  const [value, setValue] = useState("");
  return (
    <TextInputField
      label="Font family"
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
      helperText="A CSS font stack."
      placeholder="Roboto, sans-serif"
      dir="ltr"
      testId="probe"
    />
  );
}

describe("TextInputField", () => {
  it("keeps its label as the name, undrawn, where `labelHidden` — a cell under its column's name", () => {
    render(<TextInputField label="Planner: Wait" value="" onChange={() => {}} labelHidden testId="probe" />);
    expect(screen.getByRole("textbox", { name: "Planner: Wait" })).toBeInTheDocument();
    expect(screen.getByText("Planner: Wait", { selector: "label" })).toHaveStyle({ position: "absolute", width: "1px" });
  });

  it("is named by its label, described by its caption, and reports what is typed", async () => {
    const onChange = vi.fn();
    render(<Host onChange={onChange} />);
    const input = screen.getByRole("textbox", { name: "Font family" });
    expect(input).toBe(screen.getByTestId("probe"));
    expect(input).toHaveAccessibleDescription("A CSS font stack.");
    expect(input).toHaveAttribute("placeholder", "Roboto, sans-serif");
    expect(input).toHaveAttribute("dir", "ltr");
    await userEvent.type(input, "Inter");
    expect(onChange).toHaveBeenLastCalledWith("Inter");
    expect(input).toHaveValue("Inter");
  });

  it("marks a value it does not take, and turns off", () => {
    const { rerender } = render(<TextInputField label="Id" value="Bad id" onChange={() => {}} error helperText="Lower-case words." testId="probe" />);
    expect(screen.getByRole("textbox", { name: "Id" })).toHaveAttribute("aria-invalid", "true");
    rerender(<TextInputField label="Id" value="ocean" onChange={() => {}} disabled testId="probe" />);
    expect(screen.getByRole("textbox", { name: "Id" })).toBeDisabled();
  });

  it("passes axe", async () => {
    render(<TextInputField label="Name" value="Ocean" onChange={() => {}} helperText="Its English name." testId="probe" />);
    await expectNoAxeViolations();
  });

  it("takes several lines, a number or a date — the value a string all the same", async () => {
    const onChange = vi.fn();
    const { rerender } = render(<TextInputField label="Summary" value={"One\nTwo"} onChange={onChange} multiline testId="summary" />);
    expect(screen.getByRole("textbox", { name: "Summary" }).tagName).toBe("TEXTAREA");
    rerender(<TextInputField label="Order" value="70" onChange={onChange} type="number" testId="order" />);
    expect(screen.getByRole("spinbutton", { name: "Order" })).toHaveValue(70);
    await userEvent.setup().type(screen.getByRole("spinbutton", { name: "Order" }), "1");
    expect(onChange).toHaveBeenLastCalledWith("701");
    rerender(<TextInputField label="Date" value="2026-09-14" onChange={onChange} type="date" testId="date" />);
    expect(screen.getByTestId("date")).toHaveAttribute("type", "date");
    expect(screen.getByTestId("date")).toHaveValue("2026-09-14");
    rerender(<TextInputField label="When" value="2026-09-14T10:30" onChange={onChange} type="datetime-local" testId="when" />);
    expect(screen.getByTestId("when")).toHaveAttribute("type", "datetime-local");
    expect(screen.getByTestId("when")).toHaveValue("2026-09-14T10:30");
  });

  it("autocomplete is off, a password's new-password, unless the host names one", () => {
    const { rerender } = render(<TextInputField label="Name" value="" onChange={() => {}} testId="probe" />);
    expect(screen.getByTestId("probe")).toHaveAttribute("autocomplete", "off");
    rerender(<TextInputField label="API key" value="sk-1" onChange={() => {}} type="password" testId="probe" />);
    expect(screen.getByTestId("probe")).toHaveAttribute("type", "password");
    expect(screen.getByTestId("probe")).toHaveAttribute("autocomplete", "new-password");
    expect(screen.getByLabelText("API key")).toBe(screen.getByTestId("probe"));
    rerender(<TextInputField label="Password" value="" onChange={() => {}} type="password" autoComplete="current-password" testId="probe" />);
    expect(screen.getByTestId("probe")).toHaveAttribute("autocomplete", "current-password");
  });

  it("an email address: its own input type, left to right, the host's autocomplete", () => {
    const { rerender } = render(<TextInputField label="Email" value="" onChange={() => {}} type="email" autoComplete="email" testId="probe" />);
    expect(screen.getByRole("textbox", { name: "Email" })).toHaveAttribute("type", "email");
    expect(screen.getByTestId("probe")).toHaveAttribute("dir", "ltr");
    expect(screen.getByTestId("probe")).toHaveAttribute("autocomplete", "email");
    rerender(<TextInputField label="Email" value="" onChange={() => {}} type="email" dir="auto" testId="probe" />);
    expect(screen.getByTestId("probe")).toHaveAttribute("dir", "auto");
    expect(screen.getByTestId("probe")).toHaveAttribute("autocomplete", "off");
  });

  it("a file to edit: more lines, monospace, never spell-checked", () => {
    const { rerender } = render(<TextInputField label="File" value={"version: 1\n"} onChange={() => {}} multiline rows={12} monospace dir="ltr" testId="file" />);
    const input = screen.getByTestId("file");
    expect(input.tagName).toBe("TEXTAREA");
    expect(input).toHaveAttribute("spellcheck", "false");
    expect(input).toHaveAttribute("dir", "ltr");
    rerender(<TextInputField label="File" value="" onChange={() => {}} multiline testId="file" />);
    expect(screen.getByTestId("file")).toHaveAttribute("spellcheck", "true");
  });

  it("shows a unit at its end, outside its name and value", () => {
    render(<TextInputField label="Bleed" value="12.5" onChange={() => {}} type="number" end="mm" testId="probe" />);
    const input = screen.getByRole("spinbutton", { name: "Bleed" });
    expect(input).toHaveValue(12.5);
    expect(input.parentElement).toHaveTextContent("mm");
  });

  it("required: the input says so, and the name stays the label's words", () => {
    render(<TextInputField label="Name" value="" onChange={() => {}} required testId="probe" />);
    expect(screen.getByRole("textbox", { name: "Name" })).toBeRequired();
  });

  it("autoFocus: focused when it mounts; absent, not", () => {
    const { unmount } = render(<TextInputField label="Name" value="" onChange={() => {}} autoFocus testId="probe" />);
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
    unmount();
    render(<TextInputField label="Name" value="" onChange={() => {}} testId="probe" />);
    expect(screen.getByRole("textbox", { name: "Name" })).not.toHaveFocus();
  });
});
