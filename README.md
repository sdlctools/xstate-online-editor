# agentic-state

**agentic-state** is a browser studio for multi-file XState projects. A project is a folder of TypeScript files whose
entry, `main.ts`, exports the machine; the studio edits it in Monaco (TypeScript across the project's files, XState's
own types), draws it (the statechart laid out by ELK in the Graph view, the Map, the Linear view) and runs it in a
simulator seen from any of its actors (the actor picker), its controls grouped by the events' namespaces. It ships
example projects (`examples/`: Runtime v2, Runtime v1, a starter, an orchestrator), read only, and keeps the
reader's own clones of them in the browser (IndexedDB). Later it is meant to become the agentic runtime itself.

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

## What is where

| Path | What |
|---|---|
| `examples/` | The shipped projects: a folder each, `agentic-state.json` (title, description, group) and its `.ts` files, type-checked by `tsc -b` (`examples/tsconfig.json`). |
| `src/views/machines/runtime-v2/` | The studio's page, at `/`; it builds on `projects/` (loader, editor, shipped examples, the store), `runtime-v1/` (actors, session), `playground-tabs/` (sidebar, controls, Graph / Status / Context / Snapshot tabs), `playground/` (compile, chart model and layout, statechart), `linear/`, `map/`. |
| `src/views/main/` | The shell: layout, sidebar, page titles and head, focus. |
| `src/theme/`, `src/design-system/` | The theme provider and switches; the themes, the theme builder, the components and patterns (`docs/design/`). |
| `src/locales/en.ts`, `he.ts` | The catalogs; `he` is typed as `typeof en`. |
| `src/test/` | Vitest setup and helpers. |

`CLAUDE.md` and `.claude/rules/` have the conventions.

## Where it came from

agentic-state began as the app spike of **Settle** (the declared state machines of jira-sdlc,
`sdlctools/jira-sdlc-machines`): its `app/` folder on the branches `spike/settle-app` (spike v2) and `spike/settle-v3`
(spike v3), extracted with its history kept. It no longer depends on Settle; the dependency goes the other way:
Settle is to use agentic-state, its machines coming back as projects the studio opens.

## License

Apache-2.0: see `LICENSE` and `NOTICE`.
