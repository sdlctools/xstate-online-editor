/**
 * **The bare modules' declarations, read raw** for the Code tab's TypeScript (`editorSetup.ts`'s `extraLibsOf`): the
 * app's own installed `xstate` (every `.d.ts` under `dist/`, the files its `exports` name as its types and what they
 * import) and the repo's `engine/evaluator.d.mts` (`@settle/evaluator`). Imported by `monacoHost.ts` only, so the
 * text (some 300 kB) is in the editor's lazy chunk, not the page's.
 */
import evaluatorTypes from "../../../../../engine/evaluator.d.mts?raw";

import { extraLibsOf } from "./editorSetup";

const XSTATE_TYPES = import.meta.glob<string>("/node_modules/xstate/dist/**/*.d.ts", { eager: true, query: "?raw", import: "default" });

/** Every extra library the models' TypeScript reads. */
export const EDITOR_EXTRA_LIBS = extraLibsOf(XSTATE_TYPES, evaluatorTypes);
