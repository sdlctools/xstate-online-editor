import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { SearchField } from "../../../components/forms";
import { expectNoAxeViolations } from "../../../../test/axe";
import InspectorPanel from "./InspectorPanel";

const TABS = [
  { id: "overview", label: "Overview", content: <p>Overview body</p> },
  { id: "history", label: "History", content: <p>History body</p> },
  { id: "notes", label: "Notes", content: <p>Notes body</p> },
];

const NAMES = { closeLabel: "Close panel", ariaLabel: "Details", tabsLabel: "Sections" } as const;

/** A search inside the panel that clears itself on Escape (and so marks the event used). */
function SearchTab() {
  const [text, setText] = useState("march");
  return <SearchField value={text} onChange={setText} placeholder="Search" clearLabel="Clear" testId="probe-search" />;
}

describe("InspectorPanel", () => {
  it("shows the first tab under its title, names the panel and the strip apart, and switches tabs", async () => {
    const user = userEvent.setup();
    render(<InspectorPanel title="Report" subtitle="March" tabs={TABS} {...NAMES} testId="probe" />);
    expect(screen.getByRole("complementary", { name: "Details" })).toBeInTheDocument();
    expect(screen.getByRole("tablist", { name: "Sections" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Report" })).toBeInTheDocument();
    expect(screen.getByRole("tabpanel", { name: "Overview" })).toHaveTextContent("Overview body");

    await user.click(screen.getByRole("tab", { name: "History" }));
    expect(screen.getByText("History body")).toBeInTheDocument();
    expect(screen.queryByText("Overview body")).toBeNull();
    await expectNoAxeViolations(screen.getByTestId("probe"));
  });

  it("takes another heading level", () => {
    render(<InspectorPanel title="Report" headingLevel={4} tabs={TABS} {...NAMES} testId="probe" />);
    expect(screen.getByRole("heading", { level: 4, name: "Report" })).toBeInTheDocument();
  });

  it("reports tab changes and honours a controlled tab", async () => {
    const user = userEvent.setup();
    const onTabChange = vi.fn();
    render(<InspectorPanel title="Report" tabs={TABS} tab="notes" onTabChange={onTabChange} {...NAMES} testId="probe" />);
    expect(screen.getByText("Notes body")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Overview" }));
    expect(onTabChange).toHaveBeenCalledWith("overview");
    // Controlled: the caller still owns the tab, so Notes stays.
    expect(screen.getByText("Notes body")).toBeInTheDocument();
  });

  it("closes from its button and from Escape inside the panel", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<InspectorPanel title="Report" tabs={TABS} onClose={onClose} {...NAMES} testId="probe" />);

    await user.click(screen.getByRole("button", { name: "Close panel" }));
    expect(onClose).toHaveBeenCalledTimes(1);

    screen.getByRole("tab", { name: "Overview" }).focus();
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("leaves an Escape a child already used: the search clears first, the next Escape closes", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <InspectorPanel title="Filters" tabs={[{ id: "search", label: "Search", content: <SearchTab /> }]} onClose={onClose} {...NAMES} testId="probe" />,
    );
    const box = screen.getByRole("searchbox", { name: "Search" });
    await user.click(box);
    await user.keyboard("{Escape}");
    expect(box).toHaveValue("");
    expect(onClose).not.toHaveBeenCalled();
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("has no close button without onClose", () => {
    render(<InspectorPanel title="Report" tabs={TABS} {...NAMES} testId="probe" />);
    expect(screen.queryByRole("button", { name: "Close panel" })).toBeNull();
  });

  it("requires the strip's own name", () => {
    // @ts-expect-error — the tab strip is named apart from the panel.
    render(<InspectorPanel title="Report" tabs={TABS} closeLabel="Close" ariaLabel="Details" testId="probe-unnamed" />);
    expect(screen.getByTestId("probe-unnamed")).toBeInTheDocument();
  });
});
