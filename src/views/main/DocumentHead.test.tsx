import { describe, expect, it } from "vitest";
import { waitFor } from "@testing-library/react";

import i18n from "../../i18n";
import { renderApp } from "../../test/renderApp";
import en from "../../locales/en";
import he from "../../locales/he";

/* The document's head, as the shell renders it (`DocumentHead.tsx`, React 19 hoisting each tag into `<head>`). */

const description = (): string | undefined => document.head.querySelector<HTMLMetaElement>('meta[name="description"]')?.content;

describe("the document's head", () => {
  it("gives a screen its title and the app's description, once each", async () => {
    renderApp("/settings/appearance");
    await waitFor(() => expect(document.title).toBe("Appearance — Settings — xstate-online-editor"));
    expect(document.head.querySelectorAll("title")).toHaveLength(1);
    expect(document.head.querySelectorAll('meta[name="description"]')).toHaveLength(1);
    expect(description()).toBe(en.app.description);
  });

  it("is in the page's language", async () => {
    await i18n.changeLanguage("he");
    renderApp("/settings/appearance");
    await waitFor(() => expect(description()).toBe(he.app.description));
    expect(document.title).toBe(`${he.nav.settingsAppearance} — ${he.pages.settings} — xstate-online-editor`);
  });
});
