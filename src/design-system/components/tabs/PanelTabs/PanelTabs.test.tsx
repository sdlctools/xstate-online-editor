import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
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

const FILES: PanelTab[] = [
  { id: "main", label: "main.ts", closable: false },
  { id: "a", label: "a.ts" },
  { id: "b", label: "b.ts" },
  { id: "c", label: "c.ts" },
];

/** A host as a screen would be: a closed tab dropped, the one on screen handing over to the tab before it. */
function Files({ initial = "b", onClosed = () => {}, orientation }: { initial?: string; onClosed?: (id: string) => void; orientation?: "vertical" }) {
  const [tabs, setTabs] = useState(FILES);
  const [value, setValue] = useState(initial);
  const close = (id: string) => {
    onClosed(id);
    const at = tabs.findIndex((tab) => tab.id === id);
    setTabs(tabs.filter((tab) => tab.id !== id));
    if (id === value) setValue((tabs[at - 1] ?? tabs[at + 1]).id);
  };
  return (
    <>
      <PanelTabs
        tabs={tabs}
        value={value}
        onChange={setValue}
        onClose={close}
        closeLabel={(tab) => `Close ${tab.id}.ts`}
        orientation={orientation}
        fullWidth={false}
        ariaLabel="Files"
        idPrefix="files"
        testId="files"
      />
      <div {...tabPanelProps("files", value)}>The code</div>
      <button type="button">After</button>
    </>
  );
}

const tabNames = () => within(screen.getByRole("tablist", { name: "Files" })).getAllByRole("tab").map((tab) => tab.textContent);

describe("PanelTabs, closing (onClose)", () => {
  it("renders as before without onClose: each tab the tablist's own child, no × and no close button", () => {
    render(<PanelTabs tabs={FILES} value="a" onChange={() => {}} ariaLabel="Files" testId="files" />);
    const list = screen.getByRole("tablist", { name: "Files" });
    expect([...list.children].map((child) => child.getAttribute("role"))).toEqual(["tab", "tab", "tab", "tab"]);
    expect(screen.queryByTestId("files-close-a")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "a.ts" })).not.toHaveAttribute("aria-keyshortcuts");
  });

  it("puts a × beside each closable tab only, out of the tablist's roles, and names the close button by the tab on screen", async () => {
    render(<Files />);
    expect(screen.queryByTestId("files-close-main")).not.toBeInTheDocument();
    for (const id of ["a", "b", "c"]) {
      const cross = screen.getByTestId(`files-close-${id}`);
      expect(cross).toHaveAttribute("aria-hidden", "true");
      expect(cross).toHaveAttribute("title", `Close ${id}.ts`);
      // A sibling of the tab, not inside it.
      expect(screen.getByRole("tab", { name: `${id}.ts` })).not.toContainElement(cross);
    }
    expect(screen.getByRole("tab", { name: "a.ts" })).toHaveAttribute("aria-keyshortcuts", "Delete");
    expect(screen.getByRole("tab", { name: "main.ts" })).not.toHaveAttribute("aria-keyshortcuts");
    // One named button, for the tab on screen, outside the tablist.
    const close = screen.getByRole("button", { name: "Close b.ts" });
    expect(screen.getByRole("tablist", { name: "Files" })).not.toContainElement(close);
    expect(screen.getAllByRole("button", { name: /^Close/ })).toHaveLength(1);
    await expectNoAxeViolations();
  });

  it("has no close button while the tab on screen is not closable", () => {
    render(<Files initial="main" />);
    expect(screen.queryByRole("button", { name: /^Close/ })).not.toBeInTheDocument();
  });

  it("closes a tab by its ×, picking nothing and leaving the focus where it was", async () => {
    const user = userEvent.setup();
    const onClosed = vi.fn();
    render(<Files onClosed={onClosed} />);
    screen.getByRole("button", { name: "After" }).focus();
    await user.click(screen.getByTestId("files-close-c"));
    expect(onClosed).toHaveBeenCalledWith("c");
    expect(tabNames()).toEqual(["main.ts", "a.ts", "b.ts"]);
    expect(screen.getByRole("tab", { name: "b.ts" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("button", { name: "After" })).toHaveFocus();
  });

  it("closes the focused tab with Delete — the focus on the tab before it, or on the one the host puts on screen", async () => {
    const user = userEvent.setup();
    render(<Files />);
    // Not on screen: the focus on the tab before it.
    screen.getByRole("tab", { name: "c.ts" }).focus();
    await user.keyboard("{Delete}");
    expect(tabNames()).toEqual(["main.ts", "a.ts", "b.ts"]);
    expect(screen.getByRole("tab", { name: "b.ts" })).toHaveFocus();
    // On screen: the host hands over to a.ts, and the focus follows it.
    await user.keyboard("{Delete}");
    expect(tabNames()).toEqual(["main.ts", "a.ts"]);
    expect(screen.getByRole("tab", { name: "a.ts" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "a.ts" })).toHaveFocus();
    // A tab that is not closable ignores it.
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "main.ts" })).toHaveFocus();
    await user.keyboard("{Delete}");
    expect(tabNames()).toEqual(["main.ts", "a.ts"]);
  });

  it("reaches the close button with Tab, after the strip and outside the arrows' roving, and moves the focus to the next tab on screen", async () => {
    const user = userEvent.setup();
    render(<Files />);
    await user.tab();
    expect(screen.getByRole("tab", { name: "b.ts" })).toHaveFocus();
    // The arrows go from tab to tab, never to a × or the close button.
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "c.ts" })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "main.ts" })).toHaveFocus();
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "b.ts" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Close b.ts" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(tabNames()).toEqual(["main.ts", "a.ts", "c.ts"]);
    expect(screen.getByRole("tab", { name: "a.ts" })).toHaveFocus();
    // Clicked too, it closes the tab on screen.
    await user.click(screen.getByRole("button", { name: "Close a.ts" }));
    expect(tabNames()).toEqual(["main.ts", "c.ts"]);
    expect(screen.getByRole("tab", { name: "main.ts" })).toHaveFocus();
    await expectNoAxeViolations();
  });

  it("closes a tab on a middle click, on the tab or its ×, without picking it", async () => {
    const user = userEvent.setup();
    const onClosed = vi.fn();
    render(<Files onClosed={onClosed} />);
    await user.pointer({ keys: "[MouseMiddle]", target: screen.getByRole("tab", { name: "a.ts" }) });
    expect(tabNames()).toEqual(["main.ts", "b.ts", "c.ts"]);
    expect(screen.getByRole("tab", { name: "b.ts" })).toHaveAttribute("aria-selected", "true");
    await user.pointer({ keys: "[MouseMiddle]", target: screen.getByTestId("files-close-c") });
    expect(tabNames()).toEqual(["main.ts", "b.ts"]);
    // Not the one that stays open.
    await user.pointer({ keys: "[MouseMiddle]", target: screen.getByRole("tab", { name: "main.ts" }) });
    expect(onClosed.mock.calls).toEqual([["a"], ["c"]]);
  });

  it("closes the same way down a vertical strip", async () => {
    const user = userEvent.setup();
    render(<Files orientation="vertical" />);
    expect(screen.getByRole("tablist", { name: "Files" })).toHaveAttribute("aria-orientation", "vertical");
    screen.getByRole("tab", { name: "b.ts" }).focus();
    await user.keyboard("{Delete}");
    expect(screen.getByRole("tab", { name: "a.ts" })).toHaveFocus();
    await expectNoAxeViolations();
  });

  it("requires a closeLabel with onClose", () => {
    // @ts-expect-error — a close button with no words has no accessible name
    const unnamed = <PanelTabs tabs={FILES} value="a" onClose={() => {}} ariaLabel="Files" testId="files" />;
    expect(unnamed.props.value).toBe("a");
  });
});
