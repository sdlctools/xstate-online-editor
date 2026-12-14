import { describe, expect, it, vi } from "vitest";

import { memoryBackend, ProjectStore, type StoredProject } from "./projectStore";

const origin = { exampleId: "starter", files: { "main.ts": "// starter" } };

describe("the project store", () => {
  it("loads the backend's projects once, oldest first", async () => {
    const stored = (id: string, created: number): StoredProject => ({ id, title: id, files: {}, origin, created, updated: created });
    const store = new ProjectStore(memoryBackend([stored("b", 2), stored("a", 1)]));
    expect(store.loaded).toBe(false);
    expect(store.list()).toEqual([]);
    await store.ready;
    expect(store.loaded).toBe(true);
    expect(store.list().map((project) => project.id)).toEqual(["a", "b"]);
  });

  it("creates, updates and removes a project: in the list at once, written to the backend, listeners told", async () => {
    const backend = memoryBackend();
    const store = new ProjectStore(backend);
    await store.ready;
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    const made = await store.create({ title: "Starter (yours)", files: origin.files, origin });
    expect(made).toMatchObject({ title: "Starter (yours)", files: origin.files, origin });
    expect(made.id).toMatch(/^[a-z0-9]{8}$/);
    expect(store.get(made.id)).toBe(made);
    expect(await backend.list()).toEqual([made]);

    const before = store.list();
    await store.update(made.id, { files: { "main.ts": "// mine", "api.ts": "" } });
    // A new list: what `useSyncExternalStore` notices.
    expect(store.list()).not.toBe(before);
    expect(store.get(made.id)?.files).toEqual({ "main.ts": "// mine", "api.ts": "" });
    // The origin stays what it was cloned from.
    expect(store.get(made.id)?.origin).toEqual(origin);
    await store.update(made.id, { title: "Mine" });
    expect((await backend.list())[0]).toMatchObject({ title: "Mine", files: { "main.ts": "// mine", "api.ts": "" } });

    // A reload: a new store over the same backend sees the same project.
    const again = new ProjectStore(backend);
    await again.ready;
    expect(again.get(made.id)).toMatchObject({ title: "Mine", files: { "main.ts": "// mine", "api.ts": "" }, origin });

    await store.remove(made.id);
    expect(store.list()).toEqual([]);
    expect(await backend.list()).toEqual([]);
    expect(listener).toHaveBeenCalledTimes(4);
    unsubscribe();
    await store.create({ title: "x", files: {}, origin });
    expect(listener).toHaveBeenCalledTimes(4);
  });

  it("copies what it is given and what it keeps: an edit of the caller's object changes nothing stored", async () => {
    const backend = memoryBackend();
    const store = new ProjectStore(backend);
    await store.ready;
    const files = { "main.ts": "a" };
    const made = await store.create({ title: "t", files, origin: { exampleId: null, files } });
    files["main.ts"] = "changed";
    expect(store.get(made.id)?.files["main.ts"]).toBe("a");
    expect((await backend.list())[0].origin.files["main.ts"]).toBe("a");
  });

  it("makes a project in a folder, and moves one to another or to the top, its id kept", async () => {
    const backend = memoryBackend();
    const store = new ProjectStore(backend);
    const made = await store.create({ title: "A", files: origin.files, origin, folder: " team / drafts " });
    expect(made.folder).toBe("team/drafts");
    expect(await store.move(made.id, "team")).toBe(made.id);
    expect(store.get(made.id)?.folder).toBe("team");
    expect(await store.move(made.id, "")).toBe(made.id);
    expect(store.get(made.id)).not.toHaveProperty("folder");
    expect((await backend.list())[0]).not.toHaveProperty("folder");
    expect(await store.move("nothing", "x")).toBeNull();
  });

  it("keeps a project made before the list came in", async () => {
    const store = new ProjectStore(memoryBackend());
    const made = await store.create({ title: "early", files: {}, origin });
    await store.ready;
    expect(store.list()).toEqual([made]);
  });

  it("starts empty when the backend can't be read", async () => {
    const store = new ProjectStore({ list: () => Promise.reject(new Error("blocked")), put: async () => {}, remove: async () => {} });
    await store.ready;
    expect(store.loaded).toBe(true);
    expect(store.list()).toEqual([]);
  });
});
