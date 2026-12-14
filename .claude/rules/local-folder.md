---
paths:
  - "plugins/localProjectsStorage*.ts"
  - "src/views/machines/projects/localFolder*.ts"
  - "src/test/fakeLocalFolder.ts"
  - "src/views/machines/runtime-v2/LocalFolder.test.tsx"
  - ".env.local-folder"
---

# The Local folder — optional, dev-only

Loaded when you work on the Local folder: its storage plugin, its switch, client and store, its fake, its page test.
Ported from the MDX editor's storage (`~/projects/react-mdx-blog`: `plugins/mdxEditorStorage.ts`,
`src/mdxEditor/storageClient.ts`, `.claude/rules/mdx-editor.md`, on the author's machine): the same guards, other
routes, and a live reload the MDX editor hasn't.

## 1. What it is

Projects kept **in a folder on disk** instead of the browser, beside My projects (IndexedDB), **only under
`yarn local`**: the sidebar gets a third place, **Local folder** (its tooltip the folder's path). It is **the same
tree as every place's** (`src/views/machines/projects/projectPaths.ts`, imported by the plugin too, so the browser and
the disk judge a name alike): folders at any depth (`MAX_DEPTH`, 8, a project's own counted), empty ones too, and
**projects — a folder holding `project.json`** (`projectMeta.ts`: `{ "title", "description"?, "origin"? }`, kept as
the JSON object it is, unknown keys and all). A folder with only a `main.ts` is a folder, not a project. Never a
project in a project: a project's own folders are its files' (`lib/`, drawn inside it) and the empty ones it keeps. A project's id is its **path**
(`team/drafts/starter`), and so is its address (`/local/team/drafts/starter/main.ts`: `projectPaths.ts`' `addressOf`
tells the project from the file by the projects the store knows, so an address waits for the tree).

A project there is edited as one of My projects is (autosave, new / rename / delete file, rename / move / delete
project, its own folders — empty ones kept, as real folders — Reset changes when its `project.json` says the example it
came from, the robots, Monaco's models); the
sidebar's ⋮ on its folders renames, moves and deletes them on disk, a folder's page makes them (`folderActions.ts`, `FolderDialogs.tsx`);
**Clone** on an example, and **Copy to… / Move to…** on a project, ask which place and folder (`transfer.ts`: the same
`project.json` and files land there). A folder is the reader's until deleted: a project moved or deleted leaves the
folders it was in. A file changed on disk — another editor, a coding assistant — reloads the open project.

A folder from before the rename (agentic-state → xstate-online-editor) whose description is still `agentic-state.json`
(`LEGACY_META_FILE`) is a project too: its description read and written there, a delete removing it; it is reserved
like `project.json` (the handler and `fileNameProblem`), and never made anew. A clone's folder is named after the
example (`starter`, then `starter-2` …).

## 2. Running it — `yarn local`

`yarn local` is `vite --mode local-folder`: Vite reads `.env.local-folder` (committed, un-ignored in `.gitignore`:
`VITE_XSTATE_EDITOR_LOCAL=1`). The mode is **`local-folder`, not `local`**: a mode named `local` would read
`.env.local` as its mode file, Vite's per-machine override that every mode reads. Same port (8892) unless
`--port` (`yarn local --port 8893`); a custom mode skips `.env.development` (the repo has none).

**The folder** is `XSTATE_EDITOR_DIR` — absolute, or relative to the repo; from the shell (`XSTATE_EDITOR_DIR=~/machines
yarn local`), `.env.local-folder` or `.env.local-folder.local` (gitignored) — else **`local-projects/`** in the repo
(gitignored). Made when missing. Outside the repo, it is added to the dev server's watcher.

The one switch, read twice:
- **The app**: `LOCAL_FOLDER_ENABLED` (`src/views/machines/projects/localFolder.ts` = `import.meta.env.DEV &&
  import.meta.env.VITE_XSTATE_EDITOR_LOCAL === "1"`, the variable typed in `src/globals.d.ts`). Under it, the store's
  chunk (`localFolderStore.ts` + `localFolderClient.ts`, the only code that knows the server's address) is loaded by
  `import()`; `localFolder.ts` (the switch, the types, the store once in) is all the rest of the app imports.
- **The dev server** mounts the storage only when `server.config.env.VITE_XSTATE_EDITOR_LOCAL === "1"`, never under
  Vitest (`plugins/localProjectsStorage.ts`, `apply: "serve"`).

Plain `yarn dev`, Vitest (mode `test`) and `vite preview` have neither: no Local folder in the sidebar, Clone goes
straight to My projects, `/local/…` goes home (the route is always in `routes.tsx`; the page sends it home), and
`/__xstate-online-editor/*` is Vite's HTML fallback. **A build is front only**: `DEV` is the literal `false`, the `import()` is
dropped with its chunk, and `localFolderStaysOut()` (the plugin's `apply: "build"` half, in `vite.config.ts`) **fails
the build** if any chunk names `/__xstate-online-editor` or `xstate-online-editor:local-changed`. Never set
`VITE_XSTATE_EDITOR_LOCAL=1` globally (`.env`, Vitest's config).

## 3. The storage, and its security model — `plugins/localProjectsStorage.ts`

A Vite plugin, not a separate process: `mountLocalFolder` puts `storageMiddleware` under **`/__xstate-online-editor/`** on the
dev server itself. The header comment has the shapes:

| Route | Does |
| --- | --- |
| `GET /tree` | `{ dir, folders, projects: [{ path, meta, files, folders? }] }`: every folder that is no project (empty ones too), every project with its `project.json`, its files' paths and its own empty folders (the deepest of each line) |
| `GET /projects/:path` | `{ path, meta, files: { file: text }, folders? }` (the path `%`-encoded or not; a file over 1 MB left out); 404 when it is no project |
| `POST /projects` `{ path, meta, files, folders? }` | A new project (the folders on the way made), its `project.json`, its files, its empty folders; 409 when anything is at that path |
| `PUT /meta` `{ path, meta }` | The project's `project.json` (or its old name), as sent |
| `POST /folders` `{ path }` | A folder (and the folders on the way); 409 when anything is there |
| `POST /moves` `{ from, to }` | A project or a folder renamed to `to`, with what it holds; 409 when anything is there; never into itself, into a project, or deeper than 8 for what it holds |
| `DELETE /entries` `{ path }` | A project: its files (the types below) and `project.json`, its folder when nothing else is left; a folder: each project in it so, then its folders left empty. Anything else stays (`left`) |
| `PUT /files` `{ project, path, content, overwrite? }` | 201 new, 200 over one (with `overwrite`), 409 without |
| `DELETE /files` `{ project, paths }` | All checked before any goes; the folders they leave empty stay, as a file system's |
| `PUT /project-folders` `{ project, folders }` | The project's empty folders as listed: each made (no link, no file on the way, inside the project); an empty one neither listed nor on the way to one removed — only an empty one |

No git route: the folder's history is the reader's (a git checkout or none), and the studio runs no git command.
`localFolderClient.ts` calls the same origin, as a place's storage (`spaceBackend.ts`' `ProjectSpaceBackend`, the
interface My projects' IndexedDB has too); every call answers a result (`done`, `exists`, `missing`, `project`,
`tree`, `refused` with the server's reason, `down` when nothing answers) and none throws. The dev server
listens on loopback, but **any page the developer has open on any site can make the browser send a request to
`127.0.0.1:8892`**, so:

| Guard | Against |
| --- | --- |
| `Host` must be loopback (`localhost`, `127.0.0.1`, `[::1]`, any port) | DNS rebinding |
| An `Origin`, when sent, must be the server's own (`http(s)://<Host>`); a `Sec-Fetch-Site`, when sent, `same-origin` | Another site reading or writing, another local port included |
| **Mounted ahead of Vite's CORS middleware** (Vite 8 runs it before plugins', reflecting any loopback origin): no `Access-Control-*` header is ever sent, a preflight under the prefix is the handler's (403 from elsewhere) | Another local port's preflight being granted |
| Every method but GET must carry an `Origin` and be `Content-Type: application/json` | A form post or a `no-cors` fetch (JSON forces a preflight, never granted) |
| Paths of folders and projects (`projectPaths.ts`' `pathProblem`): names, each a letter or digit, then `[A-Za-z0-9_.-]`, 64 at most, never `node_modules`; 8 deep at most; a folder that is a link, a folder on the way that is a link, a file or a project, is refused | Odd or escaping folders, a project inside a project |
| Paths relative to the project only: no absolute path, drive letter, `..`, `.`, empty part, backslash, NUL; no hidden part (`.git`), no `node_modules` | Writing outside the project, into its tooling |
| Types allow-list: `.ts`, `.tsx`, `.mts`, `.js`, `.mjs`, `.json`, `.md`; `project.json` only through its routes | Writing config or scripts |
| Symlinks resolved (`realpath`) and kept inside the project; a link to nothing refused; listing never follows a link | Escaping through a link |
| Body cap `MAX_BODY_BYTES` (5 MB) → 413, read only after the request was accepted | Memory |
| A delete checks every path before any goes; a write over a file needs `overwrite`; a project delete takes only the studio's files | Accidents |

Remember the rest of the dev server serves the checkout to loopback anyway; the guards are about **writes** and
**other sites**, not about a process on the same machine.

## 4. Live reload, and no loops

- **The server**: `changeNotifier` hears the watcher's `add` / `change` / `unlink` under the folder, keeps a project's
  files (its types, its `project.json`), drops what the handler wrote itself (`createWriteLog`: the path and its
  content for 3 s; still the same on disk = its own write; a move records every file it moves), and sends a burst of
  changes (150 ms) as one
  `server.ws.send({ type: "custom", event: "xstate-online-editor:local-changed", data: { project, paths } })` per project
  — the nearest folder on the way that is a project now; a folder of a project's own made or gone (`addDir`,
  `unlinkDir`, not the handler's: `FOLDER_MADE` in its log) is its project's change too. A file in none (its project moved or deleted, or one made),
  and a folder of the tree's made or gone (`addDir`, `unlinkDir`), is sent as `project: null`, and the store reads the
  whole tree again.
- **The store** (`projectSpace.ts`, the same as My projects'; `localFolderStore.ts` wires it to the dev server:
  `wireLiveReload` over `import.meta.hot`): the event reads the project again
  **in its queue** (after the writes under way) and takes it only when it differs from what the store knows is on
  disk (what it read or last wrote: `onDisk`), counting `diskRevision`; a read that ends while a change of the page's
  is still queued is made again after it. Its socket back after `down` reads everything again.
- **The page** (`useOpenProject.ts`): a new `diskRevision` of the open project reloads it as a reset does (the machine
  at once, the editor's text replaced). **The disk wins**: typing not saved yet (the 500 ms autosave) is dropped and a
  warning snackbar says so; a save already handed to the store finishes first, and the reread after it shows both.
- **Writes** send only what differs from `onDisk`, so one the server didn't take (`down`, `refused`: the Code tab's
  "Not saved to the local folder" line, with Retry) is sent with the next change, or by Retry (`refresh()`).

What a Local folder project lacks: **Reset changes** (no origin is recorded for a folder; nothing runs git). Its
delete dialogs say the files go from disk. The server gone: the sidebar folder's line and tooltip, and a page at
`/local/…` that can't open say "The local server isn't answering — is yarn local running?", with Retry.

## 5. Tests

`plugins/localProjectsStorage.test.ts` (real temp folders: the path guard, symlink attacks, who it answers, the tree
and every route and refusal — folders made, moved and deleted, a project in a project refused, `main.ts` alone no
project — the watcher's side and its echo log, the mount ahead of CORS, the build check, and the middleware behind a
real `node:http` server with the 413 cap; `plugins/**/*.test.ts` is in the `unit` group and `tsconfig.test.json`);
`localFolderStore.test.ts` (the client over a stubbed `fetch`, its routes and constants against the plugin's);
`projectSpace.test.ts` (the store over `src/test/fakeLocalFolder.ts` and the memory backend: loading, down, writes,
retries, folders, moves, live reload, the queue race, a project between places); `localFolder.test.ts` (the switch
under `vi.stubEnv` + `vi.resetModules()`); `runtime-v2/LocalFolder.test.tsx` (the page with a fake folder: the
sidebar, a nested project, a project edited, moved on disk and to My projects and back, Reset from its example, the
folders' ⋮, the disk winning, down states, Clone's choice of place and folder; and off). A test turns the Local folder
on with `resetLocalFolder(fakeLocalFolder(…).store)`; `src/test/setup.ts` turns it off.

## 6. Removing it

Delete `plugins/localProjectsStorage.ts` (+ test; `projectPaths.ts` stays, the app's), `src/views/machines/projects/localFolder*.ts` (+ tests),
`src/test/fakeLocalFolder.ts`, `runtime-v2/LocalFolder.test.tsx`, `.env.local-folder` and this file; the `local`
script; the two plugins in `vite.config.ts`; `plugins/**` in the unit group and the tsconfigs; the `ImportMetaEnv`
line in `src/globals.d.ts`; the `local` kind (`projectFiles.ts`), `localNavBranch` (`projectNav.ts`), its use in
`navBranches.ts`, `machineFiles.ts` and `places.ts`, the `local/*` route, the local parts of `useOpenProject.ts`,
`ProjectCodePane.tsx`, `ProjectDialogs.tsx`, `ProjectHeader.tsx`, `resetLocalFolder` in `setup.ts`; the
`nav.folders.local*`, `machines.projects.cloneTo`, `machines.projects.local` and `*.messageLocal` keys in both
catalogs; the sections in `CLAUDE.md` and `README.md`. `yarn test:run && yarn lint && yarn build`.
