import { describe, expect, it } from "vitest";

import { formOf } from "./inputForm";
import { tableOf } from "./inputTable";

const text = { type: "string" };
const of = (properties: Record<string, object>) => {
  const table = tableOf(formOf({ type: "object", properties }).fields);
  return table === null ? null : { rows: table.rows.map((r) => r.name), columns: table.columns.map((c) => c.label) };
};
const obj = (properties: Record<string, object>) => ({ type: "object", properties });

describe("objects of a like shape as a table", () => {
  it("are a row each, their fields the columns, one that lacks some of them too; the rest are left out", () => {
    const role = obj({ model: { title: "Model", enum: ["a"] }, wait: { type: "number", title: "Wait" } });
    expect(of({ topic: text, planner: role, writer: role, checker: obj({ model: { title: "Model", enum: ["b"] }, web: { type: "boolean" } }), other: obj({ note: text }) })).toEqual({
      rows: ["planner", "writer", "checker"],
      columns: ["Model", "Wait", "web"],
    });
  });

  it("are none of one object, nor of any with what no cell holds, nor where a column would have two names", () => {
    expect(of({ a: obj({ x: text }) })).toBeNull();
    expect(of({ a: obj({ x: text, y: { type: "object" } }), b: obj({ x: text, y: { type: "object" } }) })).toBeNull();
    expect(of({ a: obj({ x: { ...text, title: "One" } }), b: obj({ x: { ...text, title: "Two" } }) })).toBeNull();
    const wide = obj(Object.fromEntries("abcdefg".split("").map((k) => [k, text])));
    expect(of({ a: wide, b: wide })).toBeNull();
  });
});
