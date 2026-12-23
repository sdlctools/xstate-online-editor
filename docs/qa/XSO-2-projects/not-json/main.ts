import { createMachine } from "xstate";

/** A bigint: `JSON.stringify` refuses it. */
export const machine = createMachine({ id: "big", context: { name: "big", amount: 10n }, initial: "only", states: { only: {} } });
