# The Flow view, and what a machine may say for it

The Graph tab's **Flow** (`?tab=graph&view=flow`, `src/views/machines/flow/`) shows a machine to understand at a glance:
who works in each step, what comes out, where it waits for a person, when it goes back, and where the run is now. The
Statechart stays the place for every detail. This page is the one home of `meta.flow`'s shape.

## What a machine may say

Everything here is read, never required, and changes nothing in how the machine runs.

| Where | What | Shown as |
| --- | --- | --- |
| The root's `meta.mainPath` | The main path's states, as the Linear view reads it (`linear/linearModel.ts`) | The line of cards |
| A transition's `description` (XState's own) | "approved", "gaps, a round left" | The arrow's words, as written |
| A state's `description` (XState's own) | A sentence about it | Small text on its card: four lines, the rest in its tooltip |
| A state's `meta.flow` | Below | Its card |

```ts
type Words = string | ((snapshot: { context; children }) => string | null);

meta: {
  flow: {
    who: "agent" | "agents" | "person" | "script" | "job" | "timer",
    role?: Words,      // "Planner · opus"
    gives?: Words,     // what comes out: "3 to 6 questions"
    progress?: Words,  // shown only while the machine is in the state: "2 of 3 ended"
  },
}
```

- A function gets the running actor's snapshot, each time the view is drawn, so it may read a child's too
  (`children.agent?.getSnapshot().context`). It must only read.
- One that throws, or gives anything but words, shows nothing; so does a part that isn't what it should be. An unknown
  `who` counts as none given.
- A state inside a step may have a `meta.flow` too: its `role`, and its `progress` while it is active, are on its line.

```ts
planning: {
  meta: { flow: { who: "agent", role: ({ context }) => `Planner · ${context.models.planner}`, gives: "3 to 6 questions" } },
  invoke: { src: "agent", onDone: { target: "planReady", description: "questions" }, onError: { target: "needsYou", description: "the agent failed" } },
},
```

## What it shows when the machine doesn't say

- **The main path**: the states tagged `main`, else each state's first transition from the initial one.
- **Who works there**: a state that invokes *runs* it, and says what; one with events of its own *waits for an event*;
  one with only an `after` is a *timer*; one with only an `always` *passes through*; then *in parallel*, *has steps
  inside*, *end*, and *stays here* when nothing leads out. Never a guess that an actor is an agent or a script.
- **An arrow's words**: its event and guard made readable (`flow/flowWords.ts`). `EVENTS.EXTERNAL.APPROVE` is
  "approve"; a result with a guard is its guard ("approved"), the last of a guarded list "otherwise"; an event with a
  guard is both ("next, if some condition"). An arrow's tooltip has it as the Statechart writes it.

## How to read it

- Going back runs under the line, skipping ahead over it; steps going to the same one in the same words share an arrow.
- States off the path are below, with what leads to them in words; a letter marks the cards they are reached from, red
  when an actor's failure leads there. A transition from any state is said once.
- The current card is framed, washed and says "Now"; one the machine was in has a check. The arrows it really took are
  green and thicker, a loop's too: XState's own record of them (`session.taken`), so a state it only passed through
  counts.
- What has no place in the drawing (moves inside a card, transitions that stay where they are) is counted under it and
  listed by state when opened.
- Words whose event the machine takes now are a button that sends it.
