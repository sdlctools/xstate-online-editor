import { describe, expect, it } from "vitest";

import { componentLabelOf, componentsIn, elementAt, imageLabelOf, insertedBlock, startAtCaret, withoutElement, withoutImport } from "./contentElements";

/*
  The MDX editor's Components and Images sections: the content's elements
  listed, labelled and chosen by where they start, the content without one
  of them — and the import only it read — and a new one put in at the caret.
*/

const BODY = [
  'import hall from "./hall.png"',
  'import photo from "./photo.png"',
  "",
  "## Latest",
  "",
  '<NavCards folder="guides" />',
  "",
  '<ArticleImage src={photo} alt="The hall" />',
  "",
  "Inline <RecentArticles count={2} /> here.",
  "",
  "<RecentArticles />",
  "",
].join("\n");

describe("componentsIn", () => {
  it("lists the registry's components in the order they appear, but no image", () => {
    expect(componentsIn(BODY).map((element) => element.component)).toEqual(["NavCards", "RecentArticles", "RecentArticles"]);
    const [cards] = componentsIn(BODY);
    expect(BODY.slice(cards.start, cards.end)).toBe(cards.code);
  });
});

describe("the list's words", () => {
  it("name a component and its first prop with a value", () => {
    expect(componentsIn(BODY).map((element) => componentLabelOf(element.code))).toEqual([
      { component: "NavCards", reads: "folder=guides" },
      { component: "RecentArticles", reads: "count=2" },
      { component: "RecentArticles", reads: undefined },
    ]);
    expect(componentLabelOf("<Half typed")).toEqual({ component: "Half" });
  });

  it("name an image by its alt text and its file, a decorative one as such", () => {
    const files = new Map([["photo", "./photo.png"]]);
    expect(imageLabelOf('<ArticleImage src={photo} alt="The hall" />', files)).toEqual({ alt: "The hall", file: "./photo.png", src: "photo" });
    expect(imageLabelOf('<ArticleImage src={photo} alt="" />', files).alt).toBe("Decorative");
  });
});

describe("choosing an element by where it starts", () => {
  const elements = [
    { start: 10, end: 20 },
    { start: 40, end: 50 },
  ];

  it("opens on the one the caret is in, else the first, else Add", () => {
    expect(startAtCaret(elements, 45)).toBe(40);
    expect(startAtCaret(elements, 30)).toBe(10);
    expect(startAtCaret([], 3)).toBeNull();
  });

  it("keeps a removed one's place: the next after it, else the last", () => {
    expect(elementAt(elements, 40)).toBe(elements[1]);
    expect(elementAt(elements, 25)).toBe(elements[1]);
    expect(elementAt(elements, 60)).toBe(elements[1]);
    expect(elementAt(elements, null)).toBeUndefined();
    expect(elementAt([], 10)).toBeUndefined();
  });
});

describe("withoutElement", () => {
  it("takes a block and its blank line, so none doubles", () => {
    const [cards] = componentsIn(BODY);
    expect(withoutElement(BODY, cards.start, cards.end)).toBe(BODY.replace('<NavCards folder="guides" />\n\n', ""));
  });

  it("cuts an element inside a line out of it alone", () => {
    const inline = componentsIn(BODY)[1];
    expect(withoutElement(BODY, inline.start, inline.end)).toContain("\nInline  here.\n");
  });

  it("takes the last block off the end, the content ending on one newline", () => {
    const last = componentsIn(BODY)[2];
    expect(withoutElement(BODY, last.start, last.end).endsWith("<RecentArticles count={2} /> here.\n")).toBe(true);
    expect(withoutElement("<RecentArticles />\n", 0, 18)).toBe("");
  });

  it("takes the import only it read, and keeps one something else reads", () => {
    const body = 'import photo from "./photo.png"\n\n<ArticleImage src={photo} alt="A" />\n\n<ArticleImage src={photo} alt="B" />\n';
    const first = body.indexOf("<ArticleImage");
    const once = withoutElement(body, first, body.indexOf("/>", first) + 2, "photo");
    expect(once).toBe('import photo from "./photo.png"\n\n<ArticleImage src={photo} alt="B" />\n');
    const second = once.indexOf("<ArticleImage");
    expect(withoutElement(once, second, once.indexOf("/>", second) + 2, "photo")).toBe("");
  });
});

describe("withoutImport", () => {
  it("takes one import line, keeping the others and one blank line", () => {
    expect(withoutImport(BODY, "photo").startsWith('import hall from "./hall.png"\n\n## Latest')).toBe(true);
    expect(withoutImport('import photo from "./photo.png"\n\n## T', "photo")).toBe("## T");
    expect(withoutImport("## T", "photo")).toBe("## T");
  });
});

describe("insertedBlock", () => {
  it("puts the code after the caret's line, a blank line either side, saying where it starts", () => {
    expect(insertedBlock("## A\n\nOne line.\n\n## B\n", 8, "<X />")).toEqual({ body: "## A\n\nOne line.\n\n<X />\n\n## B\n", start: 17 });
    expect(insertedBlock("", 0, "<X />")).toEqual({ body: "<X />\n", start: 0 });
    expect(insertedBlock("## A", 99, "<X />").body).toBe("## A\n\n<X />\n");
  });
});
