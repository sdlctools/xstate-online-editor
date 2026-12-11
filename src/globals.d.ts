/** The app's version, from `package.json` — defined by `vite.config.ts`. */
declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  /** `"1"` under `yarn local` (`.env.local-folder`): the Local folder is on (`views/machines/projects/localFolder.ts`). */
  readonly VITE_XSTATE_EDITOR_LOCAL?: string;
}
