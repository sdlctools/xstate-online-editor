import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { expectNoAxeViolations } from "../../../../test/axe";
import NumberField, { type NumberFieldProps } from "./NumberField";
import { usableNumber } from "./usableNumber";

const INVALID = "A number above zero.";

describe("usableNumber", () => {
  it("takes a finite number within the rules, and nothing else", () => {
    expect(usableNumber("12.5", {})).toBe(12.5);
    expect(usableNumber("-3", {})).toBe(-3);
    expect(usableNumber("", {})).toBeUndefined();
    expect(usableNumber("  ", {})).toBeUndefined();
    expect(usableNumber("abc", {})).toBeUndefined();
    expect(usableNumber("0", { min: 0 })).toBe(0);
    expect(usableNumber("0", { min: 0, aboveMin: true })).toBeUndefined();
    expect(usableNumber("0.1", { min: 0, aboveMin: true })).toBe(0.1);
    expect(usableNumber("100", { max: 99 })).toBeUndefined();
    expect(usableNumber("99", { max: 99 })).toBe(99);
    expect(usableNumber("2.5", { integer: true })).toBeUndefined();
    expect(usableNumber("3", { integer: true })).toBe(3);
  });
});

describe("NumberField", () => {
  it("is a spin box named by its label, left to right, and reports a number it can use", async () => {
    const onChange = vi.fn();
    render(<NumberField label="Width" value={90} onChange={onChange} min={0} aboveMin invalidText={INVALID} testId="probe" />);
    const input = screen.getByRole("spinbutton", { name: "Width" });
    expect(input).toBe(screen.getByTestId("probe"));
    expect(input).toHaveValue(90);
    expect(input).toHaveAttribute("dir", "ltr");
    expect(input).toHaveAttribute("step", "any");
    await userEvent.clear(input);
    await userEvent.type(input, "12.5");
    expect(onChange).toHaveBeenLastCalledWith(12.5);
    expect(input).not.toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByText(INVALID)).toBeNull();
  });

  it("keeps what is typed, and marks and explains a number it cannot use without reporting it", async () => {
    const onChange = vi.fn();
    render(<NumberField label="Width" value={90} onChange={onChange} min={0} aboveMin invalidText={INVALID} helperText="In millimetres." testId="probe" />);
    const input = screen.getByRole("spinbutton", { name: "Width" });
    expect(input).toHaveAccessibleDescription("In millimetres.");
    await userEvent.clear(input);
    expect(input).toHaveValue(null);
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription(INVALID);
    await userEvent.type(input, "0");
    expect(input).toHaveValue(0);
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("takes whole numbers only with integer, within min and max, and gives the input its bounds", async () => {
    const onChange = vi.fn();
    render(<NumberField label="Copies" value={6} onChange={onChange} integer min={1} max={99} invalidText="A whole number from 1 to 99." testId="probe" />);
    const input = screen.getByRole("spinbutton", { name: "Copies" });
    expect(input).toHaveAttribute("min", "1");
    expect(input).toHaveAttribute("max", "99");
    expect(input).toHaveAttribute("step", "1");
    await userEvent.clear(input);
    await userEvent.type(input, "2.5");
    expect(input).toHaveAccessibleDescription("A whole number from 1 to 99.");
    await userEvent.clear(input);
    await userEvent.type(input, "100");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(onChange.mock.calls.flat()).not.toContain(2.5);
    expect(onChange.mock.calls.flat()).not.toContain(100);
    await userEvent.clear(input);
    await userEvent.type(input, "8");
    expect(onChange).toHaveBeenLastCalledWith(8);
  });

  it("takes zero with min 0, and shows its unit", async () => {
    const onChange = vi.fn();
    render(<NumberField label="Radius" value={3} onChange={onChange} min={0} unit="mm" invalidText="Zero or more." testId="probe" />);
    const input = screen.getByRole("spinbutton", { name: "Radius" });
    expect(input.parentElement).toHaveTextContent("mm");
    await userEvent.clear(input);
    await userEvent.type(input, "0");
    expect(onChange).toHaveBeenLastCalledWith(0);
    expect(input).not.toHaveAttribute("aria-invalid", "true");
  });

  it("shows a new value from outside, but keeps text that already reads as it", async () => {
    const user = userEvent.setup();
    function Host() {
      const [value, setValue] = useState(10);
      return (
        <>
          <NumberField label="Width" value={value} onChange={setValue} invalidText={INVALID} testId="probe" />
          <button type="button" onClick={() => setValue(25)}>
            Undo
          </button>
        </>
      );
    }
    render(<Host />);
    const input = screen.getByRole("spinbutton", { name: "Width" });
    await user.clear(input);
    await user.type(input, "1.");
    expect(input).toHaveDisplayValue(/^1\.?$/);
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(input).toHaveValue(25);
  });

  it("passes axe, valid and invalid", async () => {
    const { unmount } = render(<NumberField label="Width" value={90} onChange={() => {}} unit="mm" invalidText={INVALID} testId="probe" />);
    await expectNoAxeViolations();
    unmount();
    render(<NumberField label="רוחב" value={0} onChange={() => {}} min={0} aboveMin unit="מ״מ" invalidText="מספר גדול מאפס." testId="probe" />);
    expect(screen.getByRole("spinbutton", { name: "רוחב" })).toHaveAttribute("aria-invalid", "true");
    await expectNoAxeViolations();
  });

  it("requires a label and the words for an unusable number", () => {
    // @ts-expect-error — a number box with no words has no accessible name
    const unnamed: NumberFieldProps = { value: 1, onChange: () => {}, invalidText: INVALID, testId: "probe" };
    // @ts-expect-error — an invalid box must say why (WCAG 3.3.1)
    const unexplained: NumberFieldProps = { label: "Width", value: 1, onChange: () => {}, testId: "probe" };
    expect([unnamed.value, unexplained.value]).toEqual([1, 1]);
  });
});
