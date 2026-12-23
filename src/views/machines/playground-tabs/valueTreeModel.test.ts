import { createActor, createMachine } from "xstate";
import { describe, expect, it } from "vitest";

import { branchOf, changeOf, childBefore, childPath, keysOf, leafOf, needsQuotes, same, TRIM_AT, trimmed } from "./valueTreeModel";

describe("a value as a tree", () => {
  it("opens objects and lists, in their order, a Map and a Set too; the rest are plain values", () => {
    expect(branchOf({ b: 1, a: 2 })).toEqual({ kind: "object", entries: [["b", 1], ["a", 2]] });
    expect(branchOf(["x"])).toEqual({ kind: "list", entries: [["0", "x"]] });
    expect(branchOf(new Map([[1, "x"]]))).toEqual({ kind: "object", entries: [["1", "x"]] });
    expect(branchOf(new Set(["x"]))).toEqual({ kind: "list", entries: [["0", "x"]] });
    for (const plain of [null, undefined, "", 0, true, new Date(0), new Error("no"), () => 1]) expect(branchOf(plain)).toBeNull();
  });

  it("says a plain value's kind and words, what JSON has no words for too", () => {
    expect([null, undefined, 1.5, 3n, false, "x"].map((v) => leafOf(v))).toEqual([
      { kind: "null", text: "null" },
      { kind: "undefined", text: "undefined" },
      { kind: "number", text: "1.5" },
      { kind: "number", text: "3n" },
      { kind: "boolean", text: "false" },
      { kind: "text", text: "x" },
    ]);
    const actor = createActor(createMachine({}), { id: "helper" });
    expect(branchOf(actor)).toBeNull();
    expect([actor, new Date(0), new Date(NaN), new Error("no"), function pick() {}].map((v) => leafOf(v).text)).toEqual(["actor helper", "1970-01-01T00:00:00.000Z", "Invalid Date", "Error: no", "ƒ pick"]);
  });

  it("quotes a text that reads as something else", () => {
    expect(["3", "-1.5", "null", "true", " x"].map(needsQuotes)).toEqual([true, true, true, true, true]);
    expect(["", "x", "3 items", "2026-12-23", `${"long ".repeat(20)}\n`].map(needsQuotes)).toEqual([false, false, false, false, false]);
  });

  it("trims a long text, by its characters or its lines, never for the sake of a few, nor in half a character", () => {
    const long = "x".repeat(500);
    expect(trimmed(long)).toEqual({ shown: "x".repeat(TRIM_AT), more: 500 - TRIM_AT });
    expect(trimmed("x".repeat(TRIM_AT + 15)).more).toBe(0);
    expect(trimmed("a\nb\nc\nd\ne\nf")).toEqual({ shown: "a\nb\nc\nd", more: 4 });
    expect(trimmed("a\nb\nc\nd\n")).toEqual({ shown: "a\nb\nc\nd\n", more: 0 });
    expect(trimmed(`${"x".repeat(TRIM_AT - 1)}😀${long}`).shown).toBe("x".repeat(TRIM_AT - 1));
  });

  it("names a closed object's first keys, and counts the others", () => {
    const of = (n: number) => keysOf(branchOf(Object.fromEntries("abcdefgh".slice(0, n).split("").map((k) => [k, 1])))!);
    expect(of(3)).toEqual({ shown: ["a", "b", "c"], more: 0 });
    expect(of(5)).toEqual({ shown: ["a", "b", "c", "d", "e"], more: 0 });
    expect(of(8)).toEqual({ shown: ["a", "b", "c", "d"], more: 4 });
  });

  it("gives each place a path of its own", () => {
    expect(childPath(childPath("", "a"), "b")).not.toBe(childPath("", "a/b"));
  });
});

describe("what an event changed", () => {
  const change = (before: unknown, now: unknown) => changeOf({ value: before }, now);

  it("is a value that is another, or new; one that says the same is not, though it was made anew", () => {
    expect(change(1, 1)).toEqual({ own: null, inside: false });
    expect(change([{ a: 1 }], [{ a: 1 }])).toEqual({ own: null, inside: false });
    expect(change(1, "1").own).toBe("changed");
    expect(change(null, { a: 1 })).toEqual({ own: "changed", inside: false });
    expect(change([], {}).own).toBe("changed");
    expect(changeOf("new", 1).own).toBe("new");
    expect(changeOf(undefined, 1).own).toBeNull();
  });

  it("is inside what holds it, and of the holder itself when it lost some", () => {
    expect(change([1], [1, 2])).toEqual({ own: null, inside: true });
    expect(change([1, 2], [1])).toEqual({ own: "changed", inside: false });
    expect(change([1, 2], [3])).toEqual({ own: "changed", inside: true });
  });

  it("is told of each key: what it was, new, or nothing inside a value that is new itself", () => {
    const now = branchOf({ a: 1, b: 2 })!;
    expect(childBefore({ value: { a: 0 } }, now, "a")).toEqual({ value: 0 });
    expect(childBefore({ value: { a: 0 } }, now, "b")).toBe("new");
    expect(childBefore({ value: null }, now, "a")).toBeUndefined();
    expect(childBefore("new", now, "a")).toBeUndefined();
  });

  it("ends for values that hold themselves", () => {
    const loop = (n: number) => {
      const it: Record<string, unknown> = { n };
      it.self = it;
      return it;
    };
    expect(same(loop(1), loop(1))).toBe(false);
    expect(same(loop(1), loop(2))).toBe(false);
  });
});
