import { useRef, useState } from "react";
import type { AnyStateMachine } from "xstate";

import { readInput, storeInput } from "../runtime-v2/storage";
import { differing, draftOf, inputOf, machineInputOf, readDraft, trailOf, type Draft, type FieldProblem, type MachineInput } from "./inputForm";

/** The form as the page holds it, whichever tab is open. */
type Held = {
  /** The project's place and path. */
  project: string;
  input: MachineInput;
  draft: Draft;
  /** The fields edited since the run started: their problems are said at once, the others' once a start was tried. */
  touched: ReadonlySet<string>;
  tried: boolean;
  /** The values dropped because they no longer fit, by the name of what is wrong; until it is closed. */
  dropped: { name: string; problem: FieldProblem }[];
};

/** The form as the run was started: the values chosen, else the machine's defaults. */
const runningDraft = (input: MachineInput): Draft => (input.chosen === null ? input.first : draftOf(input.form, input.chosen.value));
const keysIn = (problems: Record<string, unknown>) => Object.keys(problems);

/**
 * **Input, held for the page**: what the open project's machine says its input is (`inputForm.ts`), the values
 * typed, and those chosen, remembered per project (`runtime-v2/storage.ts`).
 *
 * - `load` is asked for each machine the page is about to run, and gives the input to start it with: the project's
 *   remembered values while they fit the machine's schema, else its defaults, else (they aren't enough, or it declares
 *   no input) none. Values that no longer fit are forgotten, and `form.dropped` says which.
 * - What is typed and not started with yet stays while the same project's schema does, so an edit elsewhere in its code
 *   loses nothing.
 * - `onStart` is given the input of a run to start again: `form.submit`'s values, or `form.useDefaults`' none chosen.
 *   `onDropped` is told when values were forgotten, whatever tab is open.
 */
export function useInput({ onStart, onDropped }: { onStart: (input: unknown) => void; onDropped: () => void }) {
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
    storeInput(project, values);
  };

  /** `movedFrom`: the project's place and path before, when it moved while open; its values go with it. */
  const load = (project: string, machine: AnyStateMachine, movedFrom: string | null = null): unknown => {
    const before = latest.current;
    if (movedFrom !== null) {
      remember(project, kept.current.get(movedFrom) ?? readInput(movedFrom));
      remember(movedFrom, null);
    }
    const input = machineInputOf(machine, kept.current.get(project) ?? readInput(project));
    if (input === null) {
      hold(null);
      return undefined;
    }
    if (input.dropped !== null) {
      remember(project, null);
      onDropped();
    }
    const same = before !== null && before.project === (movedFrom ?? project);
    const sameSchema = same && JSON.stringify(before.input.form.schema) === JSON.stringify(input.form.schema);
    const dropped = input.dropped === null ? (same ? before.dropped : []) : Object.entries(input.dropped).map(([key, problem]) => ({ name: trailOf(input.form, key), problem }));
    hold(
      sameSchema && input.dropped === null
        ? { ...before, project, input }
        : { project, input, draft: runningDraft(input), touched: new Set(), tried: false, dropped },
    );
    return inputOf(input);
  };

  if (held === null) return { load, form: null };

  const { project, input, draft, touched, tried, dropped } = held;
  const { value, problems } = readDraft(input.form, draft);
  const running = runningDraft(input);
  const begin = (chosen: MachineInput["chosen"]) => {
    remember(project, chosen);
    const started = { ...input, chosen, dropped: null };
    // The form as the run has it: JSON typed in one line, or "02", would else stay an edit the run hasn't got.
    hold({ ...held, input: started, draft: runningDraft(started), touched: new Set(), tried: false, dropped: [] });
    onStart(inputOf(started));
  };
  return {
    load,
    form: {
      input,
      draft,
      dropped,
      /** The problems to show now. */
      problems: Object.fromEntries(Object.entries(problems).filter(([key]) => tried || touched.has(key))),
      wrong: keysIn(problems).length,
      tried,
      /** How many of the run's values differ from the machine's defaults. */
      chosen: input.chosen === null ? 0 : differing(input.form, running, input.first),
      /** Something typed isn't in the run yet: the page's unsaved work. */
      edited: differing(input.form, draft, running) > 0,
      /** The machine's defaults can start it: a required field has none otherwise. */
      hasDefaults: input.defaults !== undefined,
      set: (key: string, typed: Draft[string]) => hold({ ...held, draft: { ...draft, [key]: typed }, touched: new Set([...touched, key]) }),
      dismiss: () => hold({ ...held, dropped: [] }),
      /** Starts the run again with what is typed; `false`, and every problem said, when something is wrong. */
      submit: (): boolean => {
        if (keysIn(problems).length > 0) {
          hold({ ...held, tried: true });
          return false;
        }
        // Just what the defaults say is no choice: the machine's defaults may change, and are then followed.
        const own = input.defaults !== undefined && differing(input.form, draftOf(input.form, value), input.first) === 0;
        begin(own ? null : { value });
        return true;
      },
      /** The machine's own defaults back, the values chosen forgotten, and the run started again. */
      useDefaults: () => begin(null),
    },
  };
}

export type InputFormApi = NonNullable<ReturnType<typeof useInput>["form"]>;
