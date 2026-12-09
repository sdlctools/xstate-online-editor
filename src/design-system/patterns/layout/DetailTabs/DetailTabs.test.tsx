import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { expectNoAxeViolations } from "../../../../test/axe";
import DetailTabs from "./DetailTabs";

const TABS = [
  { id: "overview", label: "Overview", content: <p>Overview body</p> },
  { id: "files", label: "Files", content: <p>Files body</p> },
  { id: "history", label: "History", content: <p>History body</p> },
];

describe("DetailTabs", () => {
  it("shows the first tab and the aside, and switches tabs", async () => {
    const user = userEvent.setup();
    render(<DetailTabs tabs={TABS} aside={<p>State: done</p>} asideLabel="Summary" tabsLabel="Sections" testId="probe" />);
    expect(screen.getByText("Overview body")).toBeInTheDocument();
    expect(screen.getByRole("complementary", { name: "Summary" })).toHaveTextContent("State: done");
    expect(screen.getByRole("tablist", { name: "Sections" })).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Files" }));
    expect(screen.getByRole("tabpanel", { name: "Files" })).toHaveTextContent("Files body");
    expect(screen.queryByText("Overview body")).toBeNull();
    expect(screen.getByTestId("probe-panel")).toHaveAttribute("aria-labelledby", "probe-tab-files");
    expect(screen.getByTestId("probe-tab-files")).toHaveAttribute("aria-selected", "true");
    await expectNoAxeViolations(screen.getByTestId("probe"));
  });

  it("moves between tabs from the keyboard", async () => {
    const user = userEvent.setup();
    render(<DetailTabs tabs={TABS} asideLabel="Summary" tabsLabel="Sections" testId="probe" />);
    screen.getByRole("tab", { name: "Overview" }).focus();
    await user.keyboard("{ArrowRight}{Enter}");
    expect(screen.getByRole("tab", { name: "Files" })).toHaveAttribute("aria-selected", "true");
  });

  it("reports tab changes and honours a controlled tab", async () => {
    const user = userEvent.setup();
    const onTabChange = vi.fn();
    render(<DetailTabs tabs={TABS} tab="history" onTabChange={onTabChange} asideLabel="Summary" tabsLabel="Sections" testId="probe" />);
    expect(screen.getByText("History body")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Files" }));
    expect(onTabChange).toHaveBeenCalledWith("files");
    // Controlled: the caller owns the tab, so History stays.
    expect(screen.getByText("History body")).toBeInTheDocument();
  });

  it("shows the first tab for a tab no entry names, and no aside when none is given", () => {
    render(<DetailTabs tabs={TABS} tab="nope" asideLabel="Summary" tabsLabel="Sections" testId="probe" />);
    expect(screen.getByText("Overview body")).toBeInTheDocument();
    expect(screen.queryByTestId("probe-aside")).toBeNull();
  });

  it("requires the strip's name", () => {
    // @ts-expect-error — the tab strip is always named.
    render(<DetailTabs tabs={TABS} asideLabel="Summary" testId="probe-unnamed" />);
    expect(screen.getByTestId("probe-unnamed")).toBeInTheDocument();
  });
});
