import { describe, expect, it } from "vitest";

import { elementOf, elementsIn, settingsOf, valuesOf, writeElement, type SettingField } from "./componentSettings";

/*
  The MDX editor's component forms: a self-closing element's JSX attributes
  read into a form's values and written back, a prop the form does not know
  kept as it was written, each field's default left out.
*/

const FIELDS: readonly SettingField[] = [
  { prop: "alt", kind: "text", keepEmpty: true, label: "Alt" },
  { prop: "caption", kind: "text", label: "Caption" },
  { prop: "count", kind: "number", label: "Count" },
  { prop: "width", kind: "slider", label: "Width", min: 10, max: 100, step: 5, unit: "%", none: 100 },
  { prop: "rounded", kind: "switch", on: false, label: "Rounded" },
  { prop: "lazy", kind: "switch", on: true, label: "Lazy" },
  { prop: "align", kind: "choice", label: "Align", none: "Middle", options: [{ value: "start", label: "Start" }] },
  { prop: "comments", kind: "choice", label: "Comments", none: "Inline", options: [{ value: "bottom", label: "Bottom" }, { value: "hidden", label: "Hidden" }], switched: { on: "bottom", off: "hidden" } },
];

describe("elementOf", () => {
  it("reads one self-closing element: its name and its attributes in order — strings, expressions, bare props", () => {
    expect(elementOf('<ArticleImage src={photo} alt="The hall" rounded count={3} caption={"a > b"} />')).toEqual({
      component: "ArticleImage",
      attributes: [
        { prop: "src", value: { expression: "photo" } },
        { prop: "alt", value: { string: "The hall" } },
        { prop: "rounded", value: { bare: true } },
        { prop: "count", value: { expression: "3" } },
        { prop: "caption", value: { expression: '"a > b"' } },
      ],
    });
  });

  it("reads nothing but one self-closing element", () => {
    expect(elementOf("<EmbedRow>\n\nx\n\n</EmbedRow>")).toBeUndefined();
    expect(elementOf("<A /><B />")).toBeUndefined();
    expect(elementOf('<ArticleImage alt="half typed')).toBeUndefined();
    expect(elementOf("<lower />")).toBeUndefined();
  });
});

describe("valuesOf and writeElement", () => {
  const read = (code: string) => {
    const element = elementOf(code)!;
    return { element, values: valuesOf(element.attributes, FIELDS) };
  };

  it("reads each field's value — a string as written, a switch from a bare prop or {false}, a number, a string expression", () => {
    expect(read('<X alt="" caption={"Say \\"hi\\""} count={3} width="60%" rounded lazy={false} align="start" />').values).toEqual({
      alt: "",
      caption: 'Say "hi"',
      count: "3",
      width: "60%",
      rounded: true,
      lazy: false,
      align: "start",
    });
  });

  it("reads a choice that was a switch — bare or {true} as its on value, {false} as its off", () => {
    expect(read("<X comments />").values.comments).toBe("bottom");
    expect(read("<X comments={true} />").values.comments).toBe("bottom");
    expect(read("<X comments={false} />").values.comments).toBe("hidden");
    expect(read('<X comments="hidden" />').values.comments).toBe("hidden");
  });

  it("writes the unknown props first, as written, then the form's in its order, each default left out", () => {
    const { element } = read('<X src={photo} alt="A" />');
    expect(writeElement("X", element.attributes, FIELDS, { alt: "B", caption: "", count: "4", width: "100%", rounded: true, lazy: true, align: "", comments: "bottom" })).toBe(
      '<X src={photo} alt="B" count={4} rounded comments="bottom" />',
    );
    expect(writeElement("X", [], FIELDS, { lazy: false, width: "60%" })).toBe('<X width="60%" lazy={false} />');
  });

  it("keeps an empty alt (a decorative image) and writes a string with a quote as an expression", () => {
    expect(writeElement("X", [], FIELDS, { alt: "", caption: 'Say "hi"' })).toBe('<X alt="" caption={"Say \\"hi\\""} />');
  });

  it("round-trips: what it writes reads back as the same values", () => {
    const values = { alt: "A", count: "2", width: "50%", rounded: true, lazy: false, align: "start" };
    const written = writeElement("X", [], FIELDS, values);
    expect(read(written).values).toEqual(values);
  });
});

describe("elementsIn", () => {
  it("finds every <name … /> — where it starts and ends — past a > inside quotes or braces, and no open element", () => {
    const body = '## T\n\n<NavCards folder="a" />\n\nText <NavCards caption={"x > y"} /> more.\n\n<NavCardsOther />\n\n<NavCards>\n</NavCards>\n';
    const found = elementsIn(body, "NavCards");
    expect(found.map((element) => element.code)).toEqual(['<NavCards folder="a" />', '<NavCards caption={"x > y"} />']);
    for (const element of found) expect(body.slice(element.start, element.end)).toBe(element.code);
  });
});

describe("settingsOf", () => {
  it("reads a component's form from the app's registry — none for a component it does not list", () => {
    expect(settingsOf("ArticleImage")?.map((field) => field.prop)).toContain("alt");
    expect(settingsOf("NoSuchThing")).toBeUndefined();
  });
});
