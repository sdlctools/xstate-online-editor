import { describe, expect, it } from "vitest";

import { canonicalUrlOf, documentHeadTags, pageUrlOf, siteRootOf, type DocumentHeadInput, type HeadTag } from "./documentHead";

const input = (over: Partial<DocumentHeadInput> = {}): DocumentHeadInput => ({
  language: "en",
  path: "/blog/getting-started/first-steps",
  name: "First steps",
  description: "A first look.",
  siteName: "My App",
  kind: "article",
  published: "2026-11-28",
  modified: "2026-11-29",
  tags: ["start", "shell"],
  languages: ["en", "he"],
  index: true,
  siteRoot: "https://example.org/",
  image: { url: "/assets/cover-abc.png", alt: "A sketch." },
  ...over,
});

const meta = (tags: HeadTag[], key: string): string[] =>
  tags.flatMap((tag) => (tag.tag === "meta" && ("name" in tag ? tag.name : tag.property) === key ? [tag.content] : []));
const links = (tags: HeadTag[], rel: string) =>
  tags.flatMap((tag) => (tag.tag === "link" && tag.rel === rel ? [{ href: tag.href, hrefLang: tag.hrefLang }] : []));

describe("siteRootOf", () => {
  it("is the site's origin with the deployment's base, ending in a slash", () => {
    expect(siteRootOf("https://example.org", "/")).toBe("https://example.org/");
    expect(siteRootOf("https://example.org/", "/app/")).toBe("https://example.org/app/");
    expect(siteRootOf(" https://example.org/ignored/path ", "/app")).toBe("https://example.org/app/");
  });

  it("is undefined for none, an empty one, or not a web URL", () => {
    expect(siteRootOf(undefined, "/")).toBeUndefined();
    expect(siteRootOf("  ", "/")).toBeUndefined();
    expect(siteRootOf("example.org", "/")).toBeUndefined();
    expect(siteRootOf("ftp://example.org", "/")).toBeUndefined();
  });
});

describe("pageUrlOf / canonicalUrlOf", () => {
  it("prefixes the language and ends in a slash", () => {
    expect(pageUrlOf("https://example.org/", "/", "en")).toBe("https://example.org/");
    expect(pageUrlOf("https://example.org/", "/", "he")).toBe("https://example.org/he/");
    expect(pageUrlOf("https://example.org/app/", "/blog/x", "he")).toBe("https://example.org/app/he/blog/x/");
    expect(pageUrlOf("https://example.org/", "/blog/x/", "en")).toBe("https://example.org/blog/x/");
  });

  it("is the default language's page where the page is not written in the language", () => {
    expect(canonicalUrlOf("https://example.org/", { path: "/blog/x", language: "he", languages: ["en"] })).toBe("https://example.org/blog/x/");
    expect(canonicalUrlOf("https://example.org/", { path: "/blog/x", language: "he", languages: ["en", "he"] })).toBe("https://example.org/he/blog/x/");
  });
});

describe("documentHeadTags", () => {
  it("writes the description, the canonical, the alternates and x-default, all absolute", () => {
    const tags = documentHeadTags(input({ language: "he" }));
    expect(meta(tags, "description")).toEqual(["A first look."]);
    expect(links(tags, "canonical")).toEqual([{ href: "https://example.org/he/blog/getting-started/first-steps/", hrefLang: undefined }]);
    expect(links(tags, "alternate")).toEqual([
      { hrefLang: "en", href: "https://example.org/blog/getting-started/first-steps/" },
      { hrefLang: "he", href: "https://example.org/he/blog/getting-started/first-steps/" },
      { hrefLang: "x-default", href: "https://example.org/blog/getting-started/first-steps/" },
    ]);
    expect(meta(tags, "og:url")).toEqual(["https://example.org/he/blog/getting-started/first-steps/"]);
    expect(meta(tags, "og:locale")).toEqual(["he_IL"]);
    expect(meta(tags, "og:locale:alternate")).toEqual(["en_US"]);
    expect(meta(tags, "robots")).toEqual([]);
  });

  it("writes an article's type, dates and tags, and its image absolute with its type and words", () => {
    const tags = documentHeadTags(input());
    expect(meta(tags, "og:type")).toEqual(["article"]);
    expect(meta(tags, "og:title")).toEqual(["First steps"]);
    expect(meta(tags, "og:site_name")).toEqual(["My App"]);
    expect(meta(tags, "article:published_time")).toEqual(["2026-11-28"]);
    expect(meta(tags, "article:modified_time")).toEqual(["2026-11-29"]);
    expect(meta(tags, "article:tag")).toEqual(["start", "shell"]);
    expect(meta(tags, "og:image")).toEqual(["https://example.org/assets/cover-abc.png"]);
    expect(meta(tags, "og:image:type")).toEqual(["image/png"]);
    expect(meta(tags, "og:image:alt")).toEqual(["A sketch."]);
    expect(meta(tags, "twitter:card")).toEqual(["summary_large_image"]);
    expect(meta(tags, "twitter:image")).toEqual(["https://example.org/assets/cover-abc.png"]);
  });

  it("leaves a website without article tags, and an image already absolute as it is", () => {
    const tags = documentHeadTags(input({ kind: "website", image: { url: "https://cdn.example.net/x.jpg" } }));
    expect(meta(tags, "og:type")).toEqual(["website"]);
    expect(meta(tags, "article:tag")).toEqual([]);
    expect(meta(tags, "og:image")).toEqual(["https://cdn.example.net/x.jpg"]);
    expect(meta(tags, "og:image:type")).toEqual(["image/jpeg"]);
    expect(meta(tags, "og:image:alt")).toEqual([]);
  });

  it("writes no alternates for a page in one language, and no x-default without the default language", () => {
    expect(links(documentHeadTags(input({ languages: ["en"] })), "alternate")).toEqual([]);
    expect(links(documentHeadTags(input({ languages: ["he"] , language: "he"})), "alternate")).toEqual([]);
  });

  it("without the site's address, leaves out every tag that needs an absolute URL", () => {
    const tags = documentHeadTags(input({ siteRoot: undefined }));
    expect(links(tags, "canonical")).toEqual([]);
    expect(links(tags, "alternate")).toEqual([]);
    expect(meta(tags, "og:url")).toEqual([]);
    expect(meta(tags, "og:image")).toEqual([]);
    expect(meta(tags, "twitter:image")).toEqual([]);
    expect(meta(tags, "twitter:card")).toEqual(["summary"]);
    expect(meta(tags, "description")).toEqual(["A first look."]);
    expect(meta(tags, "og:title")).toEqual(["First steps"]);
  });

  it("marks a page not to index, with no canonical or alternates", () => {
    const tags = documentHeadTags(input({ index: false }));
    expect(meta(tags, "robots")).toEqual(["noindex"]);
    expect(links(tags, "canonical")).toEqual([]);
    expect(links(tags, "alternate")).toEqual([]);
    expect(meta(tags, "og:url")).toEqual([]);
  });
});
