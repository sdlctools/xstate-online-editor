import { afterEach, describe, expect, it, vi } from "vitest";

import { LOCAL_CHANGED_EVENT as SERVER_EVENT, LOCAL_PREFIX } from "../../../../plugins/localProjectsStorage.ts";
import { fakeLocalFolder, FAKE_LOCAL_DIR } from "../../../test/fakeLocalFolder";
import {
  createLocalProject,
  deleteLocalFiles,
  deleteLocalProject,
  listLocalProjects,
  LOCAL_STORAGE_URL,
  moveLocalProject,
  readLocalProject,
  renameLocalProject,
  writeLocalFile,
} from "./localFolderClient";
import { folderNameOf, LOCAL_CHANGED_EVENT } from "./localFolderStore";

/*
  The Local folder's browser side: the client (`localFolderClient.ts`) over a stubbed `fetch` — each answer a result,
  the server gone `down`, none thrown — and the store (`localFolderStore.ts`) over a pretend disk
  (`src/test/fakeLocalFolder.ts`): loading, the down state, clones, writes of what differs, a write retried, and the
  live reload — the reader's change on disk taken, the store's own not.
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

  it("lists and reads, as JSON from the same origin", async () => {
    const calls = stubFetch({ status: 200, body: { dir: "/d", projects: [{ id: "a", files: ["main.ts"] }] } });
    expect(await listLocalProjects()).toEqual({ kind: "projects", dir: "/d", projects: [{ id: "a", files: ["main.ts"] }] });
    expect(calls[0].url).toBe("/__xstate-online-editor/projects");
    stubFetch({ status: 200, body: { id: "a b", title: "A", files: { "main.ts": "x" } } });
    expect(await readLocalProject("a b")).toEqual({ kind: "project", project: { id: "a b", title: "A", files: { "main.ts": "x" } } });
    stubFetch({ status: 404, body: { error: "a: no such project" } });
    expect(await readLocalProject("a")).toEqual({ kind: "missing" });
  });

  it("writes as JSON, with its method, and says which answer it got: written, exists, refused (why), down", async () => {
    const calls = stubFetch({ status: 201, body: { written: "lib/a.ts", created: true } });
    expect(await writeLocalFile("p", "lib/a.ts", "text")).toEqual({ kind: "written", path: "lib/a.ts", created: true });
    expect(calls[0].url).toBe("/__xstate-online-editor/files");
    expect(calls[0].init?.method).toBe("PUT");
    expect(new Headers(calls[0].init?.headers).get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({ project: "p", path: "lib/a.ts", content: "text", overwrite: false });

    stubFetch({ status: 409, body: { error: "there", exists: "a.ts" } });
    expect(await writeLocalFile("p", "a.ts", "x")).toEqual({ kind: "exists", path: "a.ts" });
    stubFetch({ status: 400, body: { error: "x.sh: only .ts, .tsx … files are written." } });
    expect(await writeLocalFile("p", "x.sh", "x")).toEqual({ kind: "refused", message: "x.sh: only .ts, .tsx … files are written." });
    stubFetch({ status: 500, body: "<html>oops</html>" });
    expect(await writeLocalFile("p", "a.ts", "x")).toEqual({ kind: "refused", message: "The dev server answered 500." });
    stubFetch("down");
    expect(await writeLocalFile("p", "a.ts", "x")).toEqual({ kind: "down" });
  });

  it("makes, renames and deletes a project and deletes files — every one down when nothing answers, none throwing", async () => {
    let calls = stubFetch({ status: 201, body: { created: "p" } });
    expect(await createLocalProject("p", "P", { "main.ts": "m" })).toEqual({ kind: "created", id: "p" });
    expect([calls[0].url, calls[0].init?.method]).toEqual(["/__xstate-online-editor/projects", "POST"]);
    stubFetch({ status: 409, body: { error: "taken" } });
    expect(await createLocalProject("p", "P", {})).toEqual({ kind: "exists", id: "p" });
    calls = stubFetch({ status: 200, body: {} });
    expect(await renameLocalProject("p", "Q")).toEqual({ kind: "done" });
    expect(await deleteLocalProject("p")).toEqual({ kind: "done" });
    expect(await deleteLocalFiles("p", ["a.ts"])).toEqual({ kind: "done" });
    expect(calls.map((call) => `${call.init?.method} ${call.url}`)).toEqual(["PATCH /__xstate-online-editor/projects/p", "DELETE /__xstate-online-editor/projects/p", "DELETE /__xstate-online-editor/files"]);
    stubFetch({ status: 403, body: { error: "Origin https://x may not use the local folder's storage." } });
    expect(await deleteLocalProject("p")).toEqual({ kind: "refused", message: "Origin https://x may not use the local folder's storage." });
    stubFetch("down");
    for (const result of await Promise.all([listLocalProjects(), readLocalProject("p"), createLocalProject("p", "P", {}), renameLocalProject("p", "Q"), deleteLocalProject("p"), deleteLocalFiles("p", ["a"])])) {
      expect(result).toEqual({ kind: "down" });
    }
  });

  it("moves a project, and names a nested one in an address as one part", async () => {
    let calls = stubFetch({ status: 200, body: { moved: "a", to: "team/a" } });
    expect(await moveLocalProject("a", "team/a")).toEqual({ kind: "moved", to: "team/a" });
    expect([calls[0].url, calls[0].init?.method, calls[0].init?.body]).toEqual(["/__xstate-online-editor/moves", "POST", JSON.stringify({ id: "a", to: "team/a" })]);
    stubFetch({ status: 409, body: { error: "taken" } });
    expect(await moveLocalProject("a", "team/a")).toEqual({ kind: "exists", to: "team/a" });
    stubFetch("down");
    expect(await moveLocalProject("a", "b")).toEqual({ kind: "down" });
    calls = stubFetch({ status: 200, body: { files: {} } });
    await readLocalProject("team/a");
    expect(calls[0].url).toBe("/__xstate-online-editor/projects/team%2Fa");
  });

  it("takes a dev server without the handler (plain yarn dev answers its HTML) for a refusal, not a list", async () => {
    stubFetch({ status: 200, body: "<!doctype html><html></html>" });
    expect(await listLocalProjects()).toEqual({ kind: "refused", message: "The dev server has no Local folder: is it yarn local?" });
  });
});

describe("the store", () => {
  const STARTER = { title: "Starter", files: { "main.ts": "export const machine = 1;\n", "lib/a.ts": "a" } };

  it("loads every project with its files, by id, and says where the folder is", async () => {
    const local = fakeLocalFolder({ projects: { starter: STARTER, bare: { files: { "main.ts": "b" } } } });
    expect(local.store.snapshot().connection).toBe("loading");
    await local.store.ready;
    expect(local.store.loaded).toBe(true);
    expect(local.store.snapshot()).toMatchObject({ dir: FAKE_LOCAL_DIR, connection: "ok", problem: undefined });
    expect(local.store.list().map(({ id, title, files }) => ({ id, title, files }))).toEqual([
      { id: "bare", title: "bare", files: { "main.ts": "b" } },
      { id: "starter", title: "Starter", files: STARTER.files },
    ]);
  });

  it("is down when nothing answers, and loads on refresh once the server is back", async () => {
    const local = fakeLocalFolder({ projects: { starter: STARTER } });
    local.setDown(true);
    await local.store.ready;
    expect(local.store.snapshot()).toMatchObject({ connection: "down", projects: [] });
    local.setDown(false);
    await local.store.refresh();
    expect(local.store.snapshot().connection).toBe("ok");
    expect(local.store.list().map((project) => project.id)).toEqual(["starter"]);
  });

  it("clones into a folder named after the example — the next free name when it is taken — or answers null", async () => {
    const local = fakeLocalFolder({ projects: { starter: STARTER } });
    await local.store.ready;
    // A folder of that name that is no project: the server says it exists.
    local.disk.set("starter-2", { files: {} });
    const made = await local.store.create({ title: "Starter (yours)", files: { "main.ts": "m" }, origin: { exampleId: "starter", files: { "main.ts": "m" } } });
    expect(made).toMatchObject({ id: "starter-3", title: "Starter (yours)", files: { "main.ts": "m" }, diskRevision: 0 });
    expect(local.calls).toEqual(["create starter-2", "create starter-3"]);
    expect(local.disk.get("starter-3")).toEqual({ title: "Starter (yours)", files: { "main.ts": "m" } });
    local.setDown(true);
    expect(await local.store.create({ title: "T", files: {}, origin: { exampleId: null, files: {} } })).toBeNull();
    expect(local.store.snapshot().connection).toBe("down");
    expect(folderNameOf("Starter: states, a guard (yours 2)")).toBe("starter-states-a-guard-yours-2");
    expect(folderNameOf("שלום")).toBe("project");
  });

  it("clones into a folder, and moves a project to another — its id its new path, the next free name when taken — after its writes", async () => {
    const local = fakeLocalFolder({ projects: { starter: STARTER, "team/starter": STARTER } });
    await local.store.ready;
    const made = await local.store.create({ title: "T", files: { "main.ts": "m" }, origin: { exampleId: "flow", files: {} }, folder: "team/drafts" });
    expect(made?.id).toBe("team/drafts/flow");
    // An edit queued before the move is written where the project was.
    void local.store.update("starter", { files: { ...STARTER.files, "main.ts": "edited" } });
    expect(await local.store.move("starter", "team")).toBe("team/starter-2");
    expect(local.calls.slice(-2)).toEqual(["write starter/main.ts", "move starter team/starter-2"]);
    expect(local.store.get("starter")).toBeUndefined();
    expect(local.store.get("team/starter-2")?.files["main.ts"]).toBe("edited");
    // What the store knows of the disk moved with it: an edit now writes only what changed, at the new path.
    await local.store.update("team/starter-2", { files: { ...STARTER.files, "main.ts": "edited", "b.ts": "b" } });
    expect(local.calls.at(-1)).toBe("write team/starter-2/b.ts");
    expect(await local.store.move("team/starter-2", "team")).toBe("team/starter-2");
    local.setDown(true);
    expect(await local.store.move("team/starter-2", "")).toBeNull();
  });

  it("reads the list again on a change in no project (a project's folder moved or deleted on disk)", async () => {
    const local = fakeLocalFolder({ projects: { starter: STARTER } });
    await local.store.ready;
    const project = local.disk.get("starter")!;
    local.disk.delete("starter");
    local.disk.set("team/starter", project);
    local.emit(LOCAL_CHANGED_EVENT, { project: null, paths: ["starter/main.ts"] });
    await vi.waitFor(() => expect(local.store.list().map((candidate) => candidate.id)).toEqual(["team/starter"]));
  });

  it("writes only what differs from the disk — a file changed, one new, one gone, the title — in the list before it is written", async () => {
    const local = fakeLocalFolder({ projects: { starter: STARTER } });
    await local.store.ready;
    const firstSeen: unknown[] = [];
    local.store.subscribe(() => firstSeen.push(local.calls.length === 0 ? local.store.get("starter") : undefined));
    await local.store.update("starter", { files: { "main.ts": "export const machine = 2;\n", "lib/b.ts": "b" }, title: "Mine" });
    expect(firstSeen[0]).toMatchObject({ title: "Mine", files: { "main.ts": "export const machine = 2;\n", "lib/b.ts": "b" } });
    expect(local.calls).toEqual(["rename starter", "write starter/main.ts", "write starter/lib/b.ts", "delete starter/lib/a.ts"]);
    expect(local.disk.get("starter")).toEqual({ title: "Mine", files: { "main.ts": "export const machine = 2;\n", "lib/b.ts": "b" } });
    expect(local.store.get("starter")?.diskRevision).toBe(0);
  });

  it("keeps a write the server didn't take, says why, and sends it with the next change or a refresh", async () => {
    const local = fakeLocalFolder({ projects: { starter: STARTER } });
    await local.store.ready;
    local.setDown(true);
    await local.store.update("starter", { files: { ...STARTER.files, "main.ts": "typed while down" } });
    expect(local.store.snapshot().connection).toBe("down");
    expect(local.store.get("starter")?.files["main.ts"]).toBe("typed while down");
    local.setDown(false);
    await local.store.refresh();
    // The store's own unsaved change is not taken for one on disk, and is sent.
    await vi.waitFor(() => expect(local.disk.get("starter")?.files["main.ts"]).toBe("typed while down"));
    expect(local.store.get("starter")?.diskRevision).toBe(0);
    expect(local.store.snapshot()).toMatchObject({ connection: "ok", problem: undefined });

    // Refused: the reason is the problem, until a write goes through.
    local.disk.delete("starter");
    await local.store.update("starter", { files: { ...STARTER.files, "main.ts": "again" } });
    expect(local.store.snapshot().problem).toBe("starter: no such project in the local folder.");
  });

  it("takes a change on disk (the dev server's event): new files, counted in diskRevision — and not its own writes", async () => {
    const local = fakeLocalFolder({ projects: { starter: STARTER } });
    await local.store.ready;
    const seen: number[] = [];
    local.store.subscribe(() => seen.push(local.store.get("starter")?.diskRevision ?? -1));

    // Its own write, then the event a server without echo suppression would send: nothing taken.
    await local.store.update("starter", { files: { ...STARTER.files, "main.ts": "ours" } });
    local.emit(LOCAL_CHANGED_EVENT, { project: "starter", paths: ["main.ts"] });
    await local.store.reloadProject("starter");
    expect(local.store.get("starter")?.diskRevision).toBe(0);

    // Someone else's.
    local.changeOnDisk("starter", { ...STARTER.files, "main.ts": "theirs" }, "Retitled");
    await vi.waitFor(() => expect(local.store.get("starter")?.diskRevision).toBe(1));
    expect(local.store.get("starter")).toMatchObject({ title: "Retitled", files: { "main.ts": "theirs" } });
    expect(seen.at(-1)).toBe(1);

    // A project made on disk joins; one deleted there goes.
    local.changeOnDisk("fresh", { "main.ts": "f" });
    await vi.waitFor(() => expect(local.store.list().map((project) => project.id)).toEqual(["fresh", "starter"]));
    local.changeOnDisk("fresh", null);
    await vi.waitFor(() => expect(local.store.list().map((project) => project.id)).toEqual(["starter"]));
    // An event that names no project is let be.
    local.emit(LOCAL_CHANGED_EVENT, null);
    local.emit(LOCAL_CHANGED_EVENT, { paths: [] });
  });

  it("reads again after a change of the page's queued behind a read, so its newer edit isn't overwritten", async () => {
    const local = fakeLocalFolder({ projects: { starter: STARTER } });
    await local.store.ready;
    local.disk.get("starter")!.files["lib/a.ts"] = "theirs";
    const reading = local.store.reloadProject("starter");
    // The page's edit lands while the read is out.
    const saving = local.store.update("starter", { files: { ...STARTER.files, "main.ts": "mine" } });
    await Promise.all([reading, saving]);
    await vi.waitFor(() => expect(local.store.get("starter")?.diskRevision).toBe(1));
    expect(local.disk.get("starter")?.files).toEqual({ "main.ts": "mine", "lib/a.ts": "theirs" });
    expect(local.store.get("starter")?.files).toEqual({ "main.ts": "mine", "lib/a.ts": "theirs" });
  });

  it("deletes a project, and puts it back when the server didn't", async () => {
    const local = fakeLocalFolder({ projects: { starter: STARTER, other: { files: { "main.ts": "o" } } } });
    await local.store.ready;
    await local.store.remove("other");
    expect(local.disk.has("other")).toBe(false);
    expect(local.store.list().map((project) => project.id)).toEqual(["starter"]);
    local.setDown(true);
    await local.store.remove("starter");
    expect(local.store.list().map((project) => project.id)).toEqual(["starter"]);
  });

  it("reads everything again when the dev server's socket is back after being down — not on its first connect", async () => {
    const local = fakeLocalFolder({ projects: { starter: STARTER } });
    await local.store.ready;
    const refresh = vi.spyOn(local.store, "refresh");
    local.emit("vite:ws:connect");
    expect(refresh).not.toHaveBeenCalled();
    local.setDown(true);
    await local.store.reloadProject("starter");
    expect(local.store.snapshot().connection).toBe("down");
    local.setDown(false);
    local.emit("vite:ws:connect");
    expect(refresh).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(local.store.snapshot().connection).toBe("ok"));
  });
});
