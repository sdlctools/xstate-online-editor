import { describeTierConventions } from "../../test/tierConventions";
import { SECTIONS } from "./sections";

/*
  The base components' house rules, checked over the source itself:
  every component is a folder of its files re-exported from its section, it
  draws no colour of its own, it uses no physical side, and it takes a
  `testId`; each component has a heading in its section's doc. The rules are
  every tier's (`src/test/tierConventions.ts`).
*/

describeTierConventions({
  tier: "base",
  sources: import.meta.glob<string>("./**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true }),
  sections: SECTIONS,
  everySectionFilled: true,
  docs: {
    sources: import.meta.glob<string>("../../../docs/design/sections/*.md", { query: "?raw", import: "default", eager: true }),
    file: (section) => `sections/${section}.md`,
    form: "heading",
  },
});
