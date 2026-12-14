import { useEffect, useState } from "react";

import { mainPathMeta } from "../linear/linearModel";
import { machineTreeOf, type MachineTree } from "../map/machineTree";
import { compileProject } from "../playground/compile";
import type { ProjectFiles } from "../projects/projectFiles";

/** A project's map, for its card: drawn (its tree, and how many states), not yet, or not (it doesn't compile). */
export type ProjectPreview = { kind: "loading" } | { kind: "ok"; tree: MachineTree; states: number } | { kind: "error" };

/** Each project's last preview, by its key (`mine:team/flow`), with the files it was drawn from: for the page's life. */
const previews = new Map<string, { files: ProjectFiles; preview: ProjectPreview }>();

const previewOf = (files: ProjectFiles): ProjectPreview => {
  const result = compileProject(files);
  if (!result.ok) return { kind: "error" };
  const { chart, machine } = result.value;
  return { kind: "ok", tree: machineTreeOf(chart, { mainPath: mainPathMeta(machine) }), states: chart.nodes.length };
};

/** What a project's preview is drawn from: its files at hand (a reader's), or how they are fetched (an example's). */
export type PreviewSource = { key: string; files: ProjectFiles } | { key: string; load: () => Promise<ProjectFiles> };

/**
 * **A project's map, small**, for its card in a folder's page: its files compiled (`compile.ts`, as the page does)
 * and its machine's tree made (`machineTree.ts`, as the Map tab's). Drawn after the page is painted, one project at a
 * time, and kept for the page's life while its files are the same, so going back to a folder is instant.
 */
export function useProjectPreview(source: PreviewSource): ProjectPreview {
  const known = previews.get(source.key);
  const fresh = known !== undefined && (!("files" in source) || known.files === source.files) ? known.preview : undefined;
  const [drawn, setDrawn] = useState<{ key: string; preview: ProjectPreview } | null>(null);
  const files = "files" in source ? source.files : undefined;
  const load = "load" in source ? source.load : undefined;

  useEffect(() => {
    if (fresh !== undefined) return;
    let live = true;
    const draw = (from: ProjectFiles) => {
      const preview = previewOf(from);
      previews.set(source.key, { files: from, preview });
      if (live) setDrawn({ key: source.key, preview });
    };
    // A moment later, so the page paints first and each card's machine is compiled in a task of its own.
    const timer = setTimeout(() => {
      if (files !== undefined) draw(files);
      else void load?.().then((loaded) => live && draw(loaded), () => live && setDrawn({ key: source.key, preview: { kind: "error" } }));
    }, 0);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [source.key, files, load, fresh]);

  if (fresh !== undefined) return fresh;
  return drawn !== null && drawn.key === source.key ? drawn.preview : { kind: "loading" };
}
