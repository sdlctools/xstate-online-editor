import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Button from "@mui/material/Button";

import { expectNoAxeViolations } from "../../../../test/axe";
import ListToolbar from "./ListToolbar";

describe("ListToolbar", () => {
  it("searches in a search landmark, and holds the host's filters and actions", async () => {
    const onChange = vi.fn();
    render(
      <ListToolbar
        search={{ value: "", onChange, placeholder: "Search entries…", clearLabel: "Clear the search" }}
        filters={<Button>Favourites</Button>}
        actions={<Button>New entry</Button>}
        testId="probe"
      />,
    );
    const search = screen.getByRole("search");
    await userEvent.type(within(search).getByRole("searchbox", { name: "Search entries…" }), "m");
    expect(onChange).toHaveBeenCalledWith("m");
    expect(screen.getByRole("button", { name: "Favourites" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New entry" })).toBeInTheDocument();
    await expectNoAxeViolations();
  });

  it("names the search by a visible label when given one", async () => {
    render(<ListToolbar search={{ value: "", onChange: () => {}, label: "Search the entries", clearLabel: "Clear" }} testId="probe" />);
    expect(screen.getByRole("searchbox", { name: "Search the entries" })).toBeInTheDocument();
    expect(screen.getByText("Search the entries", { selector: "label" })).toBeInTheDocument();
    await expectNoAxeViolations();
  });

  it("clears the search, and goes without one", async () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <ListToolbar search={{ value: "mug", onChange, placeholder: "Search…", clearLabel: "Clear the search" }} testId="probe" />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Clear the search" }));
    expect(onChange).toHaveBeenCalledWith("");
    rerender(<ListToolbar actions={<Button>New</Button>} testId="probe" />);
    expect(screen.queryByRole("search")).toBeNull();
  });

  it("stays at the top of its pane unless asked not to", () => {
    const { rerender } = render(<ListToolbar testId="probe" />);
    expect(getComputedStyle(screen.getByTestId("probe")).position).toBe("sticky");
    rerender(<ListToolbar sticky={false} testId="probe" />);
    expect(getComputedStyle(screen.getByTestId("probe")).position).not.toBe("sticky");
  });

  it("never takes a nameless search", () => {
    // @ts-expect-error — a search needs a label or a placeholder.
    render(<ListToolbar search={{ value: "", onChange: () => {}, clearLabel: "Clear" }} testId="probe-unnamed" />);
    expect(screen.getByTestId("probe-unnamed")).toBeInTheDocument();
  });
});
