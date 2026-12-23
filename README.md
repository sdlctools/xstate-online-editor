# xstate-online-editor

**xstate-online-editor** is a spike of authoring and simulating XState machines in a browser: how we manage XState
machines in an online editor. A project is a folder of TypeScript files (multi-file) whose entry, `main.ts`, exports
the machine; the editor writes it in Monaco (TypeScript across the project's files, XState's own types), draws it (the
statechart laid out by ELK in the Graph view, the Map, the Linear view, the Flow view) and runs it in a simulator seen from any of its
actors (the actor picker), its controls grouped by the events' namespaces, with an Input tab for a machine that declares its input and a Context tab for what
it remembers (keys and values, what the last event changed marked; or JSON). It ships example projects (`examples/`:
Runtime v2, Runtime v1, a starter, an orchestrator), read only, and keeps the reader's own clones of them in the
browser (IndexedDB) — or, run locally with `yarn local`, in a folder on disk. Everywhere projects live in folders, as on
disk: a project is a folder holding `project.json`, folders nest at any depth, and a project moves between the browser
and the disk as it is. The page's trail links to each folder's page: its folders and projects as cards (each project's
map drawn small), where **New folder** makes one (there only), and each folder's ⋮ (there and in the sidebar) renames, moves and
deletes it.

Its sibling is **agentic-state**, the coming product that executes such machines on a server: a Django backend, a
React frontend, and the machines run server-side by XState in a Node service. This editor is its design tool: the
machines are written and simulated here, and executed there. The npm name `agentic-state` belongs to that project;
this one is `xstate-online-editor`, and `private` (never published).

React 19 + TypeScript 7 (Vite 8), MUI 9, react-router 8, i18next (English and Hebrew, right to left), XState 5,
Vitest 5.

## Running it

Node 24 and Yarn classic (1.x, `yarn.lock`; don't mix in npm).

```bash
yarn              # install
yarn dev          # http://127.0.0.1:8892 (strictPort; `yarn dev --port <n>` for another)
yarn test:run     # every test once; `yarn test` watches, `test:unit` / `test:ui` one group
yarn lint         # oxlint
yarn build        # type-check (tsc -b, the examples included), then the production build into dist/
yarn theme:bootstrap ocean   # a new theme: its file, its registry entry, its name in both catalogs
```

### Projects in a local folder — `yarn local`

The online version is front only: your projects live in the browser (IndexedDB). Run locally, the studio can also
keep them **in a folder on disk**, where any editor (or a coding assistant) can work on them too:

```bash
yarn local                                  # http://127.0.0.1:8892, projects in ./local-projects/ (gitignored, made when missing)
XSTATE_EDITOR_DIR=~/machines yarn local     # another folder: absolute, or relative to the repo
yarn local --port 8893                      # Vite's flags pass on
```

`yarn local` is `vite --mode local-folder` (`.env.local-folder` sets `VITE_XSTATE_EDITOR_LOCAL=1`; the mode is not
named `local`, which would collide with Vite's `.env.local`). `XSTATE_EDITOR_DIR` can also go in
`.env.local-folder.local`. The sidebar gets a **Local folder**: each folder holding a `project.json`
(`{ "title": "…" }`) is a project, at any depth — the folders on the way group projects in the sidebar too
(`team/drafts/starter` opens at `/local/team/drafts/starter/main.ts`). **Clone** on an example, and **Copy to… /
Move to…** on a project, ask which place and folder: the same `project.json` and files land there. A project there is
edited and saved like one of My projects, moved to another folder from its menu (**Move to folder**, which renames
its folder on disk), and when one of its files changes on disk, the open project reloads. The dev server reads and writes the folder through `/__xstate-online-editor/`, for its own page on this
machine only (`.claude/rules/local-folder.md`); `yarn dev` and `yarn build` have none of it.

## What is where

| Path | What |
|---|---|
| `examples/` | The shipped projects, in folders (`basics/starter/`): a project is a folder holding `project.json` (title, description) and its `.ts` files, type-checked by `tsc -b` (`examples/tsconfig.json`). |
| `src/views/machines/runtime-v2/` | The studio's page, at `/`; it builds on `projects/` (loader, editor, shipped examples, the store), `runtime-v1/` (actors, session), `playground-tabs/` (sidebar, controls, Graph / Status / Context / Snapshot tabs; Context in two: `ValueTree.tsx`, or JSON), `playground/` (compile, chart model and layout, statechart), `linear/`, `flow/`, `map/`. |
| `docs/input.md` | What a machine is given when it starts, chosen in the simulator: its `meta.input` and the Input tab (`src/views/machines/input/`). |
| `docs/flow-view.md` | The Flow view, and what a machine may say for it (`meta.flow`, `description`). |
| `src/views/main/` | The shell: layout, sidebar, page titles and head, focus. |
| `src/theme/`, `src/design-system/` | The theme provider and switches; the themes, the theme builder, the components and patterns (`docs/design/`). |
| `src/locales/en.ts`, `he.ts` | The catalogs; `he` is typed as `typeof en`. |
| `src/test/` | Vitest setup and helpers. |
| `plugins/` | The dev server's own plugins: the Local folder's storage (`yarn local`). |

`CLAUDE.md` and `.claude/rules/` have the conventions.

## Where it came from

xstate-online-editor began as the app spike of **Settle** (the declared state machines of jira-sdlc,
`sdlctools/jira-sdlc-machines`): its `app/` folder on the branches `spike/settle-app` (spike v2) and `spike/settle-v3`
(spike v3, which this is), extracted with its history kept. It was first called agentic-state; that name moved to the
server-side product above, and the repository was renamed (`sdlctools/agentic-state` → `sdlctools/xstate-online-editor`).
It no longer depends on Settle; the dependency goes the other way: Settle is to use xstate-online-editor, its machines
coming back as projects the editor opens.

## License

Apache-2.0: see `LICENSE` and `NOTICE`.
