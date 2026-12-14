import { afterEach, describe, expect, it, vi } from "vitest";

import { LOCAL_CHANGED_EVENT as SERVER_EVENT, LOCAL_PREFIX } from "../../../../plugins/localProjectsStorage.ts";
import { FAKE_LOCAL_DIR, fakeLocalFolder } from "../../../test/fakeLocalFolder";
import { localFolderClient, localTree, LOCAL_STORAGE_URL, readLocalProject } from "./localFolderClient";
import { createLocalFolderStore, LOCAL_CHANGED_EVENT } from "./localFolderStore";

/*
  The Local folder's browser side: the client (`localFolderClient.ts`) over a stubbed `fetch` — each answer a result,
  none thrown, the routes and constants the plugin's — and the store made over it (`localFolderStore.ts`) hearing the
  dev server's events. The store itself, the same as My projects', is `projectSpace.test.ts`'.
*/

afterEach(() => vi.unstubAllGlobals());

/** `fetch` answering `status` with `body` (JSON unless a string), or throwing (`"down"`); the calls kept. */
const stubFetch = (answer: { status: number; body?: unknown } | "down") => {
  const calls: { url: string; init?: RequestInit }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      if (answer === "down") throw new TypeError("Failed to fetch");
      const text = typeof answer.body === "string" ? answer.body : JSON.stringify(answer.body ?? {});
      return new Response(text, { status: answer.status });
    }),
  );
  return calls;
};

describe("the client", () => {
  it("calls the handler's own address and event — the plugin's", () => {
    expect(LOCAL_STORAGE_URL).toBe(LOCAL_PREFIX);
    expect(LOCAL_CHANGED_EVENT).toBe(SERVER_EVENT);
  });

  it("reads the tree and a project (its path one part of the address), as JSON from the same origin", async () => {
    let calls = stubFetch({ status: 200, body: { dir: "/d", folders: ["team"], projects: [{ path: "team/a", meta: { title: "A" }, files: ["main.ts"] }] } });
    expect(await localTree()).toEqual({ kind: "tree", dir: "/d", folders: ["team"], projects: [{ path: "team/a", meta: { title: "A" }, files: ["main.ts"] }] });
    expect(calls[0].url).toBe("/__xstate-online-editor/tree");
    calls = stubFetch({ status: 200, body: { path: "team/a", meta: { title: "A" }, files: { "main.ts": "m" } } });
    expect(await readLocalProject("team/a")).toEqual({ kind: "project", project: { meta: { title: "A" }, files: { "main.ts": "m" } } });
    expect(calls[0].url).toBe("/__xstate-online-editor/projects/team%2Fa");
    // Its empty folders, when it has any.
    stubFetch({ status: 200, body: { path: "team/a", meta: {}, files: { "main.ts": "m" }, folders: ["docs"] } });
    expect(await readLocalProject("team/a")).toEqual({ kind: "project", project: { meta: {}, files: { "main.ts": "m" }, folders: ["docs"] } });
    stubFetch({ status: 404, body: { error: "no" } });
    expect(await readLocalProject("x")).toEqual({ kind: "missing" });
  });

  it("writes as JSON, each with its route and method, and says which answer it got: done, exists, missing, refused (why), down", async () => {
    const calls = stubFetch({ status: 200, body: {} });
    const client = localFolderClient;
    for (const result of [
      await client.createProject("team/a", { meta: { title: "A" }, files: { "main.ts": "m" }, folders: ["docs"] }),
      await client.writeMeta("team/a", { title: "B" }),
      await client.writeFile("team/a", "lib/x.ts", "x"),
      await client.deleteFiles("team/a", ["lib/x.ts"]),
      await client.writeFolders("team/a", ["lib"]),
      await client.createFolder("drafts"),
      await client.move("team/a", "drafts/a"),
      await client.remove("drafts"),
    ]) {
      expect(result).toEqual({ kind: "done" });
    }
    expect(calls.map((call) => `${call.init?.method} ${call.url} ${String(call.init?.body)}`)).toEqual([
      'POST /__xstate-online-editor/projects {"path":"team/a","meta":{"title":"A"},"files":{"main.ts":"m"},"folders":["docs"]}',
      'PUT /__xstate-online-editor/meta {"path":"team/a","meta":{"title":"B"}}',
      'PUT /__xstate-online-editor/files {"project":"team/a","path":"lib/x.ts","content":"x","overwrite":true}',
      'DELETE /__xstate-online-editor/files {"project":"team/a","paths":["lib/x.ts"]}',
      'PUT /__xstate-online-editor/project-folders {"project":"team/a","folders":["lib"]}',
      'POST /__xstate-online-editor/folders {"path":"drafts"}',
      'POST /__xstate-online-editor/moves {"from":"team/a","to":"drafts/a"}',
      'DELETE /__xstate-online-editor/entries {"path":"drafts"}',
    ]);
    expect(calls.every((call) => new Headers(call.init?.headers).get("Content-Type") === "application/json")).toBe(true);
    stubFetch({ status: 409, body: { error: "taken" } });
    expect(await client.createFolder("drafts")).toEqual({ kind: "exists" });
    stubFetch({ status: 404, body: { error: "gone" } });
    expect(await client.move("a", "b")).toEqual({ kind: "missing" });
    stubFetch({ status: 403, body: { error: "Origin https://x may not use the local folder's storage." } });
    expect(await client.remove("a")).toEqual({ kind: "refused", message: "Origin https://x may not use the local folder's storage." });
    stubFetch({ status: 500, body: "<html>" });
    expect(await client.remove("a")).toEqual({ kind: "refused", message: "The dev server answered 500." });
    stubFetch("down");
    for (const result of await Promise.all([client.tree(), client.read("a"), client.createFolder("a"), client.move("a", "b"), client.remove("a"), client.writeFile("a", "b.ts", "")])) {
      expect(result).toEqual({ kind: "down" });
    }
  });

  it("takes a dev server without the handler (plain yarn dev answers its HTML) for a refusal, not a tree", async () => {
    stubFetch({ status: 200, body: "<!doctype html><html></html>" });
    expect(await localTree()).toEqual({ kind: "refused", message: "The dev server has no Local folder: is it yarn local?" });
  });
});

describe("the store made over it", () => {
  it("is a place's store over the client, hearing the dev server's events", async () => {
    stubFetch({ status: 200, body: { dir: FAKE_LOCAL_DIR, folders: [], projects: [] } });
    const listeners: Record<string, (data: unknown) => void> = {};
    const space = createLocalFolderStore(undefined, { on: (event, listener) => void (listeners[event] = listener) });
    await space.ready;
    expect(space.snapshot()).toMatchObject({ dir: FAKE_LOCAL_DIR, connection: "ok" });
    expect(Object.keys(listeners).sort()).toEqual([LOCAL_CHANGED_EVENT, "vite:ws:connect"].sort());
  });

  it("is the same store the pretend disk turns on in a test", async () => {
    const local = fakeLocalFolder({ projects: { starter: { title: "S", files: { "main.ts": "m" } } } });
    await local.store.ready;
    expect(local.store.snapshot()).toMatchObject({ dir: FAKE_LOCAL_DIR, connection: "ok", folders: [] });
  });
});
