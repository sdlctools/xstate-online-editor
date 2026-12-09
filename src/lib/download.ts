/*
  Saving a file the app made (rather than fetched): a blob URL and a click on
  an `<a download>` — the only way a page can hand the browser bytes to save.
  The anchor is in the document for the click only, and the URL is revoked a
  tick later: a blob URL keeps its data alive for the document's lifetime
  otherwise, and Safari has been known to cancel a download whose URL is
  revoked in the same task as the click.

  Nothing here throws: a browser that refuses the download is reported
  (`false`) rather than taking the screen down. The screen says so.
*/

/** Hand a blob to the browser to save as `fileName`. `false` if the browser refused. */
export const downloadBlob = (fileName: string, blob: () => Blob): boolean => {
  try {
    const url = URL.createObjectURL(blob());
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    return true;
  } catch {
    return false;
  }
};

/** Hand text to the browser to save (plain UTF-8 text unless `type` says otherwise). `false` if the browser refused. */
export const downloadTextFile = (fileName: string, text: string, type = "text/plain;charset=utf-8"): boolean =>
  downloadBlob(fileName, () => new Blob([text], { type }));

/**
 * Hand `data` to the browser to save as JSON — two-space indented, ending in a
 * newline (a text file without one has its last line cut by some tools).
 * `false` if the browser refused, or `data` cannot be written as JSON (a cycle,
 * a `BigInt`).
 */
export const downloadJson = (fileName: string, data: unknown): boolean =>
  downloadBlob(fileName, () => new Blob([`${JSON.stringify(data, null, 2)}\n`], { type: "application/json" }));

/**
 * **A file name from a reader's words**: lower case, every run of anything but
 * letters and digits one `-`, none at the ends — "Broad Plan (v2)" →
 * `broad-plan-v2`. Letters of any script are kept (a Hebrew name stays
 * Hebrew); accents come off (`Café` → `cafe`). Words with nothing to keep give
 * `fallback`. The extension is the caller's: `${fileSlug(name)}.json`.
 */
export const fileSlug = (name: string, fallback = "file"): string =>
  name
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "") || fallback;
