import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { expectNoAxeViolations } from "../../../../test/axe";
import ChangesStrip, { type ChangesStripProps } from "./ChangesStrip";

const words = {
  title: "Unsaved changes",
  summary: "3 rows added",
  update: { label: "Update", hint: "Save the changes into this record" },
  copy: { label: "Save as copy", hint: "Keep this record and save a new one with the changes" },
  discard: { label: "Discard" },
};

describe("ChangesStrip", () => {
  it("is a region named by its title, saying what changed, each action named by its words and described by its hint", async () => {
    render(
      <ChangesStrip
        title={words.title}
        summary={words.summary}
        update={{ ...words.update, onClick: () => {} }}
        copy={{ ...words.copy, onClick: () => {} }}
        discard={{ ...words.discard, onClick: () => {} }}
        testId="probe"
      />,
    );
    const region = screen.getByRole("region", { name: "Unsaved changes" });
    expect(screen.getByTestId("probe-summary")).toHaveTextContent("3 rows added");
    const update = screen.getByRole("button", { name: "Update" });
    expect(update).toBe(screen.getByTestId("probe-update"));
    expect(update).toHaveAccessibleDescription("Save the changes into this record");
    expect(screen.getByRole("button", { name: "Discard" })).not.toHaveAttribute("aria-describedby");
    await expectNoAxeViolations(region);
  });

  it("runs each action from the keyboard, in order", async () => {
    const user = userEvent.setup();
    const onUpdate = vi.fn();
    const onCopy = vi.fn();
    const onDiscard = vi.fn();
    render(
      <ChangesStrip
        title={words.title}
        update={{ ...words.update, onClick: onUpdate }}
        copy={{ ...words.copy, onClick: onCopy }}
        discard={{ ...words.discard, onClick: onDiscard }}
        testId="probe"
      />,
    );
    for (let i = 0; i < 3; i += 1) {
      await user.tab();
      await user.keyboard("{Enter}");
    }
    expect([onUpdate, onCopy, onDiscard].map((fn) => fn.mock.calls.length)).toEqual([1, 1, 1]);
  });

  it("leaves out the optional actions, says why in its note, and links Update somewhere when asked", () => {
    const { rerender } = render(<ChangesStrip title={words.title} note="This record is read-only." discard={{ ...words.discard, onClick: () => {} }} testId="probe" />);
    expect(screen.queryByTestId("probe-update")).toBeNull();
    expect(screen.queryByTestId("probe-copy")).toBeNull();
    expect(screen.getByTestId("probe-note")).toHaveTextContent("This record is read-only.");
    expect(screen.getAllByRole("button")).toHaveLength(1);
    rerender(
      <ChangesStrip
        title={words.title}
        update={{ label: "Open its settings", link: { href: "/records/1/settings" } }}
        discard={{ ...words.discard, onClick: () => {} }}
        testId="probe"
      />,
    );
    expect(screen.getByRole("link", { name: "Open its settings" })).toHaveAttribute("href", "/records/1/settings");
  });

  it("says a failed save as an alert", () => {
    render(<ChangesStrip title={words.title} problem="The save failed: storage is full." discard={{ ...words.discard, onClick: () => {} }} testId="probe" />);
    expect(screen.getByRole("alert")).toHaveTextContent("The save failed: storage is full.");
  });

  it("requires its title and a way out", () => {
    // @ts-expect-error: the region is named by its title
    const untitled: ChangesStripProps = { discard: { ...words.discard, onClick: () => {} }, testId: "a" };
    // @ts-expect-error: Discard is always offered
    const noWayOut: ChangesStripProps = { title: words.title, testId: "b" };
    expect([untitled, noWayOut]).toHaveLength(2);
  });
});
