# xstate-online-editor's stack

Pattern: vite-spa, plus the Local folder: the dev server runs in `yarn local`'s mode, and each instance gets its own
copy of the main checkout's `local-projects/`.
Written by /stack:build on 2026-12-15 from `stack.d/STACK.md` at bb2aec6; the human's answers: run the trial (the
survey's answers are in `STACK.md`: `yarn local` in every instance, `local-projects/` copied in, `node_modules`
installed per checkout).

| File | What it holds |
| -- | -- |
| `../stack` | the verbs, each a list of named steps; the main checkout and instance N side by side |
| `resources.conf` | the host resources: the name prefix, the four instance ranges, the port block, the main checkout's port (`MAIN_WEB_PORT=8892`) |
| `STACK.md` | the survey's document: what the app is, what each copy gets, and its `Members:` line (`none`: a single repo) |
| `lib.sh` | generic helpers (the stack plugin's example, unchanged): `step`, `read_conf`, the ranges, the owner record, `--instance auto`'s numbers, the members, services by PID file, HTTP waits |
| `main.sh` | the main checkout's verbs, `clone`, `discard` and `update`, generic (unchanged); `./stack` supplies update's hooks |

## Services

| Service | Runs | Main checkout | Instance N | Ready when |
| -- | -- | -- | -- | -- |
| web (the app, its HMR socket, the Local folder's storage) | `yarn local --host 127.0.0.1 --port <port> --strictPort` (`vite --mode local-folder`); in an instance with `XSTATE_EDITOR_DIR=local-projects` | `MAIN_WEB_PORT` (8892) | `PORT_BASE + (N - 1) × PORTS_PER_INSTANCE` (23168 + N − 1) | `GET /` → 200 and `GET /__xstate-online-editor/tree` → 200 |

`yarn dev` (the same server without the Local folder) and `yarn preview` are not run by the stack.

## What an instance shares and what it gets

| Asset | Shared or isolated | Why | How |
| -- | -- | -- | -- |
| the port | isolated | two processes can't bind one port; `strictPort` makes a clash fail | the first of the instance's ports |
| `node_modules` | isolated | Vite's pre-bundle cache is in `node_modules/.vite`; a branch can change the lockfile | `yarn install --frozen-lockfile` in the checkout, from Yarn's offline cache |
| `local-projects/` (the Local folder) | copied | the person tries a change against their own projects; a branch's writes never reach the main checkout's files | copied once from the main checkout (none there: the dev server makes an empty one); `XSTATE_EDITOR_DIR=local-projects` in the server's environment, so an env file or the shell can't point it elsewhere |
| browser storage (IndexedDB, localStorage) | isolated by itself | each port is its own origin | nothing to do: an instance's My projects start empty |

In the main checkout `./stack start` runs `yarn local` as the person does, with their `XSTATE_EDITOR_DIR` (the shell's,
or `.env.local-folder.local`'s) kept. Its PID file and log are in `.stack/` (git-ignored); an instance's are in its
home (`STACK_INSTANCE_HOME`, else `~/.local/state/xstate-online-editor/iN`), and `teardown` removes all of it but the
logs, and frees N. The checkout's `node_modules/` and `local-projects/` go with the checkout.

## Seed data

none (the Local folder's copy above is the only data an instance gets).

## Ignored files the app needs

| Path (in the main checkout) | Secret? | How the instance gets it | Per-instance keys rewritten |
| -- | -- | -- | -- |
| `local-projects/` | no | copied once (`cp -a`) | none: `XSTATE_EDITOR_DIR` is set in the environment |

No env file is copied: `.env.local-folder` is committed, and the app has no secrets.

## Shared services that must already run

none.

## Host prerequisites

The step "Check the host" (in `bootstrap` and `start`) says what's missing.

| What | Check |
| -- | -- |
| Node 24 and Yarn classic through fnm (`NODE_BIN` overrides the path) | `$NODE_BIN/node` and `$NODE_BIN/yarn` are executable, and `node --version` is 24 or later |
| curl, `ss` (iproute2), `setsid` (util-linux) | `command -v` each |

## Trial notes

none.
