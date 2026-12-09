import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Link as RouterLink } from "react-router";
import EditIcon from "@mui/icons-material/Edit";
import GetAppIcon from "@mui/icons-material/GetApp";
import PublishIcon from "@mui/icons-material/Publish";
import SettingsIcon from "@mui/icons-material/Settings";

import PanelTabs, { type PanelTab } from "./PanelTabs";
import { tabPanelProps } from "./panelIds";
import { expectNoAxeViolations } from "../../../../test/axe";

const TABS = [
  { id: "moves", label: "Moves" },
  { id: "map", label: "Map" },
  { id: "sync", label: "Sync", disabled: true },
];

describe("PanelTabs", () => {
  it("shows the tab on screen and reports a pick by id", () => {
    const onChange = vi.fn();
    render(<PanelTabs tabs={TABS} value="moves" onChange={onChange} ariaLabel="Panel" testId="probe" />);
    expect(screen.getByRole("tablist", { name: "Panel" })).toBeInTheDocument();
    expect(screen.getByTestId("probe-tab-moves")).toHaveAttribute("aria-selected", "true");
    fireEvent.click(screen.getByTestId("probe-tab-map"));
    expect(onChange).toHaveBeenCalledWith("map");
  });

  it("names the panel by its tab under an idPrefix", async () => {
    render(
      <>
        <PanelTabs tabs={TABS} value="map" onChange={() => {}} ariaLabel="Panel" idPrefix="probe-ids" testId="probe" />
        <div {...tabPanelProps("probe-ids", "map")}>The map</div>
      </>,
    );
    expect(screen.getByRole("tabpanel", { name: "Map" })).toHaveTextContent("The map");
    expect(screen.getByRole("tab", { name: "Map" })).toHaveAttribute("aria-controls", "probe-ids-panel-map");
    // Only the selected tab points at a panel — the others' are not on the page.
    expect(screen.getByRole("tab", { name: "Moves" })).not.toHaveAttribute("aria-controls");
    await expectNoAxeViolations();
  });

  it("gives the tabs no ids without an idPrefix — as before", () => {
    render(<PanelTabs tabs={TABS} value="moves" onChange={() => {}} ariaLabel="Panel" testId="probe" />);
    expect(screen.getByTestId("probe-tab-moves")).not.toHaveAttribute("id");
    expect(screen.getByTestId("probe-tab-moves")).not.toHaveAttribute("aria-controls");
  });

  it("stands down the start edge as a sidebar of sections, the up and down arrows moving between them", async () => {
    const onChange = vi.fn();
    render(
      <PanelTabs
        tabs={[
          { id: "theme", label: "Theme" },
          { id: "light", label: "Palette — light" },
          { id: "dark", label: "Palette — dark" },
        ]}
        value="theme"
        onChange={onChange}
        orientation="vertical"
        ariaLabel="Sections"
        testId="probe"
      />,
    );
    const list = screen.getByRole("tablist", { name: "Sections" });
    expect(list).toHaveAttribute("aria-orientation", "vertical");
    await userEvent.tab();
    expect(screen.getByRole("tab", { name: "Theme" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("tab", { name: "Palette — light" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(onChange).toHaveBeenLastCalledWith("dark");
    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    expect(screen.getByRole("tab", { name: "Theme" })).toHaveFocus();
    await expectNoAxeViolations();
  });

  it("is a strip across the top by default — the arrows left and right", () => {
    render(<PanelTabs tabs={TABS} value="moves" onChange={() => {}} ariaLabel="Panel" testId="probe" />);
    expect(screen.getByRole("tablist", { name: "Panel" })).not.toHaveAttribute("aria-orientation", "vertical");
  });

  it("keeps a disabled tab off", () => {
    render(<PanelTabs tabs={TABS} value="moves" onChange={() => {}} ariaLabel="Panel" testId="probe" />);
    expect(screen.getByTestId("probe-tab-sync")).toBeDisabled();
  });

  it("makes a tab with a link a real link — a routed strip", () => {
    render(
      <MemoryRouter>
        <PanelTabs
          tabs={[
            { id: "export", label: "Export", link: { component: RouterLink, to: "/settings/export" } },
            { id: "import", label: "Import", link: { component: RouterLink, to: "/settings/import" } },
          ]}
          value="import"
          ariaLabel="Settings"
          testId="probe"
        />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("probe-tab-export")).toHaveAttribute("href", "/settings/export");
    expect(screen.getByTestId("probe-tab-import")).toHaveAttribute("aria-selected", "true");
  });

  it("names its tabs under another prefix when asked", () => {
    render(<PanelTabs tabs={[{ id: "key", label: "Key" }]} value="key" ariaLabel="Forms" tabTestIdPrefix="editor" testId="editor-forms" />);
    expect(screen.getByTestId("editor-tab-key")).toHaveAttribute("role", "tab");
    expect(screen.getByTestId("editor-forms")).toBeInTheDocument();
  });
});

const CARD_TABS: PanelTab[] = [
  { id: "edit", icon: <EditIcon />, label: "Edit", caption: "Draft" },
  { id: "export", icon: <GetAppIcon />, label: "Export", caption: "Draft" },
  { id: "publish", icon: <PublishIcon />, label: "Publish", caption: "Edit first", disabled: true },
];

const ICON_TABS: PanelTab[] = [
  { id: "settings", icon: <SettingsIcon />, label: "Settings" },
  { id: "layout", icon: <PublishIcon />, label: "Layout" },
  { id: "history", icon: <PublishIcon />, label: "History", disabled: true },
];

describe("PanelTabs, look=\"cards\"", () => {
  it("is a named tablist whose tabs are named by their title and caption", async () => {
    render(<PanelTabs look="cards" tabs={CARD_TABS} value="edit" onChange={() => {}} ariaLabel="Steps" testId="probe" />);
    expect(screen.getByRole("tablist", { name: "Steps" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Edit Draft" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Export Draft" })).toHaveAttribute("aria-selected", "false");
    await expectNoAxeViolations();
  });

  it("reports a pick by id", async () => {
    const onChange = vi.fn();
    render(<PanelTabs look="cards" tabs={CARD_TABS} value="edit" onChange={onChange} ariaLabel="Steps" testId="probe" />);
    await userEvent.click(screen.getByTestId("probe-tab-export"));
    expect(onChange).toHaveBeenCalledWith("export");
  });

  it("moves between the tabs with the arrows and picks with Enter", async () => {
    const onChange = vi.fn();
    render(
      <PanelTabs look="cards" tabs={CARD_TABS.map((tab) => ({ ...tab, disabled: false }))} value="edit" onChange={onChange} ariaLabel="Steps" testId="probe" />,
    );
    await userEvent.tab();
    expect(screen.getByRole("tab", { name: /^Edit/ })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: /^Export/ })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}{Enter}");
    expect(onChange).toHaveBeenLastCalledWith("publish");
  });

  it("keeps a disabled tab off", async () => {
    const onChange = vi.fn();
    render(<PanelTabs look="cards" tabs={CARD_TABS} value="edit" onChange={onChange} ariaLabel="Steps" testId="probe" />);
    expect(screen.getByTestId("probe-tab-publish")).toBeDisabled();
  });

  it("shows a tab with no caption by its title alone", () => {
    render(<PanelTabs look="cards" tabs={[{ id: "edit", icon: <EditIcon />, label: "Edit" }]} value="edit" ariaLabel="Steps" testId="probe" />);
    expect(screen.getByRole("tab", { name: "Edit" })).toBeInTheDocument();
  });

  it("names the panel by its tab under an idPrefix", async () => {
    render(
      <>
        <PanelTabs look="cards" tabs={CARD_TABS} value="export" onChange={() => {}} ariaLabel="Steps" idPrefix="probe-ids" testId="probe" />
        <div {...tabPanelProps("probe-ids", "export")}>The export</div>
      </>,
    );
    expect(screen.getByRole("tabpanel", { name: "Export Draft" })).toHaveTextContent("The export");
    expect(screen.getByTestId("probe-tab-export")).toHaveAttribute("aria-controls", "probe-ids-panel-export");
    expect(screen.getByTestId("probe-tab-edit")).not.toHaveAttribute("aria-controls");
    await expectNoAxeViolations();
  });

  it("makes a tab with a link a real link", () => {
    render(
      <PanelTabs
        look="cards"
        tabs={[{ id: "edit", icon: <EditIcon />, label: "Edit", link: { href: "#edit" } }]}
        value="edit"
        ariaLabel="Steps"
        testId="probe"
      />,
    );
    expect(screen.getByTestId("probe-tab-edit")).toHaveAttribute("href", "#edit");
  });

  it("requires a label", () => {
    // @ts-expect-error — a tab with no words has no accessible name
    const unnamed: PanelTab = { id: "edit", icon: <EditIcon /> };
    expect(unnamed.id).toBe("edit");
  });
});

describe("PanelTabs, look=\"icons\"", () => {
  it("is a named tablist whose tabs are named by their words, and reports a pick", async () => {
    const onChange = vi.fn();
    render(<PanelTabs look="icons" tabs={ICON_TABS} value="settings" onChange={onChange} ariaLabel="Panel" testId="probe" />);
    expect(screen.getByRole("tablist", { name: "Panel" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Settings" })).toHaveAttribute("aria-selected", "true");
    await userEvent.click(screen.getByRole("tab", { name: "Layout" }));
    expect(onChange).toHaveBeenCalledWith("layout");
    expect(screen.getByRole("tab", { name: "History" })).toBeDisabled();
    await expectNoAxeViolations();
  });

  it("names the panel by its tab under an idPrefix", () => {
    render(
      <>
        <PanelTabs look="icons" tabs={ICON_TABS} value="layout" onChange={() => {}} ariaLabel="Panel" idPrefix="probe-ids" testId="probe" />
        <div {...tabPanelProps("probe-ids", "layout")}>Sizes</div>
      </>,
    );
    expect(screen.getByRole("tabpanel", { name: "Layout" })).toHaveTextContent("Sizes");
  });

  it("shares the width by default, and sizes each tab to its words with fullWidth={false}", () => {
    const { unmount } = render(<PanelTabs look="icons" tabs={ICON_TABS} value="layout" onChange={() => {}} ariaLabel="Panel" testId="probe" />);
    expect(screen.getByRole("tab", { name: "Layout" })).toHaveClass("MuiTab-fullWidth");
    unmount();
    render(<PanelTabs look="icons" fullWidth={false} tabs={ICON_TABS} value="layout" onChange={() => {}} ariaLabel="Panel" testId="probe" />);
    expect(screen.getByRole("tab", { name: "Layout" })).not.toHaveClass("MuiTab-fullWidth");
    expect(screen.getByRole("tab", { name: "Settings" })).toBeInTheDocument();
  });
});
