import { describe, expect, it } from "vitest";
import * as xstate from "xstate";
import { createMachine, fromPromise } from "xstate";

import { PLAYGROUND_MODULES } from "../playground/compile";
import { exampleFiles } from "../../../test/exampleFiles";
import { loadEveryFile } from "./loader";
import { detectMachines, isMachine, machineExportNames, machinesOfFiles } from "./machineExports";

const MODULES = { xstate };
const detect = (files: Record<string, string>) => detectMachines(files, MODULES);

const MACHINE = (id: string) => `createMachine({ id: "${id}", initial: "a", states: { a: {} } })`;

describe("what is a machine", () => {
  it("is an XState state machine: not a promise actor, a plain object or a function", () => {
    expect(isMachine(createMachine({ id: "m" }))).toBe(true);
    expect(isMachine(fromPromise(async () => 1))).toBe(false);
    expect(isMachine({ id: "m", states: {} })).toBe(false);
    expect(isMachine(() => null)).toBe(false);
    expect(isMachine(null)).toBe(false);
  });

  it("is also one shaped as a machine, should it come from another copy of XState", () => {
    expect(isMachine({ root: {}, config: {}, transition: () => null })).toBe(true);
  });

  it("names a module's exports that are machines, `default` included", () => {
    const m = createMachine({ id: "m" });
    expect(machineExportNames({ a: m, b: 1, default: m })).toEqual(["a", "default"]);
    expect(machineExportNames(m)).toEqual(["default"]);
    expect(machineExportNames(undefined)).toEqual([]);
  });
});

describe("which files define a machine", () => {
  it("records each file's machine exports, every file run, not only those the entry reaches", () => {
    expect(
      detect({
        "main.ts": `import { createMachine } from "xstate";\nimport { station } from "./station";\nexport const machine = ${MACHINE("issue")};\nexport const payloads = {};`,
        "station.ts": `import { createMachine } from "xstate";\nexport const station = ${MACHINE("station")};`,
        "unused.ts": `import { createMachine } from "xstate";\nexport const lonely = ${MACHINE("lonely")};`,
      }),
    ).toEqual({ "main.ts": ["machine"], "station.ts": ["station"], "unused.ts": ["lonely"] });
  });

  it("says a file exporting no machine defines none: values, functions, a promise actor", () => {
    expect(
      detect({
        "main.ts": `import { createMachine } from "xstate";\nexport const machine = ${MACHINE("m")};`,
        "ids.ts": `export const ISSUE = "issue";\nexport const toStation = ({ system }: { system: any }) => system.get("station");`,
        "scripts.ts": `import { fromPromise } from "xstate";\nexport const lander = fromPromise(async () => "landed");`,
      }),
    ).toEqual({ "main.ts": ["machine"], "ids.ts": [], "scripts.ts": [] });
  });

  it("lists every machine of a file that has two, in its own order", () => {
    expect(
      detect({
        "main.ts": `export {};`,
        "two.ts": `import { createMachine } from "xstate";\nexport const first = ${MACHINE("a")};\nexport default ${MACHINE("b")};`,
      }),
    ).toEqual({ "main.ts": [], "two.ts": ["first", "default"] });
  });

  it("finds nothing in a file of types only (they are erased)", () => {
    expect(detect({ "main.ts": `export {};`, "types.ts": `export type Role = "executor" | "qa";\nexport interface Ask { tool: string }` })).toEqual({
      "main.ts": [],
      "types.ts": [],
    });
  });

  it("says a file that throws, or imports one that does, is unknown, and the others are still read", () => {
    expect(
      detect({
        "main.ts": `import { createMachine } from "xstate";\nexport const machine = ${MACHINE("m")};`,
        "broken.ts": `import { createMachine } from "xstate";\nexport const m = ${MACHINE("b")};\nthrow new Error("boom");`,
        "uses.ts": `import { m } from "./broken";\nexport const again = m;`,
        "syntax.ts": `export const = ;`,
        "fine.ts": `import { createMachine } from "xstate";\nexport const fine = ${MACHINE("f")};`,
      }),
    ).toEqual({ "main.ts": ["machine"], "broken.ts": null, "uses.ts": null, "syntax.ts": null, "fine.ts": ["fine"] });
  });

  it("reads the other files when the entry itself fails", () => {
    expect(
      detect({ "main.ts": `throw new Error("no");`, "station.ts": `import { createMachine } from "xstate";\nexport const station = ${MACHINE("s")};` }),
    ).toEqual({ "main.ts": null, "station.ts": ["station"] });
  });

  it("gives a re-exported machine to the file that made it, not to the one passing it on", () => {
    expect(
      detect({
        "main.ts": `export { station as machine } from "./lib";`,
        "lib/index.ts": `export { station } from "./station";`,
        "lib/station.ts": `import { createMachine } from "xstate";\nexport const station = ${MACHINE("s")};`,
      }),
    ).toEqual({ "main.ts": [], "lib/index.ts": [], "lib/station.ts": ["station"] });
  });

  it("says where each machine comes from: the very object the entry's machine uses", () => {
    const loaded = loadEveryFile(
      {
        "main.ts": `import { setup } from "xstate";\nimport { child } from "./child";\nexport const machine = setup({ actors: { child } }).createMachine({ id: "root", invoke: { src: "child" } });`,
        "child.ts": `import { createMachine } from "xstate";\nexport const child = ${MACHINE("child")};`,
      },
      MODULES,
    );
    const { sources } = machinesOfFiles(loaded.files);
    expect(loaded.entry.ok).toBe(true);
    const root = (loaded.entry as { ok: true; exports: { machine: xstate.AnyStateMachine } }).exports.machine;
    const child = root.implementations.actors.child as xstate.AnyStateMachine;
    expect(sources.get(root)).toBe("main.ts");
    expect(sources.get(child)).toBe("child.ts");
  });
});

describe("the shipped examples", () => {
  it("Runtime v2: its entry, the station, the agent session and the permission broker define machines; events and ids don't", () => {
    expect(detectMachines(exampleFiles("runtime-v2/draft"), PLAYGROUND_MODULES)).toEqual({
      "main.ts": ["machine"],
      "station.ts": ["station"],
      "agentSession.ts": ["agentSession"],
      "permissions.ts": ["permissionBroker"],
      "events.ts": [],
      "ids.ts": [],
    });
  });

  it("Runtime v1: its entry, the agent session and the permission broker; its scripts (promise actors) and types don't", () => {
    expect(detectMachines(exampleFiles("runtime-v1/draft"), PLAYGROUND_MODULES)).toEqual({
      "main.ts": ["machine"],
      "agentSession.ts": ["agentSession"],
      "permissions.ts": ["permissionBroker"],
      "scripts.ts": [],
      "types.ts": [],
    });
  });
});
