import { describe, expect, it } from "vitest";

import { articleAssetsOf, importNameOf, namesIn, usesOf, withImageImport } from "./assetImports";

/*
  The import line the MDX editor adds for an image beside an article: a name
  from the file, never one the body has bound, after the imports the body
  starts with — and what the content imports and uses, read back.
*/

describe("importNameOf", () => {
  it("names a file by its stem, in camelCase, never starting with a digit", () => {
    expect(importNameOf("hall.png", new Set())).toBe("hall");
    expect(importNameOf("club-nights_round.1.jpg", new Set())).toBe("clubNightsRound1");
    expect(importNameOf("2026-cover.webp", new Set())).toBe("image2026Cover");
    expect(importNameOf("---.png", new Set())).toBe("image");
  });

  it("numbers on past a name already taken", () => {
    expect(importNameOf("photo.png", new Set(["photo", "photo2"]))).toBe("photo3");
    expect(importNameOf("photo.png", namesIn('import photo from "./a.png"\nexport const photo2 = 1'))).toBe("photo3");
  });
});

describe("withImageImport", () => {
  it("puts the line after the body's own imports, or at its top with a blank line after", () => {
    expect(withImageImport('import a from "./a.png"\n\n## Title', "b", "b.png")).toBe('import a from "./a.png"\nimport b from "./b.png"\n\n## Title');
    expect(withImageImport("## Title", "b", "b.png")).toBe('import b from "./b.png"\n\n## Title');
    expect(withImageImport("", "b", "b.png")).toBe('import b from "./b.png"\n');
  });

  it("leaves a body that imports the file already as it is", () => {
    const body = 'import hall from "./b.png"\n\n## Title';
    expect(withImageImport(body, "other", "b.png")).toBe(body);
  });
});

describe("articleAssetsOf and usesOf", () => {
  const body = 'import photo from "./photo.png"\nimport cover from "../cover.JPG"\n\nexport const n = 3\n\n<ArticleImage src={photo} alt="The hall" />\n\n{n}';

  it("lists the images the content imports, by name and file", () => {
    expect(articleAssetsOf(body)).toEqual([
      { name: "photo", file: "./photo.png" },
      { name: "cover", file: "../cover.JPG" },
    ]);
  });

  it("counts what reads a name — never its import's path or its own definition", () => {
    expect(usesOf(body, "photo")).toBe(1);
    expect(usesOf(body, "cover")).toBe(0);
    expect(usesOf(body, "n")).toBe(1);
  });
});
