import { describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import i18n from "../../i18n";
import { sampleItems } from "../../data/sampleItems";
import { expectNoAxeViolations } from "../../test/axe";
import { renderApp } from "../../test/renderApp";

describe("the items list", () => {
  it("lists every item, each linking to its own page", () => {
    renderApp("/items");
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("row")).toHaveLength(sampleItems.length + 1);
    for (const item of sampleItems) {
      expect(within(table).getByRole("link", { name: item.name })).toHaveAttribute("href", `/items/${item.id}`);
    }
  });

  it("writes statuses and dates in the reader's language", async () => {
    await i18n.changeLanguage("he");
    renderApp("/items");
    expect(screen.getByText("פעיל")).toBeInTheDocument();
    const date = screen.getAllByRole("time")[0];
    expect(date).toHaveAttribute("datetime", sampleItems[0].updated);
    expect(date).toHaveTextContent(new Intl.DateTimeFormat("he", { dateStyle: "medium" }).format(new Date(sampleItems[0].updated)));
  });

  it("links its header action to the form", () => {
    renderApp("/items");
    expect(within(screen.getByRole("main")).getByRole("link", { name: "New item" })).toHaveAttribute("href", "/items/new");
  });

  it("has no WCAG A / AA violations", async () => {
    renderApp("/items");
    await expectNoAxeViolations(screen.getByRole("main"));
  });
});

describe("an item's own page", () => {
  it("is reached from the list, titled by the item, its name the page's h1", async () => {
    const user = userEvent.setup();
    const { router } = renderApp("/items");
    await user.click(screen.getByRole("link", { name: "First item" }));
    expect(router.state.location.pathname).toBe("/items/first");
    expect(screen.getByRole("heading", { level: 1, name: "First item" })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe("First item — Item — My App"));
    expect(screen.getByText("An active item, to show a record's own page.")).toBeInTheDocument();
  });

  it("marks content in another language as such, by direction", () => {
    renderApp("/items/third");
    expect(screen.getByText(sampleItems[2].description)).toHaveAttribute("dir", "auto");
  });

  it("says so for an id that names nothing, and keeps the screen's title", async () => {
    renderApp("/items/nope");
    expect(screen.getByRole("heading", { level: 1, name: "Item" })).toBeInTheDocument();
    expect(screen.getByText("There is no item with this id.")).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe("Item — My App"));
  });

  it("leads back to the list", async () => {
    const user = userEvent.setup();
    const { router } = renderApp("/items/second");
    await user.click(screen.getByRole("link", { name: "Back to the items" }));
    expect(router.state.location.pathname).toBe("/items");
  });

  it("has no WCAG A / AA violations", async () => {
    renderApp("/items/first");
    await expectNoAxeViolations(screen.getByRole("main"));
  });
});

describe("the new-item form", () => {
  it("saves only with a name, then clears", async () => {
    const user = userEvent.setup();
    renderApp("/items/new");
    const save = screen.getByRole("button", { name: "Save" });
    expect(save).toBeDisabled();

    await user.type(screen.getByRole("textbox", { name: "Name" }), "Fourth");
    await user.type(screen.getByRole("textbox", { name: "Description" }), "A new one");
    await user.click(save);

    expect(screen.getByRole("alert")).toHaveTextContent("“Fourth” would be saved now");
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "Description" })).toHaveValue("");
  });

  it("lets text in either language read its own way", () => {
    renderApp("/items/new");
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveAttribute("dir", "auto");
  });

  it("asks before the language switch would drop what is typed, and not once it is cleared", async () => {
    const user = userEvent.setup();
    renderApp("/items/new");
    await user.type(screen.getByRole("textbox", { name: "Name" }), "Half done");

    await user.click(screen.getByRole("combobox", { name: "Switch language" }));
    await user.click(screen.getByRole("option", { name: "Hebrew" }));
    expect(await screen.findByRole("dialog", { name: "Switch language?" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Stay" }));
    expect(i18n.language).toBe("en");
    // The page is `aria-hidden` until the dialog's exit transition ends.
    expect(await screen.findByRole("textbox", { name: "Name" })).toHaveValue("Half done");

    await user.click(screen.getByRole("button", { name: "Clear" }));
    await user.click(screen.getByRole("combobox", { name: "Switch language" }));
    await user.click(screen.getByRole("option", { name: "Hebrew" }));
    expect(screen.queryByRole("dialog", { name: "Switch language?" })).toBeNull();
    expect(i18n.language).toBe("he");
  });

  it("has no WCAG A / AA violations", async () => {
    renderApp("/items/new");
    await expectNoAxeViolations(screen.getByRole("main"));
  });
});

describe("About", () => {
  it("is one sidebar row, and lists what the boilerplate includes", () => {
    renderApp("/about");
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(nav).getByRole("link", { name: "About" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("list", { name: "What is included" }).querySelectorAll("li")).toHaveLength(5);
  });
});
