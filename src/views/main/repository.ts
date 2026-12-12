/**
 * **The repository** on GitHub: the header's GitHub link, and the release notes the version badge opens
 * (`BrandLink.tsx`). The version is `package.json`'s (`__APP_VERSION__`); `release.yml` tags `v<version>` when it
 * reaches `main`, and `development` takes it back by the back-merge, so the version shown is always a released one.
 */
export const REPOSITORY_URL = "https://github.com/sdlctools/xstate-online-editor";

/** The release notes of a version, `0.1.0` → `…/releases/tag/v0.1.0`. */
export const releaseUrl = (version: string): string => `${REPOSITORY_URL}/releases/tag/v${version}`;
