import { editorComponentOf } from "../views/blog/mdxEditorComponents";

/**
 * **A component's settings, as a form** — the MDX editor's Components and
 * Images dialogs, so a writer can set what a component takes without
 * knowing its props: each component's props described by the app
 * (`views/blog/mdxEditorComponents.ts`, `settings`), its markup read into
 * values (`elementOf`) and written back from them (`writeElement`). The
 * markup stays the one source: the form shows what the code says, and a
 * change in the form rewrites the code — a prop the form does not know
 * (`src={photo}`) kept as it was written.
 */

type FieldBase = {
  /** The prop. */
  prop: string;
  /** The field's label. */
  label: string;
  /** What it does, under the field. */
  help?: string;
};

/** One prop as a field: words, a number, on or off, or one of a few. */
export type SettingField =
  /** `keepEmpty`: an empty value is written (`alt=""` — a decorative image), not left out. */
  | (FieldBase & { kind: "text"; placeholder?: string; keepEmpty?: boolean })
  /** A size as a slider: `<n><unit>` (`60%`, `50vh`); `none` is the component's own — the prop is left out there. */
  | (FieldBase & { kind: "slider"; min: number; max: number; step: number; unit: "%" | "vh"; none: number })
  | (FieldBase & { kind: "number"; placeholder?: string })
  /** `on` is the component's own default — the prop is written only when it differs. */
  | (FieldBase & { kind: "switch"; on: boolean })
  /** `""` (none chosen) leaves the prop out — the component's default. */
  /** `switched`: the values a bare prop / `{true}` and `{false}` read as — a choice that was once a switch. */
  | (FieldBase & { kind: "choice"; options: readonly { value: string; label: string }[]; none: string; switched?: { on: string; off: string } });

/** What the form holds: each prop's value — a string, or a switch's state; absent, the component's default. */
export type SettingValues = Readonly<Record<string, string | boolean | undefined>>;

/** A component's form, from the app's registry (`views/blog/mdxEditorComponents.ts`) — none for a component it does not list. */
export const settingsOf = (component: string): readonly SettingField[] | undefined => editorComponentOf(component)?.settings;

/** One prop as written: its name, and its value — a string, an expression's source, or a bare prop (true). */
export type Attribute = { prop: string; value: { string: string } | { expression: string } | { bare: true } };

/** A component's markup, read: its name and its props in order — `undefined` for anything but one self-closing element. */
export const elementOf = (code: string): { component: string; attributes: Attribute[] } | undefined => {
  const element = /^\s*<([A-Z][\w]*)((?:\s+[A-Za-z_$][\w$]*(?:=(?:"[^"]*"|\{(?:[^{}]|\{[^{}]*\})*\}))?)*)\s*\/>\s*$/.exec(code);
  if (element === null) return undefined;
  const attributes: Attribute[] = [];
  for (const match of element[2].matchAll(/([A-Za-z_$][\w$]*)(?:=(?:"([^"]*)"|\{((?:[^{}]|\{[^{}]*\})*)\}))?/g)) {
    const [, prop, text, expression] = match;
    attributes.push({ prop, value: text !== undefined ? { string: text } : expression !== undefined ? { expression: expression.trim() } : { bare: true } });
  }
  return { component: element[1], attributes };
};

/** The form's values from an element's props — a string as written, `{false}` / `{true}` / a bare prop as a switch, `{"…"}` and `{3}` as their text. */
export const valuesOf = (attributes: readonly Attribute[], fields: readonly SettingField[]): SettingValues => {
  const values: Record<string, string | boolean> = {};
  for (const field of fields) {
    const attribute = attributes.find((candidate) => candidate.prop === field.prop);
    if (attribute === undefined) continue;
    const { value } = attribute;
    if (field.kind === "choice" && field.switched !== undefined && ("bare" in value || ("expression" in value && (value.expression === "true" || value.expression === "false")))) {
      values[field.prop] = "bare" in value || value.expression === "true" ? field.switched.on : field.switched.off;
    } else if ("bare" in value) values[field.prop] = true;
    else if ("string" in value) values[field.prop] = field.kind === "switch" ? value.string !== "false" : value.string;
    else if (value.expression === "true" || value.expression === "false") values[field.prop] = value.expression === "true";
    else if (/^-?\d+$/.test(value.expression)) values[field.prop] = value.expression;
    else {
      try {
        const parsed: unknown = JSON.parse(value.expression);
        if (typeof parsed === "string") values[field.prop] = parsed;
      } catch {
        // An expression the form cannot show — kept in the code, left out of the form.
      }
    }
  }
  return values;
};

/** One field's value as markup — `undefined` to leave the prop out (empty, or the component's default). */
const attributeOf = (field: SettingField, value: string | boolean | undefined): string | undefined => {
  if (field.kind === "switch") {
    if (typeof value !== "boolean" || value === field.on) return undefined;
    return value ? field.prop : `${field.prop}={false}`;
  }
  if (field.kind === "slider") {
    const number = typeof value === "string" ? Number.parseFloat(value) : Number.NaN;
    return Number.isNaN(number) || number === field.none ? undefined : `${field.prop}="${number}${field.unit}"`;
  }
  // A number as an expression, so the component gets a number — `count={3}`.
  if (field.kind === "number" && typeof value === "string" && /^-?\d+(?:\.\d+)?$/.test(value.trim())) return `${field.prop}={${value.trim()}}`;
  if (field.kind === "text" && field.keepEmpty === true && typeof value === "string" && value.trim() === "") return `${field.prop}=""`;
  if (typeof value !== "string" || value.trim() === "") return undefined;
  // A string with a double quote in it cannot be an attribute's quoted text: it is written as a string expression.
  return value.includes('"') ? `${field.prop}={${JSON.stringify(value)}}` : `${field.prop}="${value}"`;
};

/**
 * The element written again from the form: the props the form does not
 * know first, as they were written, then the form's in its order — each
 * left out where it is empty or the component's default.
 */
export const writeElement = (component: string, attributes: readonly Attribute[], fields: readonly SettingField[], values: SettingValues): string => {
  const known = new Set(fields.map((field) => field.prop));
  const kept = attributes
    .filter((attribute) => !known.has(attribute.prop))
    .map(({ prop, value }) => ("bare" in value ? prop : "string" in value ? `${prop}="${value.string}"` : `${prop}={${value.expression}}`));
  const set = fields.map((field) => attributeOf(field, values[field.prop])).filter((attribute): attribute is string => attribute !== undefined);
  return `<${component}${[...kept, ...set].map((attribute) => ` ${attribute}`).join("")} />`;
};

/**
 * Every `<name … />` in the body — where it starts and ends, and its
 * markup — read past quotes and braces, so a `>` inside an attribute's
 * text (`caption={"a > b"}`) does not end it. Only self-closing elements.
 */
export const elementsIn = (body: string, name: string): { start: number; end: number; code: string }[] => {
  const found: { start: number; end: number; code: string }[] = [];
  const opening = new RegExp(`<${name}(?=[\\s/>])`, "g");
  for (const match of body.matchAll(opening)) {
    let depth = 0;
    let quote: string | undefined;
    for (let index = match.index + match[0].length; index < body.length; index += 1) {
      const char = body[index];
      if (quote !== undefined) {
        if (char === "\\") index += 1;
        else if (char === quote) quote = undefined;
      } else if (char === '"' || char === "'") quote = char;
      else if (char === "{") depth += 1;
      else if (char === "}") depth -= 1;
      else if (depth === 0 && char === ">") {
        if (body[index - 1] === "/") found.push({ start: match.index, end: index + 1, code: body.slice(match.index, index + 1) });
        break;
      }
    }
  }
  return found;
};
