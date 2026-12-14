import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeLocalFolder } from "../../../test/fakeLocalFolder";
import { localFolderOn, localFolderSnapshot, localStore, resetLocalFolder, subscribeLocalFolder } from "./localFolder";

/*
  The Local folder's switch (`localFolder.ts`): on only under `yarn local`'s dev server — `VITE_XSTATE_EDITOR_LOCAL=1`
  with `DEV` — never in plain `yarn dev`, Vitest or a build; and the store a test hands it in its place.
*/

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

/** The module read anew under the environment as it is stubbed now. */
const enabledUnder = async ({ VITE_XSTATE_EDITOR_LOCAL, DEV }: { VITE_XSTATE_EDITOR_LOCAL: string; DEV: boolean }) => {
  vi.stubEnv("VITE_XSTATE_EDITOR_LOCAL", VITE_XSTATE_EDITOR_LOCAL);
  vi.stubEnv("DEV", DEV);
  vi.resetModules();
  return (await import("./localFolder")).LOCAL_FOLDER_ENABLED;
};

describe("the switch", () => {
  it("is on only with VITE_XSTATE_EDITOR_LOCAL=1 on the dev server", async () => {
    expect(await enabledUnder({ VITE_XSTATE_EDITOR_LOCAL: "1", DEV: true })).toBe(true);
    expect(await enabledUnder({ VITE_XSTATE_EDITOR_LOCAL: "1", DEV: false })).toBe(false);
    expect(await enabledUnder({ VITE_XSTATE_EDITOR_LOCAL: "0", DEV: true })).toBe(false);
  });

  it("is off in Vitest, as in plain yarn dev: no snapshot, no store, nothing loaded", () => {
    expect(import.meta.env.VITE_XSTATE_EDITOR_LOCAL).toBeUndefined();
    expect(localFolderOn()).toBe(false);
    expect(localFolderSnapshot()).toBeNull();
    expect(localStore()).toBeNull();
  });
});

describe("a test's store", () => {
  it("turns it on, its changes heard by the subscribers, and off again", async () => {
    const local = fakeLocalFolder({ projects: { starter: { files: { "main.ts": "m" } } } });
    const heard = vi.fn();
    const off = subscribeLocalFolder(heard);
    resetLocalFolder(local.store);
    expect(localFolderOn()).toBe(true);
    expect(localStore()).toBe(local.store);
    await local.store.ready;
    expect(localFolderSnapshot()?.projects.map((project) => project.path)).toEqual(["starter"]);
    expect(heard).toHaveBeenCalled();
    heard.mockClear();
    resetLocalFolder();
    expect(heard).toHaveBeenCalledTimes(1);
    expect(localFolderSnapshot()).toBeNull();
    // The old store's changes no longer reach the subscribers.
    heard.mockClear();
    await local.store.update("starter", { meta: { title: "T" } });
    expect(heard).not.toHaveBeenCalled();
    off();
  });
});
