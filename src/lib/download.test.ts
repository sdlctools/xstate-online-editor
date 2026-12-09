import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { downloadBlob, downloadJson, downloadTextFile, fileSlug } from "./download";

/*
  jsdom has no `URL.createObjectURL` and no downloads, so both are stubbed:
  the blob handed over is kept, and the anchor's click is recorded instead of
  navigating.
*/

type Saved = { blob: Blob; fileName: string; href: string; inDocument: boolean };

let saved: Saved[];
let revoked: string[];

beforeEach(() => {
  saved = [];
  revoked = [];
  let blobs: Blob[] = [];
  URL.createObjectURL = vi.fn((blob: Blob) => {
    blobs = [...blobs, blob];
    return `blob:test/${blobs.length}`;
  });
  URL.revokeObjectURL = vi.fn((url: string) => {
    revoked.push(url);
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    saved.push({ blob: blobs[blobs.length - 1], fileName: this.download, href: this.href, inDocument: this.isConnected });
  });
});

afterEach(() => {
  vi.useRealTimers();
});

/** A blob's text — through `FileReader`, which jsdom's `Blob` supports. */
const textOf = (blob: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsText(blob);
  });

describe("downloadBlob", () => {
  it("clicks an anchor in the document with the file's name, then takes it out", () => {
    expect(downloadBlob("notes.txt", () => new Blob(["x"]))).toBe(true);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ fileName: "notes.txt", href: "blob:test/1", inDocument: true });
    expect(document.querySelector("a[download]")).toBeNull();
  });

  it("revokes the URL a tick after the click, not in the same task", () => {
    vi.useFakeTimers();
    downloadBlob("notes.txt", () => new Blob(["x"]));
    expect(revoked).toEqual([]);
    vi.runAllTimers();
    expect(revoked).toEqual(["blob:test/1"]);
  });

  it("reports a refusal instead of throwing", () => {
    URL.createObjectURL = vi.fn(() => {
      throw new Error("refused");
    });
    expect(downloadBlob("notes.txt", () => new Blob(["x"]))).toBe(false);
    expect(downloadBlob("bad.txt", () => {
      throw new Error("no blob");
    })).toBe(false);
    expect(saved).toEqual([]);
  });
});

describe("downloadTextFile", () => {
  it("saves the text as it is, as plain UTF-8 text unless a type is given", async () => {
    expect(downloadTextFile("שלום.txt", "line one\nשורה שתיים\n")).toBe(true);
    expect(saved[0].fileName).toBe("שלום.txt");
    expect(saved[0].blob.type).toBe("text/plain;charset=utf-8");
    expect(await textOf(saved[0].blob)).toBe("line one\nשורה שתיים\n");
    downloadTextFile("theme.ts", "export {};", "text/typescript");
    expect(saved[1].blob.type).toBe("text/typescript");
  });
});

describe("downloadJson", () => {
  it("saves the data as indented JSON ending in a newline", async () => {
    expect(downloadJson("data.json", { name: "A", list: [1, 2] })).toBe(true);
    expect(saved[0].blob.type).toBe("application/json");
    const text = await textOf(saved[0].blob);
    expect(text).toBe('{\n  "name": "A",\n  "list": [\n    1,\n    2\n  ]\n}\n');
    expect(JSON.parse(text)).toEqual({ name: "A", list: [1, 2] });
  });

  it("reports data that cannot be written as JSON", () => {
    const cycle: Record<string, unknown> = {};
    cycle.self = cycle;
    expect(downloadJson("cycle.json", cycle)).toBe(false);
    expect(saved).toEqual([]);
  });
});

describe("fileSlug", () => {
  it.each([
    ["Broad Plan (v2)", "broad-plan-v2"],
    ["  --Already-Slugged--  ", "already-slugged"],
    ["Café crème", "cafe-creme"],
    ["תוכנית ראשונה", "תוכנית-ראשונה"],
    ["Report 2026/11/28", "report-2026-11-28"],
  ])("%s → %s", (name, slug) => {
    expect(fileSlug(name)).toBe(slug);
  });

  it("falls back when nothing is left to keep", () => {
    expect(fileSlug("")).toBe("file");
    expect(fileSlug("!!! ???")).toBe("file");
    expect(fileSlug("—", "theme")).toBe("theme");
  });
});
