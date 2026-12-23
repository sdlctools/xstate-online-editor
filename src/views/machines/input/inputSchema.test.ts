import { createMachine } from "xstate";
import { describe, expect, it } from "vitest";

import { check, inputSchemaOf, uncheckedIn } from "./inputSchema";

/** Each problem as `path: is than`. */
const wrong = (schema: Record<string, unknown>, value: unknown) => check(schema, value).map((p) => `${p.path.join(".")}: ${p.is}${p.than === undefined ? "" : ` ${p.than}`}`);

describe("a machine's input schema", () => {
  it("is its root's meta.input when that says something, as agentic-state reads it", () => {
    const of = (meta: unknown) => inputSchemaOf(createMachine({ meta } as never));
    expect(of({ input: { type: "object" } })).toEqual({ type: "object" });
    for (const meta of [undefined, {}, { input: {} }, { input: "text" }, { input: [1] }, { input: null }]) expect(of(meta)).toBeNull();
  });

  it("is checked at every place, each problem at its own", () => {
    const schema = {
      type: "object",
      required: ["topic", "roles"],
      additionalProperties: false,
      properties: { topic: { type: "string", minLength: 1 }, rounds: { type: "integer", minimum: 0, maximum: 5 }, roles: { type: "object", required: ["model"], properties: { model: { enum: ["opus", "sonnet"] } } } },
    };
    expect(wrong(schema, { topic: "x", rounds: 0, roles: { model: "opus", more: 1 } })).toEqual([]);
    expect(wrong(schema, { topic: "", rounds: 6, roles: { model: "gpt" }, extra: 1 })).toEqual(["topic: short 1", "rounds: high 5", "roles.model: choice opus, sonnet", "extra: unknown"]);
    expect(wrong(schema, { rounds: 1.5, roles: {} })).toEqual(["topic: required", "rounds: type integer", "roles.model: required"]);
    expect(wrong(schema, [])).toEqual([": type object"]);
    expect(wrong(schema, undefined)).toEqual([": type object"]);
  });

  it("checks every keyword of the subset", () => {
    expect(wrong({ type: "array", items: { type: "string", pattern: "^a" }, minItems: 1, maxItems: 2 }, ["ab", "b"])).toEqual(["1: pattern ^a"]);
    expect(wrong({ type: "array", minItems: 1 }, [])).toEqual([": few 1"]);
    expect(wrong({ type: "array", maxItems: 1 }, [1, 2])).toEqual([": many 1"]);
    expect(wrong({ type: "array", uniqueItems: true }, [{ a: 1 }, { a: 1 }])).toEqual([": twice"]);
    // Characters, not UTF-16 units.
    expect(wrong({ type: "string", maxLength: 2 }, "👍👍")).toEqual([]);
    expect(wrong({ type: "string", maxLength: 1 }, "👍👍")).toEqual([": long 1"]);
    expect(wrong({ type: "number", minimum: 0.5 }, 0.4)).toEqual([": low 0.5"]);
    expect(wrong({ type: "number" }, NaN)).toEqual([": type number"]);
    expect(wrong({ type: "boolean" }, "true")).toEqual([": type boolean"]);
    expect(wrong({ type: "null" }, null)).toEqual([]);
    expect(wrong({ enum: [1, null] }, null)).toEqual([]);
    // A pattern matches anywhere, as JSON Schema's does.
    expect(wrong({ type: "string", pattern: "b" }, "abc")).toEqual([]);
  });

  it("names what it doesn't check rather than passing over it, a keyword that isn't well written too", () => {
    expect(uncheckedIn({ type: "string", title: "T", default: "x", "x-record": "browser", "x-order": [], format: "uri", const: 1 })).toEqual(["format", "const"]);
    expect(uncheckedIn({ type: ["string", "null"], pattern: "(", enum: [{}], additionalProperties: { type: "string" } })).toEqual(["type", "pattern", "enum", "additionalProperties"]);
    // And none of those makes the check throw.
    expect(check({ type: ["string", "null"], pattern: "(", required: "a", properties: 3, items: null }, { a: "x" })).toEqual([]);
  });
});
