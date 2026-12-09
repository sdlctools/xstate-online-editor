import { describe, expect, it } from "vitest";

import { BLOCK_FAMILIES } from "./families";

/*
  The families registry — always run, so `src/blocks/` has a test file with
  tests even while the app has no block (Vitest fails a file with none).
*/

/** Every family's folder, by its `index.ts`. */
const familyFolders = Object.keys(import.meta.glob("./*/index.ts")).map((path) => path.split("/")[1]);

describe("the blocks' families", () => {
  const ids = BLOCK_FAMILIES.map((family) => family.id);

  it("are registered, each once", () => {
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("have ids fit for a page's address and a title for the gallery", () => {
    for (const family of BLOCK_FAMILIES) {
      expect(family.id).toMatch(/^[a-z][a-z0-9-]*$/);
      expect(family.title.trim()).not.toBe("");
    }
  });

  it("are each a folder with its index.ts, and every family folder is registered", () => {
    expect([...familyFolders].sort()).toEqual([...ids].sort());
  });
});
