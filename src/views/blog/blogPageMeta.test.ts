import { describe, expect, it } from "vitest";

import { blogPageMeta } from "./blogPageMeta";

/* A Blog page's metadata, from its path and the registry alone — what the screens title the page with, and what a later `<meta>` or prerender step reads. */

describe("blogPageMeta", () => {
  it("describes an article: its title, description, share image, dates, tags and languages", () => {
    expect(blogPageMeta("getting-started/first-steps", "en")).toEqual({
      kind: "article",
      path: "getting-started/first-steps",
      title: "First steps",
      description: "A first look at the app's shell, and the way from an MDX file to a page of the Blog.",
      image: "getting-started/cover.png",
      imageAlt: expect.stringMatching(/^A sketch of the app's window/),
      published: "2026-11-28",
      modified: "2026-11-28",
      tags: ["start", "shell"],
      languages: ["en", "he"],
    });
  });

  it("is in the page's language: the Hebrew words, the English file where there is no Hebrew one", () => {
    expect(blogPageMeta("getting-started/first-steps", "he")).toMatchObject({
      title: "צעדים ראשונים",
      description: "מבט ראשון על המעטפת של האפליקציה, והדרך מקובץ MDX לעמוד בבלוג.",
      image: "getting-started/cover.png",
      imageAlt: expect.stringMatching(/^סקיצה/),
    });
    expect(blogPageMeta("writing-an-article/a-draft", "he")).toMatchObject({ title: "A draft", languages: ["en"] });
  });

  it("falls back to the summary for a description, and has no image where no level has one", () => {
    const guide = blogPageMeta("writing-an-article/guide", "en");
    expect(guide.description).toBe("Where an article's file goes, the frontmatter that describes it, and what it may embed.");
    expect(guide.image).toBeUndefined();
  });

  it("describes a folder by its name and summary, and the Blog's own index by its description alone", () => {
    expect(blogPageMeta("writing-an-article", "he")).toEqual({
      kind: "folder", path: "writing-an-article", title: "כתיבת מאמר", description: "איך כותבים מאמר, לאנשים ולסוכני קוד.", languages: ["en", "he"],
    });
    const root = blogPageMeta("", "en");
    expect(root).toMatchObject({ kind: "folder", path: "", languages: ["en", "he"] });
    expect(root.title).toBeUndefined();
    expect(root.description).toMatch(/^The Blog of this app/);
  });

  it("gives an old address its article's canonical path, and nothing for a missing one", () => {
    expect(blogPageMeta("writing-an-article/draft", "en")).toEqual({ kind: "redirect", path: "writing-an-article/a-draft", title: "A draft", languages: ["en"] });
    expect(blogPageMeta("nowhere", "en")).toEqual({ kind: "missing", path: "nowhere", languages: [] });
  });
});
