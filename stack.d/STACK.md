# Stack: xstate-online-editor

Written by /stack:survey on 2026-12-15 from development at e6ddb1d, surveyed again on 2026-12-16 from development at
bb2aec6.

## What it is

A browser editor for XState machines: React, MUI and Monaco, served by Vite. A project is a folder of TypeScript
files. The browser loads it (sucrase), draws it (ELK) and runs it, with no backend. Projects live in three places.
The shipped examples are read-only and bundled from `examples/`. My projects are in the browser's IndexedDB
(database `xstate-online-editor`), which belongs to the page's origin, so each port has its own. The Local folder
is dev only (`yarn local`): projects in a folder on disk, read and written through a handler the Vite dev server
mounts under `/__xstate-online-editor/` (`plugins/localProjectsStorage.ts`), with live reload when a file changes
on disk. There is no database, queue or other service. The one process is the Vite dev server.

## Project type

The repo layout is `single`: there is no `.gitmodules` and no nested repo, so there are no members (`stack.d/stack.conf`
records `MEMBERS=none`). It holds one app (`src/`), plus `plugins/` (the dev server's Local folder handler) and
`examples/` (the shipped projects, type-checked by `tsc -b`).

The run pattern is `vite-spa`: one Vite dev server and no backend of its own. The Local folder's storage is a Vite
plugin inside that server, not a separate process.

## Branches

Features merge into `development` (the base), and `main` is what is released (production); `stack.d/stack.conf`
records them. Read from the repo, not asked: origin's default branch is `development`; `cut-release.yml` cuts
`release/v<next>` from `development` and opens its draft pull request into `main`; `release.yml` tags and releases on
every push to `main` and opens the back-merge pull request `main` → `development`. jira-sdlc's `.jst/jira-sdlc-tools.env`
(`DEFAULT_BASE_BRANCH=development`, `PRODUCTION_BRANCH=main`) says the same; `stack.conf` is now the record.

Hotfixes: `hotfix/<name>` is cut from `main` and its pull request goes into `main`; the merge is a patch release
(`release.yml` tags it), merged back into `development` by the back-merge pull request.

## Components

| Component | What it does | Runs as | Listens on (main) | Ready when |
| -- | -- | -- | -- | -- |
| web | the app, its HMR socket, and the Local folder's storage under `/__xstate-online-editor/` | `yarn local --port <port>` (`vite --mode local-folder`, which reads the committed `.env.local-folder`: `VITE_XSTATE_EDITOR_LOCAL=1`) | `127.0.0.1:8892` (`vite.config.ts`: `host: '127.0.0.1'`, `port: 8892`, `strictPort: true`) | `GET http://127.0.0.1:<port>/` → 200 (HTML), and `GET http://127.0.0.1:<port>/__xstate-online-editor/tree` → 200 JSON (the Local folder is mounted). A GET needs no `Origin`, and the `Host` must be loopback |
| preview | `vite preview` of `dist/`, by hand | `yarn preview` | Vite's default (4173) | not run by the stack |

`yarn dev` is the same server without the Local folder. It is not what the stack runs (decided below).

## Resources in two places

Each cell: **shared**, **own copy**, **copied in**, or **absent**, and how, in a few words.

| Resource | Main checkout | Another checkout (instance N) | Why |
| -- | -- | -- | -- |
| Dev server port | 8892 (`strictPort`) | own copy: the instance's port from the block, passed as `--port <port>` | two servers can't share a port. `strictPort` makes a clash fail instead of drifting to the next port |
| Dev server mode | `yarn local` (the main checkout has a `local-projects/`, so the human uses it) | own copy: `yarn local` | every feature works in an instance, the Local folder included *(answered)* |
| Local folder (`XSTATE_EDITOR_DIR`) | `local-projects/` in the checkout (gitignored, 9 projects, about 172 KB) | copied in: the main checkout's `local-projects/` copied into the worktree's `local-projects/` at setup. The stack sets `XSTATE_EDITOR_DIR=local-projects` in the server's environment, so it is the worktree's own whatever the shell or an env file says | the human can test a change against their own projects. A branch's change to the on-disk format or to the handler's writes can't reach the main checkout's files *(answered)* |
| Browser storage (IndexedDB `xstate-online-editor` v2, localStorage `xstate-online-editor.*`, `app.*`) | the browser's data for origin `http://127.0.0.1:8892` | own copy, by itself: the origin `http://127.0.0.1:<port>` has its own, empty at first. The stack does nothing for it | the browser keeps storage per origin, and the port is part of the origin. It can't be copied in from the stack, and doesn't need to be |
| `node_modules` | installed (`yarn`) | own copy: `yarn install --frozen-lockfile`, from Yarn's offline cache | Vite keeps its pre-bundle cache in `node_modules/.vite`, so a shared folder would mix two dev servers' caches. A branch's lockfile change must not reach main *(answered)* |
| Env files | `.env.local-folder` (committed). No `.env.local-folder.local` or other ignored `.env*` in the main checkout | absent: the committed `.env.local-folder` comes with the checkout, nothing is copied in | the only setting an instance needs (`XSTATE_EDITOR_DIR`) is set by the stack |
| `dist/` | from `yarn build` (gitignored) | own copy, made by `yarn build` when needed | built from the branch's code |
| Secrets | none | absent | the app uses no keys or accounts. `.jst/jira-sdlc-tools.local.env` is the jira-sdlc host's, not the app's |

## Diagram

```mermaid
flowchart LR
  subgraph main["Main checkout"]
    m_browser["browser, origin 127.0.0.1:8892"] --> m_web["vite dev server :8892, yarn local"]
    m_browser --> m_idb[("IndexedDB of :8892")]
    m_web --> m_lp[("local-projects/")]
    m_web --> m_nm["node_modules"]
  end
  subgraph inst["Another checkout (instance N)"]
    i_browser["browser, origin 127.0.0.1:port"] --> i_web["vite dev server :port, yarn local"]
    i_browser --> i_idb[("own IndexedDB, empty")]
    i_web --> i_lp[("own local-projects/, copied from main")]
    i_web --> i_nm["own node_modules, yarn install"]
  end
```

## Instances and ports

The project's decisions, which `/stack:build` writes into `stack.d/resources.conf`. Adjust them on the survey's pull
request. The ranges are `stack-resources.sh propose`'s defaults.

| Decision | Value | Why |
| -- | -- | -- |
| Issues' worktrees | `16-31` | the default: sixteen at once |
| Playgrounds | `8-15` | the default |
| Jobs | `4-7` | the default |
| Trials | `2-3` | the default |
| Long-running services | 1: web (the Vite dev server) | the only thing an instance reaches by address. The Local folder's storage and HMR are on the same port |
| Ports per instance | 1 | 1 is already a power of two. A service added later recomputes `resources.conf` |

The main checkout keeps its own port, 8892 (from `vite.config.ts`), outside the instances' block.

## What the stack needs from the host

- **Ports**: one per instance, offset 0 = web (the Vite dev server, its HMR socket and the Local folder's storage).
  The server binds `127.0.0.1` only (`vite.config.ts`), so the port is checked on loopback. It is passed as
  `yarn local --port <port>`. `strictPort` stays on, so a taken port fails the start.
- **Test servers take a free port, outside the block**: Vitest runs on jsdom, and the one test with a real server
  (`plugins/localProjectsStorage.test.ts`) listens on port 0 on `127.0.0.1`, so the OS picks it. The CLAUDE.md browser
  check (a headless Playwright script, kept outside the repo) is pointed at the instance's own dev server.
- **No subnet**, and no containers, networks, volumes or compose projects: the stack makes no names on the host.
- **Files it makes in a worktree**: `node_modules/` (installed) and `local-projects/` (copied from the main
  checkout). Both are gitignored.
- **Environment for the server**: `XSTATE_EDITOR_DIR=local-projects`, so the Local folder is the worktree's own.
  Vite's `loadEnv` lets the process environment win over env files, and the path is relative to the checkout.
- **Prerequisites**: Node 24 (from `fnm` on the author's machine), Yarn classic 1.22 (`yarn.lock` v1). Never
  `npm install`, which would write a `package-lock.json`.
- **Shared services the main checkout must have running**: none.
- **Existing `stack.d/resources.conf`**: none.

## What can be checked with nothing running

With `node_modules` installed and no server running, these all work:

- `yarn lint` (oxlint)
- `yarn test:run` (both Vitest groups, `unit` and `ui`, on jsdom; the Local folder's plugin tests use temp folders
  and their own `node:http` server on a free port), `yarn test:unit`, `yarn test:ui`, `yarn test:coverage`
- `yarn build` (`tsc -b`, the tests and the examples included, then `vite build` into `dist/`)

CI (`.github/workflows/ci.yml`) runs `yarn install --frozen-lockfile`, `yarn lint`, `yarn test:run` and `yarn build`,
with no services. Only the browser check (Playwright against the dev server) needs the instance's web running.

## Changes to the existing stack

none. There is no `./stack`, no `stack.d/`, and no per-checkout hook (`.jst/` holds only jira-sdlc's settings,
`jira-sdlc-tools.env`, and its ignored `jira-sdlc-tools.local.env`. There is no `bootstrap.sh` or `teardown.sh`).

## Before the build

none.

## Open questions

none.

## Notes

- `vite.config.ts`'s `server.fs.allow` comment allows a `node_modules` symlinked from another checkout. Instances get
  their own `node_modules` instead, so the stack doesn't need that. It is harmless (in a plain checkout it adds
  nothing), so it can stay.
- An instance's My projects (IndexedDB) start empty, because the origin is new. To see the human's projects there,
  use the Local folder (copied in) or Clone from the examples.
- `.jst/` is untracked in the main checkout (`jira-sdlc-tools.env` is meant to be committed, and its `.gitignore`
  keeps the `.local.env` out). That is the host's, and it is outside this stack.
- The repo's own release workflows (`cut-release.yml`, `release.yml`) are not the stack plugin's: they name
  `development` and `main` themselves and don't read `stack.d/stack.conf`. They agree with it today. `release.yml`
  releases a push to `main` only when `package.json`'s version isn't tagged yet, so a hotfix's branch bumps the patch
  version itself for its merge to be released.

## Release

`/stack:release` hasn't run here. Until it does, `stack.d/stack.conf` holds the survey's defaults: `RELEASE_BUMP=minor`
and `RELEASE_MEMBERS=none` (a single repo has no member to release). The repo's own Cut release asks the bump each time
(patch, minor or major). No release credential beyond the workflows' built-in `GITHUB_TOKEN`.

## Changes

- 2026-12-15 /stack:survey: written.
- 2026-12-16 /stack:survey: surveyed again for stack contract 4: `stack.d/stack.conf` added (members, branches,
  release defaults), the *Members* line moved there, *Branches* and *Release* added. Nothing else in the repo changed
  since the first survey, so every decision stands.
