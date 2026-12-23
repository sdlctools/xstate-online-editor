import { createMachine } from "xstate";
import { describe, expect, it } from "vitest";

import { differing, draftOf, firstOf, formOf, inputOf, leavesOf, readDraft, machineInputOf, trailOf, type FormField } from "./inputForm";

const role = (title: string) => ({
  title,
  type: "object",
  required: ["model", "effort"],
  additionalProperties: false,
  properties: { model: { title: "Model", type: "string", enum: ["opus", "sonnet"] }, effort: { title: "Effort", type: "string", enum: ["low", "high"] } },
});
const JOB = {
  type: "object",
  required: ["topic", "rounds", "roles"],
  additionalProperties: false,
  properties: {
    topic: { title: "Topic", type: "string", minLength: 1, default: "Maps" },
    rounds: { title: "Rounds", description: "How many times", type: "integer", minimum: 0, maximum: 5, default: 1 },
    roles: {
      title: "Roles",
      type: "object",
      required: ["planner", "writer"],
      additionalProperties: false,
      properties: { planner: role("Planner"), writer: role("Writer") },
      default: { planner: { model: "opus", effort: "high" }, writer: { model: "sonnet", effort: "low" } },
    },
  },
};
const DEFAULTS = { topic: "Maps", rounds: 1, roles: { planner: { model: "opus", effort: "high" }, writer: { model: "sonnet", effort: "low" } } };

const shape = (f: FormField): unknown => (f.kind === "group" ? { [f.label]: f.fields.map(shape) } : `${f.label}: ${f.kind}`);
/** The value a form of one property says when `typed` is in it. */
const saying = (prop: object, typed: string | boolean | string[], required = true) => {
  const form = formOf({ type: "object", ...(required ? { required: ["x"] } : {}), properties: { x: prop } });
  return readDraft(form, { ...draftOf(form, undefined), "/x": typed });
};
const kindOf = (prop: object) => formOf({ type: "object", properties: { x: prop } }).fields[0].kind;

describe("the form of an input", () => {
  it("has a field per value, an object's under its name, in the order they were written", () => {
    expect(shape(formOf(JOB))).toEqual({ "": ["Topic: text", "Rounds: number", { Roles: [{ Planner: ["Model: choice", "Effort: choice"] }, { Writer: ["Model: choice", "Effort: choice"] }] }] });
    expect(leavesOf(formOf(JOB)).map((f) => f.key)).toEqual(["/topic", "/rounds", "/roles/planner/model", "/roles/planner/effort", "/roles/writer/model", "/roles/writer/effort"]);
  });

  it("draws each kind of value its own way, and what it can't draw as JSON", () => {
    expect(kindOf({ type: "string" })).toBe("text");
    expect(kindOf({ type: "number" })).toBe("number");
    expect(kindOf({ type: "boolean" })).toBe("switch");
    expect(kindOf({ enum: [1, "two", null] })).toBe("choice");
    expect(kindOf({ type: "array", items: { type: "string" } })).toBe("list");
    expect(kindOf({ type: "array", items: { type: "string" }, default: ["a\nb"] })).toBe("json");
    expect(kindOf({ type: "array", items: { enum: ["web"] } })).toBe("choices");
    for (const prop of [{ type: "object" }, { type: "array" }, { type: "array", items: { type: "object" } }, {}, { oneOf: [{ type: "string" }] }, { type: ["string", "null"] }, { enum: [{}] }]) expect(kindOf(prop)).toBe("json");
    // Says what of it isn't checked, inside a JSON field too.
    expect(formOf({ type: "object", properties: { x: { type: "array", items: { type: "object", properties: { y: { format: "uri", type: "string" } } } } } }).fields[0].unchecked).toEqual(["format"]);
  });

  it("is labelled by the title, else a short description, else the name; the rest is said under it", () => {
    const labelled = (prop: object) => {
      const [f] = formOf({ type: "object", properties: { rounds: { type: "integer", ...prop } } }).fields;
      return [f.label, f.help];
    };
    expect(labelled({ title: "Rounds", description: "How many" })).toEqual(["Rounds", "How many"]);
    expect(labelled({ description: "How many" })).toEqual(["How many", null]);
    expect(labelled({})).toEqual(["rounds", null]);
    const long = "How many times it may search again for the gaps the checker found";
    expect(labelled({ title: long, description: "At most 5" })).toEqual(["rounds", `${long} At most 5`]);
  });

  it("starts as the defaults say: a field's own, else what an object around it has for it", () => {
    expect(firstOf(JOB)).toEqual(DEFAULTS);
    expect(firstOf({ type: "object", default: { a: 1, c: 3 }, properties: { a: { type: "integer", default: 2 }, b: { type: "integer" } } })).toEqual({ a: 2, c: 3 });
    expect(firstOf({ type: "object", properties: { a: { type: "integer" } } })).toBeUndefined();
  });

  it("says the value it was filled with, whatever its kind", () => {
    const schema = {
      type: "object",
      additionalProperties: true,
      properties: { s: { type: "string" }, n: { type: "number" }, b: { type: "boolean" }, e: { enum: [1, null] }, l: { type: "array", items: { type: "string" } }, m: { type: "array", items: { enum: ["x", 2] } }, j: { type: "array" }, "a/b~c.d": { type: "string" }, __proto__x: { type: "string" } },
    };
    const value = { s: " two  words ", n: 0, b: true, e: null, l: ["a", "b"], m: [2, "x"], j: [{ k: [] }], "a/b~c.d": "odd", more: { deep: 1 } };
    const form = formOf(schema);
    expect(readDraft(form, draftOf(form, value))).toEqual({ value, problems: {} });
  });

  it("leaves out what is blank and not required, an object all blank whole; a switch always says", () => {
    expect(saying({ type: "string" }, "", false).value).toEqual({});
    expect(saying({ type: "boolean" }, false, false).value).toEqual({ x: false });
    expect(saying({ type: "array", items: { enum: ["web"] } }, [], false).value).toEqual({});
    // Clearing a list that has a default says none, not its default.
    expect(saying({ type: "array", items: { enum: ["web"] }, default: ["web"] }, [], false).value).toEqual({ x: [] });
    expect(saying({ type: "array", items: { enum: ["web"] } }, []).value).toEqual({ x: [] });
    const nested = formOf({ type: "object", properties: { o: { type: "object", required: ["p"], properties: { p: { type: "string" } } } } });
    expect(readDraft(nested, draftOf(nested, undefined))).toEqual({ value: {}, problems: {} });
  });

  it("says each problem at its field, a JSON field's and a list's with where in it", () => {
    const form = formOf(JOB);
    const problems = (value: object) => readDraft(form, { ...draftOf(form, DEFAULTS), ...value }).problems;
    expect(problems({})).toEqual({});
    expect(problems({ "/topic": "", "/rounds": "9", "/roles/writer/model": "" })).toEqual({
      "/topic": { is: "required", at: [] },
      "/rounds": { is: "high", than: 5, at: [] },
      "/roles/writer/model": { is: "required", at: [] },
    });
    expect(problems({ "/rounds": "1.5" })["/rounds"]).toMatchObject({ is: "type", than: "integer" });
    expect(saying({ type: "array", items: { type: "string", pattern: "^a" } }, "ab\n\nb").problems).toEqual({ "/x": { is: "pattern", than: "^a", at: [1] } });
    expect(saying({ type: "object" }, "{").problems["/x"]).toMatchObject({ is: "json" });
    expect(saying({ type: "array", items: { type: "object", required: ["k"] } }, '[{"k":1},{}]').problems).toEqual({ "/x": { is: "required", at: [1, "k"] } });
    expect(trailOf(form, "/roles/writer/model")).toBe("Roles › Writer › Model");
  });

  it("keeps the keys an object lets in and doesn't name in a field of their own", () => {
    const form = formOf({ type: "object", properties: { a: { type: "integer" } }, default: { a: 1, b: 2 } });
    expect(form.fields.map((f) => f.kind)).toEqual(["number", "extra"]);
    const first = draftOf(form, firstOf(form.schema));
    expect(readDraft(form, first)).toEqual({ value: { a: 1, b: 2 }, problems: {} });
    expect(readDraft(form, { ...first, "/*": "[1]" }).problems).toEqual({ "/*": { is: "object", at: [] } });
  });

  it("draws an input that is no object as the one field it is", () => {
    const form = formOf({ type: "string", default: "x" });
    expect([form.kind, form.key]).toEqual(["text", ""]);
    expect(readDraft(form, draftOf(form, firstOf(form.schema)))).toEqual({ value: "x", problems: {} });
  });
});

describe("a machine's input", () => {
  const machine = (input?: object) => createMachine({ ...(input === undefined ? {} : { meta: { input } }) } as never);

  it("is nothing when it declares no input, as before", () => {
    expect(machineInputOf(machine(), { value: { a: 1 } })).toBeNull();
    expect(inputOf(null)).toBeUndefined();
  });

  it("is its defaults, or none when they aren't enough to start with", () => {
    expect(inputOf(machineInputOf(machine(JOB), null))).toEqual(DEFAULTS);
    const bare = machineInputOf(machine({ type: "object", required: ["a"], properties: { a: { type: "string" } } }), null)!;
    expect(bare.defaults).toBeUndefined();
    expect(inputOf(bare)).toBeUndefined();
  });

  it("is the values chosen while they fit, and says what no longer does when they are dropped", () => {
    const mine = { ...DEFAULTS, rounds: 0, roles: { ...DEFAULTS.roles, planner: { model: "sonnet", effort: "low" } } };
    const input = machineInputOf(machine(JOB), { value: mine })!;
    expect(inputOf(input)).toEqual(mine);
    expect(input.dropped).toBeNull();
    expect(differing(input.form, draftOf(input.form, mine), input.first)).toBe(3);
    const narrower = { ...JOB, properties: { ...JOB.properties, rounds: { ...JOB.properties.rounds, minimum: 1 } } };
    const later = machineInputOf(machine(narrower), { value: mine })!;
    expect(later.dropped).toEqual({ "/rounds": { is: "low", than: 1, at: [] } });
    expect(inputOf(later)).toEqual(DEFAULTS);
  });
});
