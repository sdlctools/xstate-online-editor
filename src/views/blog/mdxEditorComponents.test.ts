import { describe, expect, it } from "vitest";

import { compileMdx } from "../../mdxEditor/compileMdx";
import { elementOf, valuesOf, writeElement } from "../../mdxEditor/componentSettings";
import { mdxComponents, MDX_EMBEDS } from "./mdxComponents";
import { DESCRIBED_EMBEDS, editorComponentOf, IMAGE_COMPONENT, MDX_EDITOR_COMPONENTS } from "./mdxEditorComponents";

/*
  The MDX editor's component registry against the Blog's own map: one entry
  per embed, in its order, none stale — so an embed added to `MDX_EMBEDS` is
  offered by the editor, and a description left behind by a removed one
  fails here — and every snippet a markup the compiler takes, naming its own
  component, its form reading it back.
*/

const LABELS = { code: "Code", table: "Table", task: { done: "Done", open: "Open" }, diagram: { diagram: "Diagram", source: "Source", error: "Error" } };
const NO_IMPORTS = { keyOf: () => undefined, load: async () => "" };

describe("the MDX editor's component registry", () => {
  it("has one entry per embed, in MDX_EMBEDS's order, each a component of the Blog's map", () => {
    expect(MDX_EDITOR_COMPONENTS.map((component) => component.name)).toEqual(MDX_EMBEDS.map((embed) => embed.name));
    const map = mdxComponents(LABELS);
    for (const { name } of MDX_EDITOR_COMPONENTS) expect(map[name as keyof typeof map], name).toBeDefined();
  });

  it("describes no embed the Blog has not got, and every one it has", () => {
    expect([...DESCRIBED_EMBEDS].sort()).toEqual(MDX_EMBEDS.map((embed) => embed.name).sort());
  });

  it("gives each a label, a summary and settings with one field per prop", () => {
    for (const component of MDX_EDITOR_COMPONENTS) {
      expect(component.label.trim(), component.name).not.toBe("");
      expect(component.summary.trim(), component.name).not.toBe("");
      const props = component.settings.map((field) => field.prop);
      expect(new Set(props).size, component.name).toBe(props.length);
    }
    expect(editorComponentOf(IMAGE_COMPONENT)?.viaImages).toBe(true);
  });

  it("inserts a snippet the compiler takes, naming its own component, its form reading it back unchanged", async () => {
    for (const component of MDX_EDITOR_COMPONENTS) {
      const snippet = component.snippet();
      expect(await compileMdx(snippet, NO_IMPORTS), component.name).toMatchObject({ ok: true });
      expect(new RegExp(`^<${component.name}[\\s/>]`).test(snippet), component.name).toBe(true);
      const element = elementOf(snippet);
      if (element === undefined) continue;
      // Written back from what the form reads, a snippet is itself.
      expect(writeElement(element.component, element.attributes, component.settings, valuesOf(element.attributes, component.settings)), component.name).toBe(snippet);
    }
  });
});
