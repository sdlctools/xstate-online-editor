/**
 * **The machines, as the build generated them** (`scripts/build-machines.mjs` → `generated/`, git-ignored; every
 * script that needs it runs `yarn machines` first). Read through `import.meta.glob`, so the type-check never depends
 * on the generated files:
 * - the index is eager (a few counts per machine: the sidebar and the Machines page read it);
 * - each machine's own file (its rules, config, cases and traces) is a chunk of its own, loaded with its page.
 */
import type { MachineDef, MachineSummary } from "./engine";

const indexModules = import.meta.glob<{ machines: MachineSummary[] }>("./generated/index.json", { eager: true, import: "default" });
const defModules = import.meta.glob<MachineDef>(["./generated/*.json", "!./generated/index.json"], { import: "default" });

/** Every machine, in id order. Empty when `yarn machines` hasn't run. */
export const MACHINES: readonly MachineSummary[] = Object.values(indexModules)[0]?.machines ?? [];

/** A machine's summary by id, or `undefined`. */
export const machineSummaryById = (id: string | undefined): MachineSummary | undefined => MACHINES.find((m) => m.id === id);

/** A machine's whole definition, loaded on demand; `null` for an id no machine has. */
export async function loadMachine(id: string | undefined): Promise<MachineDef | null> {
  const load = id === undefined ? undefined : defModules[`./generated/${id}.json`];
  return load === undefined ? null : load();
}
