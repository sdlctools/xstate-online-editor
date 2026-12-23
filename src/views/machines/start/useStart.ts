import { useRef, useState } from "react";
import type { AnyStateMachine } from "xstate";

import { readStart, storeStart } from "../runtime-v2/storage";
import { differing, draftOf, inputOf, readDraft, startOf, trailOf, type Draft, type FieldProblem, type Start } from "./startForm";

/** The form as the page holds it, whichever place draws it (the sidebar, its rail's popover). */
type Held = {
  /** The project's place and path. */
  project: string;
  start: Start;
  draft: Draft;
  /** The fields edited since the run started: their problems are said at once, the others' once a start was tried. */
  touched: ReadonlySet<string>;
  tried: boolean;
  open: boolean;
  /** The values dropped because they no longer fit, by the name of what is wrong; until it is closed. */
  dropped: { name: string; problem: FieldProblem }[];
};

/** The form as the run was started: the values chosen, else the machine's defaults. */
const runningDraft = (start: Start): Draft => (start.chosen === null ? start.first : draftOf(start.form, start.chosen.value));
const keysIn = (problems: Record<string, unknown>) => Object.keys(problems);

/**
 * **Start with…, held for the page**: what the open project's machine says its input is (`startForm.ts`), the values
 * typed, and those chosen, remembered per project (`runtime-v2/storage.ts`).
 *
 * - `load` is asked for each machine the page is about to run, and gives the input to start it with: the project's
 *   remembered values while they fit the machine's schema, else its defaults, else (they aren't enough, or it declares
 *   no input) none. Values that no longer fit are forgotten, and `form.dropped` says which.
 * - What is typed and not started with yet stays while the same project's schema does, so an edit elsewhere in its code
 *   loses nothing.
 * - `onStart` is given the input of a run to start again: `form.submit`'s values, or `form.useDefaults`' none chosen.
 */
export function useStart(onStart: (input: unknown) => void) {
  const [held, setHeld] = useState<Held | null>(null);
  // Beside the storage, which may be unavailable; and what `load` compares with, called from an effect.
  const kept = useRef(new Map<string, { value: unknown } | null>());
  const latest = useRef<Held | null>(null);
  const hold = (next: Held | null) => {
    latest.current = next;
    setHeld(next);
  };
  const remember = (project: string, values: { value: unknown } | null) => {
    kept.current.set(project, values);
    storeStart(project, values);
  };

  /** `movedFrom`: the project's place and path before, when it moved while open; its values go with it. */
  const load = (project: string, machine: AnyStateMachine, movedFrom: string | null = null): unknown => {
    const before = latest.current;
    if (movedFrom !== null) {
      remember(project, kept.current.get(movedFrom) ?? readStart(movedFrom));
      remember(movedFrom, null);
    }
    const start = startOf(machine, kept.current.get(project) ?? readStart(project));
    if (start === null) {
      hold(null);
      return undefined;
    }
    if (start.dropped !== null) remember(project, null);
    const same = before !== null && before.project === (movedFrom ?? project);
    const sameSchema = same && JSON.stringify(before.start.form.schema) === JSON.stringify(start.form.schema);
    const dropped = start.dropped === null ? (same ? before.dropped : []) : Object.entries(start.dropped).map(([key, problem]) => ({ name: trailOf(start.form, key), problem }));
    hold(
      sameSchema && start.dropped === null
        ? { ...before, project, start }
        : { project, start, draft: runningDraft(start), touched: new Set(), tried: false, open: same && before.open, dropped },
    );
    return inputOf(start);
  };

  if (held === null) return { load, form: null };

  const { project, start, draft, touched, tried, open, dropped } = held;
  const { value, problems } = readDraft(start.form, draft);
  const running = runningDraft(start);
  const begin = (chosen: Start["chosen"], next: Draft) => {
    remember(project, chosen);
    const started = { ...start, chosen, dropped: null };
    hold({ ...held, start: started, draft: next, touched: new Set(), tried: false, open: false, dropped: [] });
    onStart(inputOf(started));
  };
  return {
    load,
    form: {
      start,
      draft,
      open,
      dropped,
      /** The problems to show now. */
      problems: Object.fromEntries(Object.entries(problems).filter(([key]) => tried || touched.has(key))),
      wrong: keysIn(problems).length,
      tried,
      /** How many of the run's values differ from the machine's defaults. */
      chosen: start.chosen === null ? 0 : differing(start.form, running, start.first),
      /** Something typed isn't in the run yet. */
      edited: differing(start.form, draft, running) > 0,
      /** The machine's defaults can start it: a required field has none otherwise. */
      hasDefaults: start.defaults !== undefined,
      set: (key: string, typed: Draft[string]) => hold({ ...held, draft: { ...draft, [key]: typed }, touched: new Set([...touched, key]) }),
      setOpen: (next: boolean) => hold({ ...held, open: next }),
      dismiss: () => hold({ ...held, dropped: [] }),
      /** Starts the run again with what is typed; `false`, and every problem said, when something is wrong. */
      submit: (): boolean => {
        if (keysIn(problems).length > 0) {
          hold({ ...held, tried: true });
          return false;
        }
        // Just what the defaults say is no choice: the machine's defaults may change, and are then followed.
        const own = start.defaults !== undefined && differing(start.form, draft, start.first) === 0;
        begin(own ? null : { value }, draft);
        return true;
      },
      /** The machine's own defaults back, the values chosen forgotten, and the run started again. */
      useDefaults: () => begin(null, start.first),
    },
  };
}

export type StartFormApi = NonNullable<ReturnType<typeof useStart>["form"]>;
