/**
 * **What a machine says its input is**: a JSON Schema literal in its root's `meta.input`, as agentic-state's machines
 * write it (its *The machine format*, "What the input and the events carry"), so one machine works in both. Read here,
 * and a value checked against it before a run starts with it.
 *
 * The subset is agentic-state's `schema.ts` (`Schema`): `type` (one), `enum`, an object's `properties`, `required` and
 * `additionalProperties` (true or false), an array's `items`, `minItems`, `maxItems` and `uniqueItems`, a text's
 * `minLength`, `maxLength` and `pattern`, a number's `minimum` and `maximum`; `title`, `description` and `default` say
 * how it is drawn. A keyword outside it is **not checked, and said so** ({@link uncheckedIn}), never passed over
 * silently: agentic-state's server, which reads all of JSON Schema, may still refuse the value.
 *
 * Plain data in, plain data out; the schema is the machine's own object, so nothing about its shape is taken on trust.
 */
import type { AnyStateMachine } from "xstate";

export type InputSchema = Readonly<Record<string, unknown>>;
export type Path = readonly (string | number)[];

/** The first thing wrong at a place in a value; `than` the limit it breaks. */
export type Problem = {
  path: Path;
  is: "required" | "type" | "choice" | "unknown" | "low" | "high" | "short" | "long" | "pattern" | "few" | "many" | "twice";
  than?: number | string;
};

export type Obj = Record<string, unknown>;
export const isObj = (value: unknown): value is Obj => typeof value === "object" && value !== null && !Array.isArray(value);

/** The machine's input schema, `null` when it declares none (as agentic-state reads it: an object that says something). */
export function inputSchemaOf(machine: AnyStateMachine): InputSchema | null {
  const input = (machine.root.meta as { input?: unknown } | undefined)?.input;
  return isObj(input) && Object.keys(input).length > 0 ? input : null;
}

export const propertiesOf = (schema: InputSchema): [string, InputSchema][] =>
  isObj(schema.properties) ? Object.entries(schema.properties).map(([name, prop]) => [name, isObj(prop) ? prop : {}]) : [];
export const requiredOf = (schema: InputSchema): string[] => (Array.isArray(schema.required) ? schema.required.filter((name) => typeof name === "string") : []);
/** An `enum` of plain values, or `null`. */
export const choicesOf = (schema: InputSchema): (string | number | boolean | null)[] | null =>
  Array.isArray(schema.enum) && schema.enum.length > 0 && schema.enum.every((v) => v === null || ["string", "number", "boolean"].includes(typeof v)) ? schema.enum : null;

const TYPES = ["object", "array", "string", "integer", "number", "boolean", "null"];
const isCount = (value: unknown) => typeof value === "number" && Number.isFinite(value);
const isFlag = (value: unknown) => typeof value === "boolean";
/** The keywords checked here, each with what it must be to be. */
const CHECKED: Record<string, (value: unknown) => boolean> = {
  type: (v) => typeof v === "string" && TYPES.includes(v),
  enum: (v) => choicesOf({ enum: v }) !== null,
  properties: isObj,
  required: Array.isArray,
  additionalProperties: isFlag,
  items: isObj,
  minItems: isCount,
  maxItems: isCount,
  uniqueItems: isFlag,
  minLength: isCount,
  maxLength: isCount,
  pattern: (v) => typeof v === "string" && regexOf(v) !== null,
  minimum: isCount,
  maximum: isCount,
};
/** Keywords that say nothing a value could break; and any `x-…`, ours or another's. */
const ANNOTATIONS = new Set(["title", "description", "default", "examples", "$schema", "$id", "$comment", "deprecated", "readOnly", "writeOnly"]);

/** The keywords of one schema (not of those inside it) that are not checked here. */
export const uncheckedIn = (schema: InputSchema): string[] =>
  Object.keys(schema).filter((key) => !ANNOTATIONS.has(key) && !key.startsWith("x-") && !(Object.hasOwn(CHECKED, key) && CHECKED[key](schema[key])));

/** A pattern as JSON Schema reads it (ECMA-262, matching anywhere), `null` when it isn't one. */
function regexOf(pattern: string): RegExp | null {
  for (const flags of ["u", ""]) {
    try {
      return new RegExp(pattern, flags);
    } catch {
      // Not under these flags.
    }
  }
  return null;
}

const typeHolds = (type: unknown, value: unknown): boolean => {
  switch (type) {
    case "object":
      return isObj(value);
    case "array":
      return Array.isArray(value);
    case "integer":
      return Number.isInteger(value);
    case "number":
      return Number.isFinite(value);
    case "null":
      return value === null;
    case "string":
    case "boolean":
      return typeof value === type;
    default:
      return true;
  }
};

/** Every problem of a value, the first at each place. */
export function check(schema: InputSchema, value: unknown, path: Path = []): Problem[] {
  const ok = (key: string) => Object.hasOwn(schema, key) && CHECKED[key](schema[key]);
  const limit = (key: string) => (ok(key) ? (schema[key] as number) : null);
  const one = (is: Problem["is"], than?: number | string): Problem[] => [{ path, is, ...(than === undefined ? {} : { than }) }];

  if (ok("type") && !typeHolds(schema.type, value)) return one("type", schema.type as string);
  const choices = choicesOf(schema);
  if (choices !== null && !choices.includes(value as string)) return one("choice", choices.map(String).join(", "));

  if (typeof value === "string") {
    // Characters, not UTF-16 units.
    const length = [...value].length;
    const [min, max] = [limit("minLength"), limit("maxLength")];
    if (min !== null && length < min) return one("short", min);
    if (max !== null && length > max) return one("long", max);
    if (ok("pattern") && !regexOf(schema.pattern as string)!.test(value)) return one("pattern", schema.pattern as string);
  }
  if (typeof value === "number") {
    const [min, max] = [limit("minimum"), limit("maximum")];
    if (min !== null && value < min) return one("low", min);
    if (max !== null && value > max) return one("high", max);
  }
  if (Array.isArray(value)) {
    const [min, max] = [limit("minItems"), limit("maxItems")];
    if (min !== null && value.length < min) return one("few", min);
    if (max !== null && value.length > max) return one("many", max);
    if (schema.uniqueItems === true && new Set(value.map((v) => JSON.stringify(v))).size < value.length) return one("twice");
    return ok("items") ? value.flatMap((item, i) => check(schema.items as InputSchema, item, [...path, i])) : [];
  }
  if (isObj(value)) {
    const properties = propertiesOf(schema);
    const named = new Set(properties.map(([name]) => name));
    return [
      ...requiredOf(schema)
        .filter((name) => !Object.hasOwn(value, name))
        .map((name): Problem => ({ path: [...path, name], is: "required" })),
      ...properties.filter(([name]) => Object.hasOwn(value, name)).flatMap(([name, prop]) => check(prop, value[name], [...path, name])),
      ...(schema.additionalProperties === false
        ? Object.keys(value)
            .filter((name) => !named.has(name))
            .map((name): Problem => ({ path: [...path, name], is: "unknown" }))
        : []),
    ];
  }
  return [];
}
