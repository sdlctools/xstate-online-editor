import { describe, expect, it } from "vitest";
import type { UIMatch } from "react-router";

import { asksExpandedSidebar, descriptionKeyOf, pageTitleOf, screenIdOf, sidebarScopeOf, titleKeyOf } from "./routeHandle";

const match = (pathname: string, handle?: object) => ({ pathname, handle }) as UIMatch;

describe("titleKeyOf", () => {
  it("is the deepest matched route's title", () => {
    expect(titleKeyOf([match("/", { title: "pages.home" }), match("/items", { title: "pages.items" })])).toBe("pages.items");
  });

  it("keeps an ancestor's title when the leaf names none", () => {
    expect(titleKeyOf([match("/", { title: "pages.home" }), match("/x")])).toBe("pages.home");
  });

  it("is undefined when no route names one", () => {
    expect(titleKeyOf([match("/"), match("/x")])).toBeUndefined();
  });
});

describe("screenIdOf", () => {
  it("is the title key, so two routes with one title are one screen", () => {
    expect(screenIdOf([match("/settings/appearance", { title: "pages.settings" })])).toBe("pages.settings");
  });

  it("falls back to the leaf's path", () => {
    expect(screenIdOf([match("/"), match("/x")])).toBe("/x");
  });
});

describe("pageTitleOf", () => {
  it("puts the most specific first and the app last", () => {
    expect(pageTitleOf("Items", "Sample one", "Studio")).toEqual({ heading: "Sample one — Items", title: "Sample one — Items — Studio" });
    expect(pageTitleOf("Items", undefined, "Studio")).toEqual({ heading: "Items", title: "Items — Studio" });
  });

  it("is the app's name alone when there is nothing else", () => {
    expect(pageTitleOf(undefined, "", "Studio")).toEqual({ heading: "Studio", title: "Studio" });
  });
});

describe("descriptionKeyOf", () => {
  it("is the deepest matched route's description key, or undefined", () => {
    expect(descriptionKeyOf([match("/", { description: "a" }), match("/x", { description: "b" })])).toBe("b");
    expect(descriptionKeyOf([match("/", { description: "a" }), match("/x")])).toBe("a");
    expect(descriptionKeyOf([match("/")])).toBeUndefined();
  });
});

describe("the sidebar a route asks for", () => {
  it("reads an expanded request and the deepest sidebar scope", () => {
    expect(asksExpandedSidebar([match("/examples", { sidebar: "expanded", sidebarScope: "examples" })])).toBe(true);
    expect(asksExpandedSidebar([match("/x", { sidebar: "collapsed" })])).toBe(false);
    expect(sidebarScopeOf([match("/", { sidebarScope: "examples" }), match("/x")])).toBe("examples");
    expect(sidebarScopeOf([match("/")])).toBeUndefined();
  });
});
