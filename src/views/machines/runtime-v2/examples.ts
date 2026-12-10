/**
 * **Runtime v2's examples**: its own folder first — the reworked draft (`draftMachine.ts`), the one the page opens
 * on while nothing is saved — then Runtime v1's list as it is (v1's draft in its folder, then the Playground's
 * examples in theirs), so every earlier draft stays a pick away.
 */
import type { MachineSummary } from "../engine";
import type { ExampleEntry } from "../playground-tabs/exampleTree";
import { runtimeExampleEntries } from "../runtime-v1/examples";

export const runtimeV2ExampleEntries = (machines: readonly MachineSummary[]): ExampleEntry[] => [
  // Loaded when picked, as every example is (`exampleTree.ts`); the page itself imports the draft, its first code.
  { id: "runtime-v2-draft", path: ["runtimeV2"], titleKey: "machines.runtimeV2.examples.draft", load: async () => (await import("./draftMachine")).RUNTIME_V2_DRAFT },
  ...runtimeExampleEntries(machines),
];
