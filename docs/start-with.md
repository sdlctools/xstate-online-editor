# Start with…: a machine's input, chosen in the simulator

A machine that says what its **input** is gets a form for it in the controls, under its state: **Start with…**
(`src/views/machines/start/`). Its values become the machine's `input` when the run starts again. A machine that says
nothing looks and starts as it always did, with no input. This page is the one home of what is read and what it does.

## What a machine says

As agentic-state's machines do (its *The machine format*, "What the input and the events carry"), so one machine works in
both: its root's **`meta.input`**, a JSON Schema literal, the one declaration its TypeScript type is derived from
(agentic-state's `schema.ts`, copied into the project).

```ts
export const inputSchema = {
  type: "object", required: ["topic", "extraRounds", "roles"], additionalProperties: false,
  properties: {
    topic: { title: "Topic", type: "string", minLength: 1, default: "Tools for drawing state machines" },
    extraRounds: { title: "Extra rounds", type: "integer", minimum: 0, maximum: 5, default: 1 },
    roles: { title: "Roles", type: "object", /* planner: { model, effort }, … */ default: suggestedRoles },
  },
} as const satisfies Schema;
export type JobInput = FromSchema<typeof inputSchema>;
// createMachine({ meta: { input: inputSchema }, context: ({ input }) => … })
```

**The subset** is `schema.ts`'s: `type` (one), `enum`, `properties`, `required`, `additionalProperties` (true or false),
`items`, `minItems`, `maxItems`, `uniqueItems`, `minLength`, `maxLength`, `pattern`, `minimum`, `maximum`; `title`,
`description` and `default` say how it is drawn. A keyword outside it is named at its field as not checked here.

| The schema | The field |
| --- | --- |
| `enum`; an array of `enum` | A select; a select of several |
| A string; a number, an integer; a boolean | A text; a number with its limits; a switch |
| An array of strings | A text, one a line |
| An object with `properties` | A group under its name, its choices and numbers side by side |
| Anything else (an object with no `properties`, a list of objects, no `type`) | JSON, checked too |
| The keys an object lets in and doesn't name | A JSON object, *Other values*, with `additionalProperties: true` or when its default has some |

- **Label**: the `title`, else a short `description`, else the name; what doesn't fit is said under the field.
- **First value**: the field's own `default`, else what the `default` of an object around it has for it. So the
  suggestions of a group are best written **once, on the group**: agentic-state draws a group inside the input as one JSON
  field, and fills it from that same `default` only.
- **Left out here**: `meta.events` (an event's payload stays the controls' JSON field), `meta.access`, and `x-record`'s
  pickers (a Browser record, a credential, a file: the studio has none, so the field is a text or a number).

## What it does

- **It starts with the defaults** when they are enough to start with, else with no input, and the line under *Start
  with…* says which, or how many values are yours.
- **Start again with these** checks every value first; a wrong one is said at its field and nothing starts. It restarts
  the run: the form says so over the button, with how many events that loses.
- **Back and Reset keep the values. Start with the defaults** brings the machine's own back, forgets yours, and
  restarts.
- **Remembered per project** (`localStorage`, `xstate-online-editor.runtime-v2.start`, by place and path), through a reload,
  and through a move made while the project is open. When the machine's schema changes so that they no longer fit, they are
  dropped, and a notice says which didn't fit.
- A snapshot restored is as it was saved: the values are the next start's.
