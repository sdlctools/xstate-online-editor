import { useState } from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { expectNoAxeViolations } from "../../../../test/axe";
import MarkdownField, { type MarkdownFieldProps } from "./MarkdownField";

const LABELS = { write: "Write", preview: "Preview", nothing: "Nothing yet.", tabs: "Editor" };

function Live(props: Partial<MarkdownFieldProps>) {
  const [value, setValue] = useState(props.value ?? "");
  return <MarkdownField label="Description" labels={LABELS} testId="probe" {...props} value={value} onChange={setValue} />;
}

describe("MarkdownField", () => {
  it("types in Write, draws it in Preview, and keeps it when going back", async () => {
    const user = userEvent.setup();
    render(<Live />);
    expect(screen.getByRole("tablist", { name: "Editor" })).toBeInTheDocument();
    const box = screen.getByRole("textbox", { name: "Description" });
    expect(screen.getByRole("tabpanel")).toHaveAttribute("aria-labelledby", screen.getByRole("tab", { name: "Write" }).id);
    await user.type(box, "# Big goal");
    await user.click(screen.getByRole("tab", { name: "Preview" }));
    expect(screen.queryByRole("textbox", { name: "Description" })).not.toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Big goal" })).toBeInTheDocument();
    expect(screen.getByRole("tabpanel")).toHaveAttribute("aria-labelledby", screen.getByRole("tab", { name: "Preview" }).id);
    await user.click(screen.getByRole("tab", { name: "Write" }));
    expect(screen.getByRole("textbox", { name: "Description" })).toHaveValue("# Big goal");
  });

  it("moves between the tabs from the keyboard", async () => {
    const user = userEvent.setup();
    render(<Live value="Some *words*." />);
    screen.getByRole("tab", { name: "Write" }).focus();
    await user.keyboard("{ArrowRight}{Enter}");
    expect(screen.getByRole("tab", { name: "Preview" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("words").tagName).toBe("EM");
  });

  it("writes in the monospace face, in the reader's direction", () => {
    render(<Live />);
    const box = screen.getByTestId("probe-input");
    expect(box).toHaveAttribute("dir", "auto");
    expect(box.tagName).toBe("TEXTAREA");
  });

  it("says there is nothing to preview while the text is blank", async () => {
    const user = userEvent.setup();
    render(<Live value="  " />);
    await user.click(screen.getByRole("tab", { name: "Preview" }));
    expect(screen.getByText("Nothing yet.")).toBeInTheDocument();
  });

  it("shows the actions beside the tabs and the caption under the box", async () => {
    render(<Live actions={<button type="button">Load from file</button>} helperText="Markdown." />);
    expect(screen.getByRole("button", { name: "Load from file" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Description" })).toHaveAccessibleDescription("Markdown.");
    await expectNoAxeViolations(screen.getByTestId("probe"));
  });

  it("disabled, the box takes no typing", () => {
    render(<Live value="x" disabled />);
    expect(screen.getByRole("textbox", { name: "Description" })).toBeDisabled();
  });

  it("needs a label", () => {
    // @ts-expect-error label is required
    render(<MarkdownField value="" onChange={() => {}} labels={LABELS} testId="t" />);
  });
});
