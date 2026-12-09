import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import ActionBar from "./ActionBar";

describe("ActionBar", () => {
  it("is a named toolbar when it has a name", () => {
    render(
      <ActionBar ariaLabel="Editor controls" testId="probe">
        <button>First</button>
      </ActionBar>,
    );
    expect(screen.getByRole("toolbar", { name: "Editor controls" })).toBe(screen.getByTestId("probe"));
  });

  it("is a plain row without one", () => {
    render(
      <ActionBar testId="probe">
        <button>First</button>
      </ActionBar>,
    );
    expect(screen.queryByRole("toolbar")).toBeNull();
    expect(screen.getByTestId("probe")).toHaveTextContent("First");
  });

  it("shares the row out evenly with `fill`, on one line", () => {
    render(
      <ActionBar justify="fill" testId="probe">
        <button>Edit</button>
        <button>Delete</button>
      </ActionBar>,
    );
    const row = screen.getByTestId("probe");
    expect(getComputedStyle(row).flexWrap).toBe("nowrap");
    expect(getComputedStyle(screen.getByRole("button", { name: "Edit" })).flexGrow).toBe("1");
    expect(getComputedStyle(screen.getByRole("button", { name: "Delete" })).flexGrow).toBe("1");
  });
});
