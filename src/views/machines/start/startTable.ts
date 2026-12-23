/**
 * **Objects of a like shape, as a table**: `roles: { planner: { model, effort }, writer: { model, effort } }` is a row per
 * object and a column per field, each column named once. Read off the form's fields (`startForm.ts`), whatever the
 * machine: which objects make rows, and the columns they share. Plain data; `StartForm.tsx` draws it.
 */
import type { FieldKind, FormField } from "./startForm";

export type StartTable = { rows: FormField[]; columns: { name: string; label: string }[] };

/** What fits a cell. */
const CELLS: readonly FieldKind[] = ["choice", "choices", "number", "text", "switch"];
/** More columns than this are read better one object under another. */
const COLUMNS_MAX = 6;

/**
 * The objects among `fields` that make a table, `null` when fewer than two do: every one of each object's own fields fits
 * a cell, and a field of the same name has the same label in all (a column has one name). An object may lack a column's
 * field; one that would share no column with those before it is not theirs.
 */
export function tableOf(fields: readonly FormField[]): StartTable | null {
  const rows: FormField[] = [];
  const columns = new Map<string, string>();
  for (const f of fields) {
    if (f.kind !== "group" || f.fields.length === 0 || !f.fields.every((x) => CELLS.includes(x.kind))) continue;
    const known = f.fields.filter((x) => columns.has(x.name));
    if (rows.length > 0 && known.length === 0) continue;
    if (known.some((x) => columns.get(x.name) !== x.label)) continue;
    if (columns.size + f.fields.length - known.length > COLUMNS_MAX) continue;
    rows.push(f);
    for (const x of f.fields) columns.set(x.name, x.label);
  }
  return rows.length < 2 ? null : { rows, columns: [...columns].map(([name, label]) => ({ name, label })) };
}
