import type { ReactNode } from "react";

import type { SectionId } from "../components/sections";

/** One variation of a component, as the gallery shows it. */
export type GalleryDemo = {
  /** The variation's name — "Default", "Destructive", "Dense", … */
  name: string;
  render: () => ReactNode;
};

/**
 * **What a `*.gallery.tsx` default-exports**: the section it
 * belongs to, the component's title, and its demos — one per variation. The
 * gallery discovers every such file by itself (`discover.ts`); a component
 * adds one beside its `Foo.tsx` and needs no registration anywhere.
 *
 * `S` is the tier's registry of sections: a base component's is
 * the default, `SectionId`; a pattern's `GalleryModule<PatternSectionId>`; a
 * block's `GalleryModule<BlockFamilyId>`.
 */
export type GalleryModule<S extends string = SectionId> = {
  section: S;
  /**
   * Its category within the section — one of the section's `groups` in its
   * registry (`forms`: `text`, `numbers`, …) — for a section whose list grows
   * long. The gallery's menu lists the section's categories, each with its
   * components; the page's address stays `<section>/<component>`. Absent (and
   * in a section with no categories), the component is listed under the
   * section itself.
   */
  group?: string;
  title: string;
  demos: readonly GalleryDemo[];
};

/**
 * A component's gallery module as discovered: its `id` is the
 * folder it sits in — `TableFrame` for `tables/TableFrame/TableFrame.gallery.tsx` —
 * and the last segment of its page (`/dev/design/tables/TableFrame`).
 */
export type GalleryEntry = GalleryModule<string> & { id: string };

/** A category of a section, as its registry lists it (`{ id: "text", title: "Text" }`). */
export type GalleryGroup = { id: string; title: string };

/**
 * A section in a tier's registry: its id and title, and — optionally — the
 * categories its components are listed under, in order.
 */
export type GallerySectionEntry = { id: string; title: string; groups?: readonly GalleryGroup[] };

/**
 * A section as the gallery shows it: its title, its components' modules, and
 * — where its components name categories — the categories, in order, each
 * named by at least one of them.
 */
export type GallerySection = { id: string; title: string; modules: GalleryEntry[]; groups?: GalleryGroup[] };

/**
 * **A tier of the hierarchy, as the gallery's menu groups it** —
 * Base, Patterns, Blocks (`docs/design/README.md`). `id` is the first
 * segment of its sections' pages (`patterns/tables`); the base tier's is
 * `""`, so its pages stay `/dev/design/<section>`.
 */
export type GalleryTier = { id: string; title: string; sections: GallerySection[] };
