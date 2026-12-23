/**
 * **The form of a machine's input** (`inputSchema.ts`), as data: its fields, what they start as, and the value they say.
 *
 * | the schema | the field |
 * | --- | --- |
 * | `enum` | `choice`: a select |
 * | `string`; `integer`, `number`; `boolean` | `text`; `number`; `switch` |
 * | an array of `enum`; of strings | `choices`: a select of several; `list`: a text, one a line |
 * | an object with `properties` | `group`: its own fields under its name |
 * | anything else (an object without `properties`, an array of objects, no `type`…) | `json`: the value as JSON |
 * | the keys an object lets in and doesn't name (`additionalProperties: true`, or its default has some) | `extra`: a JSON object |
 *
 * agentic-state's own form (its `userapp/src/views/shared/schemaForm.ts`) draws the same but for an object with
 * `properties`, a JSON field there. The rules shared with it: an empty field that isn't required is left out, a switch
 * always says true or false.
 *
 * **What a field starts as**: its own `default`, else what the `default` of an object around it has for it: a machine
 * may write its suggestions once, on the outer object, where agentic-state's JSON field takes them whole.
 */
import { check, choicesOf, inputSchemaOf, isObj, propertiesOf, requiredOf, uncheckedIn, type InputSchema, type Obj, type Path, type Problem } from "./inputSchema";
import type { AnyStateMachine } from "xstate";

export type FieldKind = "choice" | "choices" | "text" | "number" | "switch" | "list" | "group" | "json" | "extra";

export type FormField = {
  /** Its path as one word (a JSON Pointer; an `extra`'s is its object's, then `/*`): its place in the draft and the errors. */
  key: string;
  path: Path;
  name: string;
  kind: FieldKind;
  required: boolean;
  /** Its `title`, else its `description` when that is as short as a label, else its name. */
  label: string;
  /** What its label leaves unsaid: its `description`, or a title too long for a label. */
  help: string | null;
  schema: InputSchema;
  options: (string | number | boolean | null)[];
  fields: FormField[];
  /** Its schema's keywords this form doesn't check. */
  unchecked: string[];
};

/** What is typed: a text (a choice's value and a JSON field's as JSON), a switch's side, a select's several. */
export type Draft = Readonly<Record<string, string | boolean | readonly string[]>>;
/** A field's problem: the schema's, or a text that isn't JSON (or not an object). `at`: where inside the field. */
export type FieldProblem = Omit<Problem, "path" | "is"> & { is: Problem["is"] | "json" | "object"; at: Path };

/** A label longer than this is cut short by a field's outline. */
const LABEL_MAX = 44;
/** Objects inside objects are drawn this deep, then edited as JSON. */
const DEPTH_MAX = 4;

const keyOf = (path: Path) => path.map((p) => `/${String(p).replace(/~/g, "~0").replace(/\//g, "~1")}`).join("");
const said = (value: unknown) => (typeof value === "string" && value.trim() !== "" ? value.trim() : null);

function kindOf(schema: InputSchema, first: unknown, depth: number): FieldKind {
  if (choicesOf(schema) !== null) return "choice";
  switch (schema.type) {
    case "string":
      return "text";
    case "integer":
    case "number":
      return "number";
    case "boolean":
      return "switch";
    case "array": {
      const items = isObj(schema.items) ? schema.items : {};
      if (choicesOf(items) !== null) return "choices";
      // A default with a line break in one of its texts can't be shown one a line.
      return items.type === "string" && !(Array.isArray(first) && first.some((x) => String(x).includes("\n"))) ? "list" : "json";
    }
    case "object":
      return propertiesOf(schema).length > 0 && depth < DEPTH_MAX ? "group" : "json";
    default:
      return "json";
  }
}

/** What a schema's value starts as: its `default` over what the one around it has for it, objects joined. */
export function firstOf(schema: InputSchema, around?: unknown): unknown {
  const own = schema.default;
  if (schema.type !== "object" || propertiesOf(schema).length === 0) return own !== undefined ? own : around;
  const base = { ...(isObj(around) ? around : {}), ...(isObj(own) ? own : {}) };
  const out: Obj = { ...base };
  for (const [name, prop] of propertiesOf(schema)) {
    const value = firstOf(prop, base[name]);
    if (value !== undefined) out[name] = value;
  }
  return Object.keys(out).length > 0 || isObj(own) || isObj(around) ? out : undefined;
}

function fieldOf(schema: InputSchema, path: Path, required: boolean, first: unknown): FormField {
  const kind = kindOf(schema, first, path.length);
  const name = path.length === 0 ? "" : String(path[path.length - 1]);
  const [title, description] = [said(schema.title), said(schema.description)];
  const words = title ?? description;
  // A switch's label wraps, beside it.
  const fits = words !== null && (words.length <= LABEL_MAX || kind === "switch");
  const help = [fits ? null : words, title !== null ? description : null].filter((x) => x !== null).join(" ");
  const named = new Set(propertiesOf(schema).map(([n]) => n));
  const more = schema.additionalProperties !== false && (schema.additionalProperties === true || (isObj(first) && Object.keys(first).some((n) => !named.has(n))));
  const field = { key: keyOf(path), path, name, kind, required, label: fits ? words : name, help: help === "" ? null : help, schema, unchecked: uncheckedIn(schema) };
  const items = isObj(schema.items) ? schema.items : {};
  return {
    ...field,
    unchecked: kind === "choices" || kind === "list" ? [...new Set([...field.unchecked, ...uncheckedIn(items)])] : kind === "json" ? uncheckedDeep(schema) : field.unchecked,
    options: kind === "choice" ? choicesOf(schema)! : kind === "choices" ? choicesOf(items)! : [],
    fields:
      kind !== "group"
        ? []
        : [
            ...propertiesOf(schema).map(([n, prop]) => fieldOf(prop, [...path, n], requiredOf(schema).includes(n), isObj(first) ? first[n] : undefined)),
            ...(more ? [{ ...field, key: `${field.key}/*`, kind: "extra" as const, required: false, label: "", help: null, options: [], fields: [], unchecked: [] }] : []),
          ],
  };
}

/** The unchecked keywords of a schema and of all those inside it. */
function uncheckedDeep(schema: InputSchema, depth = 0): string[] {
  if (depth > 8) return [];
  const inner = [...propertiesOf(schema).map(([, prop]) => prop), ...(isObj(schema.items) ? [schema.items] : [])];
  return [...new Set([...uncheckedIn(schema), ...inner.flatMap((s) => uncheckedDeep(s, depth + 1))])];
}

/** The whole input as one field: a group whose fields are the form's, or (a schema that is no object's) that one field. */
export const formOf = (schema: InputSchema): FormField => fieldOf(schema, [], true, firstOf(schema));

/** Every field that holds a value: groups opened. */
export const leavesOf = (field: FormField): FormField[] => (field.kind === "group" ? field.fields.flatMap(leavesOf) : [field]);

const undeclared = (field: FormField, value: unknown): Obj => {
  const named = new Set(propertiesOf(field.schema).map(([n]) => n));
  return isObj(value) ? Object.fromEntries(Object.entries(value).filter(([n]) => !named.has(n))) : {};
};
const at = (value: unknown, path: Path): unknown => path.reduce<unknown>((v, p) => (isObj(v) ? v[p] : undefined), value);
const pretty = (value: unknown) => JSON.stringify(value, null, 2) ?? "";

/** The form filled from a value: what it hasn't, empty. */
export function draftOf(form: FormField, value: unknown): Draft {
  return Object.fromEntries(
    leavesOf(form).map((f) => {
      const v = at(value, f.path);
      switch (f.kind) {
        case "switch":
          return [f.key, v === true];
        case "choice":
          return [f.key, v === undefined ? "" : JSON.stringify(v)];
        case "choices":
          return [f.key, Array.isArray(v) ? v.map((x) => JSON.stringify(x)) : []];
        case "list":
          return [f.key, Array.isArray(v) ? v.join("\n") : ""];
        case "extra": {
          const extra = undeclared(f, v);
          return [f.key, Object.keys(extra).length === 0 ? "" : pretty(extra)];
        }
        case "json":
          return [f.key, v === undefined ? "" : pretty(v)];
        default:
          return [f.key, v === undefined ? "" : String(v)];
      }
    }),
  );
}

const textIn = (draft: Draft, f: FormField) => String(draft[f.key] ?? "").trim();
/** Nothing is said in it: an object that isn't required, all of whose fields are blank, is left out. */
const isBlank = (f: FormField, draft: Draft): boolean =>
  f.kind === "group" ? f.fields.every((x) => isBlank(x, draft)) : f.kind === "switch" ? draft[f.key] !== true && f.schema.default !== true : f.kind === "choices" ? ((draft[f.key] as readonly string[] | undefined) ?? []).length === 0 : textIn(draft, f) === "";

const NOTHING = Symbol("left out");

/** The value a form says, and each wrong field's first problem (none: a run can start with it). */
export function readDraft(form: FormField, draft: Draft): { value: unknown; problems: Record<string, FieldProblem> } {
  const problems: Record<string, FieldProblem> = {};
  const parse = (f: FormField, text: string): unknown => {
    try {
      return JSON.parse(text);
    } catch {
      problems[f.key] = { is: "json", at: [] };
      return NOTHING;
    }
  };
  const read = (f: FormField): unknown => {
    const text = textIn(draft, f);
    switch (f.kind) {
      case "group": {
        if (!f.required && isBlank(f, draft)) return NOTHING;
        const out: Obj = {};
        for (const child of f.fields) {
          const value = read(child);
          if (value === NOTHING) continue;
          if (child.kind !== "extra") Object.defineProperty(out, child.name, { value, enumerable: true, writable: true, configurable: true });
          else if (isObj(value)) Object.assign(out, value);
          else problems[child.key] = { is: "object", at: [] };
        }
        return out;
      }
      case "switch":
        return draft[f.key] === true;
      case "choices":
      case "list": {
        const items = f.kind === "choices" ? ((draft[f.key] as readonly string[] | undefined) ?? []).map((x) => JSON.parse(x) as unknown) : text.split("\n").map((line) => line.trim()).filter((line) => line !== "");
        // None picked is a list of none where one is wanted, or where leaving it out would bring its default back.
        return items.length > 0 || f.required || f.schema.default !== undefined ? items : NOTHING;
      }
      default:
        if (text === "") return NOTHING;
        if (f.kind === "text") return String(draft[f.key]);
        if (f.kind === "number") {
          if (Number.isFinite(Number(text))) return Number(text);
          problems[f.key] = { is: "type", than: String(f.schema.type), at: [] };
          return NOTHING;
        }
        return parse(f, text);
    }
  };
  const read1 = read(form);
  const value = read1 === NOTHING ? undefined : read1;
  for (const { path, ...problem } of check(form.schema, value)) {
    const f = fieldAt(form, path);
    problems[f.key] ??= { ...problem, at: path.slice(f.path.length) };
  }
  return { value, problems };
}

/** The deepest field a problem's path is in: an undeclared key's, its object's JSON field for them when it has one. */
function fieldAt(form: FormField, path: Path): FormField {
  const child = form.fields.find((f) => f.kind !== "extra" && f.name === String(path[form.path.length]) && path.length > form.path.length);
  if (child !== undefined) return fieldAt(child, path);
  return (path.length > form.path.length ? form.fields.find((f) => f.kind === "extra") : undefined) ?? form;
}

/** How many fields differ between two drafts. */
export const differing = (form: FormField, a: Draft, b: Draft): number => leavesOf(form).filter((f) => JSON.stringify(a[f.key]) !== JSON.stringify(b[f.key])).length;

/** A field's name with its groups' ("Roles › Planner › Model"), for a problem told away from it. */
export function trailOf(form: FormField, key: string): string {
  const walk = (f: FormField, names: string[]): string[] | null => {
    const here = f.path.length === 0 ? names : [...names, f.kind === "extra" ? "…" : f.label];
    if (f.key === key) return here;
    for (const child of f.fields) {
      const found = walk(child, child.kind === "extra" ? names : here);
      if (found !== null) return found;
    }
    return null;
  };
  return (walk(form, []) ?? []).join(" › ");
}

/** A machine's input: its form, its own defaults, and the values chosen before when they still fit it. */
export type MachineInput = {
  form: FormField;
  /** The form as the machine's defaults fill it. */
  first: Draft;
  /** The input they make: `undefined` when they aren't enough to start with (a required field has none), so none is given. */
  defaults: unknown;
  /** The values the reader chose, `null` for the machine's defaults. */
  chosen: { value: unknown } | null;
  /** What no longer fits in the values chosen before, which are dropped; `null` when nothing was. */
  dropped: Record<string, FieldProblem> | null;
};

/** `null`: the machine says nothing of its input, and starts with none. `chosen`: the values remembered for it. */
export function machineInputOf(machine: AnyStateMachine, chosen: { value: unknown } | null): MachineInput | null {
  const schema = inputSchemaOf(machine);
  if (schema === null) return null;
  const form = formOf(schema);
  const first = draftOf(form, firstOf(schema));
  const own = readDraft(form, first);
  const wrong: Record<string, FieldProblem> = {};
  if (chosen !== null) for (const { path, ...problem } of check(schema, chosen.value)) {
    const f = fieldAt(form, path);
    wrong[f.key] ??= { ...problem, at: path.slice(f.path.length) };
  }
  const drop = Object.keys(wrong).length > 0;
  return {
    form,
    first,
    defaults: Object.keys(own.problems).length === 0 ? own.value : undefined,
    chosen: drop ? null : chosen,
    dropped: drop ? wrong : null,
  };
}

/** The input a run of it starts with. */
export const inputOf = (input: MachineInput | null): unknown => (input === null ? undefined : input.chosen !== null ? input.chosen.value : input.defaults);
