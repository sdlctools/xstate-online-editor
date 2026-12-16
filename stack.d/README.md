# xstate-online-editor's stack

Pattern: vite-spa, plus the Local folder (`yarn local`): each instance's dev server mounts its own `local-projects/`,
copied in from the main checkout.
Written by /stack:build on 2026-12-16 from `stack.d/STACK.md` at 4185058; the human's answers: run the trial (yes).
The document left nothing else open.

| File | What it holds |
| -- | -- |
| `../stack` | the verbs, each a list of named steps; the main checkout and instance N side by side |
| `resources.conf` | the host resources: the name prefix, the four instance ranges, the port block, the main checkout's port (`MAIN_WEB_PORT`) |
| `stack.conf` | the survey's machine-read values: `MEMBERS=none` (a single repo), the base and production branch, the release's bump and members |
| `STACK.md` | the survey's document, for people: what the app is, what each copy gets, and why |
| `lib.sh` | generic helpers (the stack plugin's, unchanged): `step`, `read_conf`, the ranges' check, the owner record, `--instance auto`'s numbers, services by PID file, ports, HTTP waits |
| `main.sh` | the main checkout's verbs, `clone`, `discard` and `update`, generic (the stack plugin's, unchanged); `./stack` supplies update's hooks |

## Services

| Service | Runs | Main checkout | Instance N | Ready when |
| -- | -- | -- | -- | -- |
| web | `yarn local --host 127.0.0.1 --port <port> --strictPort` (`vite --mode local-folder`); in an instance with `XSTATE_EDITOR_DIR=local-projects` | `MAIN_WEB_PORT` (8892) | `PORT_BASE + (N - 1) × PORTS_PER_INSTANCE` (23168 + N − 1) | `GET /` → 200 and `GET /__xstate-online-editor/tree` → 200 (the Local folder is mounted) |

`yarn dev` (the same server without the Local folder) is not what the stack runs: an instance has every feature.
`update` restarts web only when `package.json` or `yarn.lock` changed (after `yarn install`); Vite hot-reloads the
code and restarts itself on `vite.config.ts`, `plugins/` and `.env.local-folder`. Web is never busy (a dev server
holds no work) and there is nothing to migrate.

## What an instance shares and what it gets

| Asset | Shared or isolated | Why | How |
| -- | -- | -- | -- |
| the port | isolated | two processes can't bind one port; `strictPort` makes a clash fail | the first of the instance's ports |
| `node_modules` | isolated | Vite's pre-bundle cache is in `node_modules/.vite`; a branch's lockfile change must not reach main | `yarn install --frozen-lockfile --prefer-offline` in the checkout (skipped by Yarn when up to date) |
| Local folder (`local-projects/`) | copied in | the person tests a change against their own projects; a branch's writes can't reach theirs | the main checkout's `local-projects/` copied once (`cp -a`) when the checkout has none; `XSTATE_EDITOR_DIR=local-projects` set in the server's environment. It stays with the checkout (teardown leaves it: it may hold the person's edits) |
| browser storage (IndexedDB, localStorage) | isolated by itself | each port is its own origin | nothing to do: an instance's My projects start empty |
| `.env.local-folder` | committed | it only turns the Local folder on | comes with the checkout |

## Seed data

none (no database; My projects live in the browser, per origin).

## Ignored files the app needs

| Path (in the main checkout) | Secret? | How the instance gets it | Per-instance keys rewritten |
| -- | -- | -- | -- |
| `local-projects/` | no | copied once (`cp -a`) | none (`XSTATE_EDITOR_DIR` is set in the environment) |

## Shared services that must already run

none. The main checkout's PID files and logs are in `.stack/` (git-ignored); an instance's are in its home
(`STACK_INSTANCE_HOME`, else `~/.local/state/xstate-online-editor/iN`), and `teardown` removes all of it but the
logs, and frees N.

## Host prerequisites

The step "Check the host" (in `bootstrap` and `start`) says what's missing.

| What | Check |
| -- | -- |
| Node 24 through fnm (`NODE_BIN` overrides the path) | `$NODE_BIN/node --version` is `v24.*` |
| Yarn classic 1.x through fnm | `$NODE_BIN/yarn --version` is `1.*` |
| curl, `ss` (iproute2), `setsid` (util-linux) | `command -v` each |

## Trial notes

none
