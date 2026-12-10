/**
 * **Runtime v1's examples**: its own folder first — the draft runtime machine (`draftMachine.ts`), the one the page
 * opens on while nothing is saved — then every example the tabbed Playground lists, in their folders, so the others
 * stay a pick away.
 */
import type { MachineSummary } from "../engine";
import { exampleEntries, type ExampleEntry } from "../playground-tabs/exampleTree";
import { RUNTIME_V1_DRAFT } from "./draftMachine";

export const runtimeExampleEntries = (machines: readonly MachineSummary[]): ExampleEntry[] => [
  { id: "runtime-v1-draft", path: ["runtime"], titleKey: "machines.runtimeV1.examples.draft", code: RUNTIME_V1_DRAFT },
  ...exampleEntries(machines),
];
