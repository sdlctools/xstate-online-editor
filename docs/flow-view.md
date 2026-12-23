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
    role?: Words,      // "Planner"
    model?: Words,     // the model it runs on, in a chip: "opus · high"
    gives?: Words,     // what comes out: "3 to 6 questions"
    progress?: Words,  // shown only while the machine is in the state: "2 of 3 ended"
  },
}
```

- A function gets the running actor's snapshot, each time the view is drawn, so it may read a child's too
  (`children.agent?.getSnapshot().context`). It must only read.
- One that throws, or gives anything but words, shows nothing; so does a part that isn't what it should be. An unknown
  `who` counts as none given.
- A state inside a step may have a `meta.flow` too: its `role`, its `model`, and its `progress` while it is active, are on its line.

```ts
planning: {
  meta: { flow: { who: "agent", role: "Planner", model: ({ context }) => context.models.planner, gives: "3 to 6 questions" } },
  invoke: { src: "agent", onDone: { target: "planReady", description: "questions" }, onError: { target: "needsYou", description: "the agent failed" } },
},
```

## What it shows when the machine doesn't say

- **The main path**: the states tagged `main`, else each state's first transition from the initial one, which draws every
  state once. A path the machine names (`meta.mainPath`, or the tags) is drawn as named: name a state or the ones inside
  it, not both, or an inner one is drawn twice, on its own card and in the outer one's. With only the inner ones named, the
  state around them has no card.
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
- The pane scrolls, as little as it must, to keep the current card in sight.
- The chip with a processor's icon is the model, and says so in its tooltip. It is no button: those are outlined.
- What has no place in the drawing (moves inside a card, transitions that stay where they are) is counted under it and
  listed by state when opened.
- Words whose event the machine takes now are a button that sends it.

## One line, or rows

The toolbar's **Wrap the main path into rows**, beside the zoom, breaks the line into rows; the address remembers it
(`?wrap=1`), as it does the view, and one line is the default. A row holds as many cards as the pane is wide enough for,
one at least, at the cards' own size (only the gaps between them give a little), and follows the pane as it is resized.

- **Every row reads the same way.** From a row's last card the path goes out at its side, back between the rows and in at
  the side of the next row's first card, its words on it: the same arrow, green once taken.
- **A way back or ahead inside a row** is drawn as in one line.
- **One between two rows** is a routed line, in a lane of its own between them. **Between rows further apart** it goes
  along the edge of the drawing, back on the left, ahead on the right. Its words say where it goes ("gaps, a round left,
  to searching"), and on the edge its other end says where it comes from. A line, rather than a mark on each card,
  because a loop is then still seen as a loop; the name, because its other end may be out of sight. One that several
  steps share is drawn once for each row it leaves.
- **Zoom**: the rows fit the pane at the scale they are drawn at, so zooming in makes them shorter, never wider than the
  pane. **Fit** shrinks the rows as they are at 100%.

`flow/flowLayout.ts` places it all, the one line being its one-row case; its test holds it to no line over a card,
another line or words, for every width and every pair of arrows.
