import { describe, expect, it } from "vitest";

import { descriptionOf, metaDiffers, metaFromText, metaText, newMeta, originOf, titleOf, withTitle } from "./projectMeta";

describe("project.json", () => {
  it("is read as its JSON object, written back as it was — keys the studio doesn't know kept", () => {
    const text = '{\n  "title": "Mine",\n  "origin": "examples/basics/starter",\n  "tags": [\n    "a"\n  ]\n}\n';
    const meta = metaFromText(text);
    expect(meta).toEqual({ title: "Mine", origin: "examples/basics/starter", tags: ["a"] });
    expect(metaText(meta)).toBe(text);
    expect(metaText(withTitle(meta, "Renamed"))).toBe(text.replace('"Mine"', '"Renamed"'));
    for (const bad of ["not json", "[1]", "3", "null"]) expect(metaFromText(bad), bad).toEqual({});
  });

  it("titles a project: { en, he } as it is, a string the same in every language, else the folder's name", () => {
    expect(titleOf({ title: { en: "A", he: "א" } }, "x/a")).toEqual({ en: "A", he: "א" });
    expect(titleOf({ title: "Mine" }, "x/a")).toEqual({ en: "Mine", he: "Mine" });
    expect(titleOf({ title: { he: "רק" } }, "team/starter")).toEqual({ en: "starter", he: "starter" });
    expect(titleOf({}, "team/starter")).toEqual({ en: "starter", he: "starter" });
    expect(descriptionOf({ description: "first" })).toEqual({ en: "first" });
  });

  it("says the example a clone came from, by its path among the examples", () => {
    expect(newMeta("Starter (yours)", "basics/starter")).toEqual({ title: "Starter (yours)", origin: "examples/basics/starter" });
    expect(originOf(newMeta("T", "basics/starter"))).toBe("basics/starter");
    expect(originOf({ origin: "elsewhere/x" })).toBeUndefined();
    expect(originOf({ origin: "examples/" })).toBeUndefined();
    expect(newMeta("T")).toEqual({ title: "T" });
    expect(metaDiffers({ title: "a" }, { title: "a" })).toBe(false);
    expect(metaDiffers({ title: "a" }, { title: "b" })).toBe(true);
  });
});
