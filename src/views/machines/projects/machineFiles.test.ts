import { describe, expect, it, vi } from "vitest";
import { waitFor } from "@testing-library/react";

import { exampleFiles } from "../../../test/exampleFiles";
import { DETECT_DELAY_MS, machineFilesKey, machineFilesSnapshot, subscribeMachineFiles } from "./machineFiles";
import { projectStore } from "./myProjects";
import { SHIPPED_PROJECTS } from "./shipped";

/** Read the answers as the sidebar does: subscribed (which starts the work), until the test ends. */
const reading = () => {
  const listener = vi.fn();
  const off = subscribeMachineFiles(listener);
  return { listener, off };
};

const MACHINE = 'import { createMachine } from "xstate";\nexport const machine = createMachine({ id: "m" });\n';
const HELPER = 'import { createMachine } from "xstate";\nexport const helper = createMachine({ id: "h" });\n';

describe("which files of every project define a machine", () => {
  it("reads the shipped examples once the first reader comes: Runtime v2's, and a Settle machine's entry", async () => {
    const { off } = reading();
    await waitFor(() =>
      expect(machineFilesSnapshot()[machineFilesKey("example", "runtime-v2")]).toEqual({
        "main.ts": ["machine"],
        "agentSession.ts": ["agentSession"],
        "events.ts": [],
        "ids.ts": [],
        "permissions.ts": ["permissionBroker"],
        "station.ts": ["station"],
      }),
    );
    const settle = SHIPPED_PROJECTS.find((project) => project.group === "settle");
    if (settle !== undefined) await waitFor(() => expect(machineFilesSnapshot()[machineFilesKey("example", settle.id)]).toEqual({ "main.ts": ["machine"] }));
    off();
  });

  it("reads a clone at once, again a moment after its files change, and forgets it once deleted", async () => {
    const { listener, off } = reading();
    const store = projectStore();
    const made = await store.create({ title: "Mine", files: { "main.ts": MACHINE, "helper.ts": HELPER }, origin: { exampleId: null, files: {} } });
    const key = machineFilesKey("mine", made.id);
    await waitFor(() => expect(machineFilesSnapshot()[key]).toEqual({ "main.ts": ["machine"], "helper.ts": ["helper"] }));

    // An edit takes the machine out: the answer waits for the changes to stop.
    vi.useFakeTimers();
    try {
      await store.update(made.id, { files: { "main.ts": MACHINE, "helper.ts": "export const helper = 1;\n" } });
      await vi.advanceTimersByTimeAsync(DETECT_DELAY_MS - 50);
      expect(machineFilesSnapshot()[key]["helper.ts"]).toEqual(["helper"]);
      await vi.advanceTimersByTimeAsync(100);
    } finally {
      vi.useRealTimers();
    }
    await waitFor(() => expect(machineFilesSnapshot()[key]).toEqual({ "main.ts": ["machine"], "helper.ts": [] }));
    expect(listener).toHaveBeenCalled();

    await store.remove(made.id);
    expect(machineFilesSnapshot()[key]).toBeUndefined();
    off();
  });

  it("is made from the very files on disk, as the shipped list reads them", async () => {
    const { off } = reading();
    await waitFor(() => expect(machineFilesSnapshot()[machineFilesKey("example", "runtime-v1")]).toBeDefined());
    expect(Object.keys(machineFilesSnapshot()[machineFilesKey("example", "runtime-v1")]).sort()).toEqual(Object.keys(exampleFiles("runtime-v1")).sort());
    off();
  });
});
