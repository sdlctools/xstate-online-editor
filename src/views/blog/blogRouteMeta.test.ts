import { describe, expect, it } from "vitest";
import type { UIMatch } from "react-router";

import { blogImageUrl, blogRouteMeta } from "./blogRouteMeta";

/* The Blog route's `handle.meta`: `blogPageMeta` as the shell's head reads it. */

const at = (pathname: string) => ({ id: "blog", pathname, params: {}, loaderData: undefined, handle: undefined }) as UIMatch;

describe("blogRouteMeta", () => {
  it("describes an article, its share image as the published file's URL", () => {
    expect(blogRouteMeta(at("/blog/getting-started/first-steps"), "en")).toEqual({
      title: "First steps",
      description: "A first look at the app's shell, and the way from an MDX file to a page of the Blog.",
      kind: "article",
      published: "2026-11-28",
      modified: "2026-11-28",
      tags: ["start", "shell"],
      languages: ["en", "he"],
      path: "/blog/getting-started/first-steps",
      image: blogImageUrl("getting-started/cover.png"),
      imageAlt: expect.stringMatching(/^A sketch of the app's window/),
    });
    expect(blogImageUrl("getting-started/cover.png")).toMatch(/cover\.png/);
  });

  it("describes a folder and the Blog's index as websites, with a trailing slash tolerated", () => {
    expect(blogRouteMeta(at("/blog/getting-started/"), "he")).toMatchObject({ kind: "website", path: "/blog/getting-started", title: expect.any(String) });
    expect(blogRouteMeta(at("/blog"), "en")).toMatchObject({ kind: "website", path: "/blog", languages: ["en", "he"] });
  });

  it("gives an old address its article's canonical path", () => {
    expect(blogRouteMeta(at("/blog/writing-an-article/draft"), "en")).toMatchObject({ path: "/blog/writing-an-article/a-draft", title: "A draft" });
  });

  it("marks an address that names nothing not to index", () => {
    expect(blogRouteMeta(at("/blog/no-such-article"), "en")).toEqual({ index: false });
  });

  it("has no URL for a file that is not beside an article", () => {
    expect(blogImageUrl("nowhere/x.png")).toBeUndefined();
  });
});
