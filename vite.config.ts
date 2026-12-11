import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { searchForWorkspaceRoot, type Plugin } from 'vite'
import { configDefaults, defineConfig } from 'vitest/config'
import { localFolderStaysOut, localProjectsStorage } from './plugins/localProjectsStorage.ts'

const nodeModules = fileURLToPath(new URL('./node_modules', import.meta.url))

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

/**
 * The app's addresses of the shipped examples, `/examples/<project>/<file>`, are also the files on disk
 * (`examples/<project>/<file>`), which the dev server would serve as they are when a page is loaded there (a reload, a
 * link opened in a tab). A page load (`Accept: text/html`) there gets the app instead; the app's own reads of the
 * files (`import.meta.glob`, `?raw`) ask for no HTML and still get them. The build copies no example into `dist/`, so
 * only the dev server needs this.
 */
const examplesAreAddresses = (): Plugin => ({
  name: 'examples-are-addresses',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      if (req.method === 'GET' && req.url?.startsWith('/examples/') && (req.headers.accept ?? '').includes('text/html')) req.url = '/index.html'
      next()
    })
  },
})

// https://vite.dev/config/
export default defineConfig({
  /*
    The Local folder (`yarn local`, `.claude/rules/local-folder.md`): its storage on the dev server, mounted only when
    `VITE_XSTATE_EDITOR_LOCAL=1`; and the build's check that none of its code ships.
  */
  plugins: [react(), examplesAreAddresses(), localProjectsStorage(), localFolderStaysOut()],
  // The footer's version (`src/globals.d.ts`). Vitest honours `define` too.
  define: { __APP_VERSION__: JSON.stringify(version) },
  /*
    Pre-bundle what every screen imports, not only what `index.html` reaches:
    Runtime v2 is a lazy route, so without this its imports are found on its
    first visit, Vite re-optimises, and that first load fails ("Outdated
    Optimize Dep") until a reload.
  */
  optimizeDeps: { entries: ["index.html", "src/**/*.tsx", "!src/**/*.test.tsx", "!src/test/**"] },
  /*
    The dev server serves files only from inside the workspace. The console
    theme's font files are served out of `node_modules`; where `node_modules`
    is a link to another checkout's (a git worktree), its real path is
    outside, so it is allowed by name. In a plain clone it adds nothing.
  */
  /* xstate-online-editor runs on 127.0.0.1:8892, and nowhere else if that is taken (`yarn dev --port <n>` for another). */
  server: {
    host: '127.0.0.1',
    port: 8892,
    strictPort: true,
    fs: {
      allow: [searchForWorkspaceRoot(process.cwd()), ...(existsSync(nodeModules) ? [realpathSync(nodeModules)] : [])],
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    /*
      Vitest's default is 5 s per test; a screen rendered through the whole
      shell under full parallelism can come close on a loaded machine. A real
      hang still fails.
    */
    testTimeout: 20000,
    /*
      Fake timers leave `setImmediate` real: jsdom (31+) queues a <style>
      element's load task through it, so faking it would count every style
      emotion inserts as a pending timer and hold those tasks back. Vitest's
      default list (every timer but nextTick and queueMicrotask) without it,
      as `toFake` (a test's own `toFake` replaces it; `toNotFake` would clash).
    */
    fakeTimers: {
      toFake: [
        'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'hrtime', 'performance',
        'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'Intl', 'Temporal',
      ],
    },
    /*
      Two groups, split by file name so no test moves to join one:
      - `unit`: every `*.test.ts` — pure logic; none renders (`yarn test:unit`); `plugins/`' too.
      - `ui`: every `*.test.tsx` — components and screens on jsdom (`yarn test:ui`).
      `yarn test:run` runs both once; `yarn test` watches.
    */
    projects: [
      { extends: true, test: { name: 'unit', include: ['src/**/*.test.ts', 'plugins/**/*.test.ts'] } },
      { extends: true, test: { name: 'ui', include: ['src/**/*.test.tsx'] } },
    ],
    exclude: [...configDefaults.exclude],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/test/**',
        // The bootstrap: nothing renders it, and a test that did would only be
        // asserting that React mounts.
        'src/main.tsx',
        // Type-only modules emit no runtime code, so v8 would score them 0%.
        'src/**/*.d.ts',
      ],
    },
  },
})
