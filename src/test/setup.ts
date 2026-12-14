import "@testing-library/jest-dom/vitest";
import { afterEach, vi } from "vitest";
import { cleanup, configure } from "@testing-library/react";

// i18next is initialised by importing it, as `main.tsx` does: a component's
// `useTranslation` finds the catalogs whether or not its test imports it.
import i18n from "../i18n";
import { resetLocalFolder } from "../views/machines/projects/localFolder";
import { resetMachineFiles } from "../views/machines/projects/machineFiles";
import { resetMyProjects } from "../views/machines/projects/myProjects";
import { closeFolderDialog } from "../views/machines/projects/folderActions";

/*
  How long a `findBy…` / `waitFor` waits: 5 s, not testing-library's 1 s —
  for the reason `vite.config.ts` raises the per-test timeout. A wait that is
  met returns at once, so only a real miss takes longer to report.
*/
configure({ asyncUtilTimeout: 5_000 });

// MUI's colour-scheme provider and `useMediaQuery` read `matchMedia`, which
// jsdom does not implement. Every query answers no — a wide window, light
// system, no reduced motion. A test that needs another answer spies on it
// (`test/reducedMotion.ts`, `test/viewport.ts`).
//
// Installed anew after each test as well: a stub is a `mockImplementation` on
// this same mock function (`vi.spyOn` of a mock returns the mock), which
// `vi.restoreAllMocks()` does not take back — the next test in the file
// would still be in the narrow window.
const installMatchMedia = () => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
};
installMatchMedia();

// jsdom ships no ResizeObserver; MUI's autosizing parts construct one.
if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof globalThis.ResizeObserver;
}

/*
  Every test starts where a first visit does: nothing rendered, nothing stored
  (the language, the theme, MUI's colour mode, the reader's projects), English, at `/`. The language
  switch rewrites the address with `history.replaceState`, so the address is
  put back too.
*/
afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  installMatchMedia();
  localStorage.clear();
  // The reader's projects: none (made again, over memory, when the next case reads it).
  resetMyProjects();
  closeFolderDialog();
  // The Local folder: off again (a case turns it on with a store of its own, `fakeLocalFolder.ts`).
  resetLocalFolder();
  // Which of the reader's projects' files define a machine: forgotten with them (the shipped examples' answers kept).
  resetMachineFiles();
  window.history.replaceState(null, "", "/");
  await i18n.changeLanguage("en");
});
