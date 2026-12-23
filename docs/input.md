# Input: what a machine is given when it starts, chosen in the simulator

A machine that says what its **input** is gets a tab for it, right after Code: **Input** (`?tab=input`,
`src/views/machines/input/`). Its values become the machine's `input` when the run starts again. A machine that says
nothing has no such tab (its address opens Code, as an unknown tab's does) and starts as it always did, with no input.
What a machine remembers while it runs is its context, on the **Context** tab (`playground-tabs/ContextTab.tsx`). This page
is the one home of what is read and what it does.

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
| `enum`; an array of `enum` | A select; a select of several, "none" while none is picked |
| A string; a number, an integer; a boolean | A text; a number with its limits; a switch |
| An array of strings | A text, one a line |
| An object with `properties` | A group under its name |
| Two or more objects of a like shape side by side (`roles.planner`, `roles.writer`), each of up to six plain fields | One table: a row each, a column per field, its name once |
| Anything else (an object with no `properties`, a list of objects, no `type`) | JSON, checked too |
| The keys an object lets in and doesn't name | A JSON object, *Other values*, with `additionalProperties: true` or when its default has some |

**An empty field is no value**, as in agentic-state's form: one that isn't required is left out, a required one "needs a
value". So an empty text can't be given, and a required text whose default is `""` counts as having none: the machine
starts with no input until it is given one. Leave it out of `required` when it may be empty.

The plain values come first, then the groups, each in the order written. Where the pane is too narrow for a table's columns
its objects stand one under another.

- **Label**: the `title`, else a short `description`, else the name; what doesn't fit is said under the field.
- **First value**: the field's own `default`, else what the `default` of an object around it has for it. So the
  suggestions of a group are best written **once, on the group**: agentic-state draws a group inside the input as one JSON
  field, and fills it from that same `default` only.
- **Left out here**: `meta.events` (an event's payload stays the controls' JSON field), `meta.access`, and `x-record`'s
  pickers (a Browser record, a credential, a file: the studio has none, so the field is a text or a number).

## What it does

- **It starts with the defaults** when they are enough to start with, else with no input, and a line at the tab's
  top says which, or how many values are yours. While some are, the tab has a **dot**, said in words too.
- **Start again with this input** checks every value first; a wrong one is said at its field and nothing starts. It restarts
  the run: the line beside the buttons, which stay in sight, says so, with how many events that loses. The tab stays open
  and says there that the run started, its fields as the run has them (JSON laid out, `02` as `2`); the controls beside it
  show the run.
- **Typed and not started with** is unsaved work: a reload, a closed tab and a change of language ask first. It is kept while
  another tab is open, and not when another project or a folder's page is.
- **Back and Reset keep the values. Start with the machine's defaults** brings the machine's own back, forgets yours, and
  restarts.
- **Remembered per project** (`localStorage`, `xstate-online-editor.runtime-v2.input`, by place and path), through a reload,
  and through a move made while the project is open. When the machine's schema changes so that they no longer fit, they are
  dropped: a notice says so on any tab, the tab gets a warning sign, and in it is which didn't fit.
- A snapshot restored is as it was saved: the values are the next start's.
