import { describe, expect, it } from "vitest";

import { fingerprint, LEGACY_CODE_STORAGE_KEY, migrateSavedCode, MIGRATED_STORAGE_KEY, OLD_DRAFT_FINGERPRINTS } from "./migration";
import { myProjects, projectStore } from "./myProjects";
import { memoryBackend, ProjectStore } from "./projectStore";

const MINE = 'import { createMachine } from "xstate";\nexport const machine = createMachine({ id: "mine" });\n';

const freshStore = async () => {
  const store = new ProjectStore(memoryBackend());
  await store.ready;
  return store;
};

describe("the code saved before projects", () => {
  it("becomes a project of its own, once: its one main.ts, its origin that same code; the old key left alone", async () => {
    localStorage.setItem(LEGACY_CODE_STORAGE_KEY, MINE);
    const store = await freshStore();
    const made = await migrateSavedCode(store, "Saved code (from before projects)", async () => []);
    expect(made).toMatchObject({ title: "Saved code (from before projects)", files: { "main.ts": MINE }, origin: { exampleId: null, files: { "main.ts": MINE } } });
    expect(store.list()).toHaveLength(1);
    expect(localStorage.getItem(LEGACY_CODE_STORAGE_KEY)).toBe(MINE);
    expect(localStorage.getItem(MIGRATED_STORAGE_KEY)).toBe("1");
    // Done once: the next load carries nothing.
    expect(await migrateSavedCode(store, "again", async () => [])).toBeNull();
    expect(store.list()).toHaveLength(1);
  });

  it("carries nothing when there is nothing saved, or a shipped example's code untouched", async () => {
    const store = await freshStore();
    expect(await migrateSavedCode(store, "t", async () => [])).toBeNull();
    expect(localStorage.getItem(MIGRATED_STORAGE_KEY)).toBe("1");

    localStorage.clear();
    localStorage.setItem(LEGACY_CODE_STORAGE_KEY, "// the starter");
    expect(await migrateSavedCode(store, "t", async () => [{ "main.ts": "// the starter" }])).toBeNull();
    expect(store.list()).toEqual([]);
  });

  it("knows the two drafts as they were, one module each, by their fingerprints", () => {
    expect(fingerprint("")).toBe("0:811c9dc5");
    expect(fingerprint("abc")).toBe("3:1a47e90b");
    expect([...OLD_DRAFT_FINGERPRINTS]).toEqual(["42402:698cc6e5", "20826:3bf8b55e"]);
  });

  it("runs when the app's store first loads, named in the reader's words", async () => {
    localStorage.setItem(LEGACY_CODE_STORAGE_KEY, MINE);
    await projectStore().ready;
    expect(myProjects().map((project) => project.title)).toEqual(["Saved code (from before projects)"]);
  });
});
