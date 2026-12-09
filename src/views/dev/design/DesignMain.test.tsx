import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";

import { BLOCK_FAMILIES } from "../../../blocks/families";
import { SECTIONS } from "../../../design-system/components/sections";
import AppThemeWithLang from "../../../theme/AppThemeWithLang";
import { blocksTier } from "./blocksTier";
import DesignMain from "./DesignMain";

/*
  The gallery's dev route: it discovers `src/blocks/**\/*.gallery.tsx` and
  hands the gallery a Blocks tier after its own Base and Patterns. Written to
  hold with no block at all (a new app's) as well as with many: while no
  block has a gallery the tier is not in the menu, and a family's link lands
  on the gallery's first page. The gallery itself is
  `design-system/gallery/DesignGallery.test.tsx`.
*/

function Where() {
  return <span data-testid="where">{useLocation().pathname}</span>;
}

const mount = (entry: string) =>
  render(
    <AppThemeWithLang>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/dev/design/*" element={<DesignMain />} />
        </Routes>
        <Where />
      </MemoryRouter>
    </AppThemeWithLang>,
  );

const where = () => screen.getByTestId("where").textContent;

/** Every block's page — found as the route finds them, by the gallery files. */
const BLOCK_PAGES = Object.keys(import.meta.glob("../../../blocks/**/*.gallery.tsx")).map((path) => {
  const [family, block] = path.split("/").slice(-3, -1);
  return `blocks/${family}/${block}`;
});

/** A base component's page: where `/dev/design` lands. */
const BASE_PAGE = new RegExp(`^/dev/design/${SECTIONS[0].id}/[A-Za-z]+$`);

const follows = (first: Element, second: Element) => (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

describe("the design gallery's route", () => {
  it("finds every block by its gallery file, each in a registered family", () => {
    const families = BLOCK_FAMILIES.map((family) => family.id as string);
    for (const page of BLOCK_PAGES) expect(families).toContain(page.split("/")[1]);
  });

  it("gives the Blocks tier every block that has a gallery, and nothing else", () => {
    const tiered = blocksTier.sections.flatMap((section) => section.modules.map((entry) => `blocks/${section.id}/${entry.id}`));
    expect([...tiered].sort()).toEqual([...BLOCK_PAGES].sort());
  });

  it("shows Base, then Patterns, then Blocks — the last only once a block has a gallery", () => {
    mount("/dev/design");
    const base = screen.getByTestId("design-gallery-nav-base");
    const patterns = screen.getByTestId("design-gallery-nav-patterns");
    expect(follows(base, patterns)).toBe(true);
    const blocks = screen.queryByTestId("design-gallery-nav-blocks");
    if (BLOCK_PAGES.length === 0) expect(blocks).toBeNull();
    else expect(blocks !== null && follows(patterns, blocks)).toBe(true);
  });

  it("lands /dev/design on a base component's page", () => {
    mount("/dev/design");
    expect(where()).toMatch(BASE_PAGE);
  });

  it("lands a section's own link on its first component", () => {
    mount("/dev/design/tables");
    expect(where()).toMatch(/^\/dev\/design\/tables\/[A-Za-z]+$/);
  });

  it.each(BLOCK_FAMILIES.map((family) => family.id))(
    "lands the %s family's own link on its first block, or on the gallery's first page while it has none",
    (id) => {
      // The tier's own registry says which is first, not a block named here that the next new one would displace.
      const section = blocksTier.sections.find((candidate) => candidate.id === id);
      mount(`/dev/design/blocks/${id}/`);
      if (section === undefined) expect(where()).toMatch(BASE_PAGE);
      else expect(where()).toBe(`/dev/design/blocks/${id}/${section.modules[0].id}`);
    },
  );

  it.each(BLOCK_PAGES)("shows %s under the Blocks tier", (page) => {
    mount(`/dev/design/${page}`);
    expect(where()).toBe(`/dev/design/${page}`);
    expect(screen.getByTestId("design-gallery-preview")).toHaveAttribute("data-tier", "blocks");
    expect(screen.getByTestId("design-gallery-breadcrumbs-blocks")).toHaveTextContent("Blocks");
  });
});
