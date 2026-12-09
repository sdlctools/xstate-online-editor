import type { SiteEnv } from "../lib/siteOperator.ts";

/**
 * **The site's operator under Vitest** — `vite.config.ts` builds the tests
 * with these values, not a machine's `.env.local`, so every run reads the
 * same legal pages: turned on. A test of a build without them mocks
 * `views/legal/legalPages.ts` (`legalPagesHidden.test.tsx`).
 */
export const TEST_SITE_ENV: SiteEnv = {
  SITE_PRIVACY_EMAIL: "privacy@example.org",
};
