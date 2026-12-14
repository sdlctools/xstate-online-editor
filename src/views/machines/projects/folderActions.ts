/**
 * **The folders' actions in the sidebar** — the ⋮ menu beside a folder of My projects or the Local folder (and beside
 * the place's own row): New folder, Rename, Move, Delete. Choosing one opens its question (`FolderDialogs.tsx`, mounted
 * once beside the sidebar's tree), through the small store here, so the shell's sidebar knows nothing of projects.
 */
import type { NavAction } from "../../main/navFolders";
import type { ProjectPlace } from "./places";

/** A folder's question: which, in which place, about which folder (`""`: the place's top, New folder only). */
export type FolderDialog = { kind: "newFolder" | "rename" | "move" | "delete"; place: ProjectPlace; path: string };

let open: FolderDialog | null = null;
const listeners = new Set<() => void>();
const emit = () => {
  for (const listener of listeners) listener();
};

/** For `useSyncExternalStore`: the question open, and its changes. */
export const subscribeFolderDialog = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
export const folderDialogSnapshot = (): FolderDialog | null => open;

export const openFolderDialog = (dialog: FolderDialog) => {
  open = dialog;
  emit();
};
export const closeFolderDialog = () => {
  open = null;
  emit();
};

/** The actions on a folder of `place` (`""`: on the place itself, which only takes a new folder). */
export const folderActionsOf =
  (place: ProjectPlace) =>
  (path: string): readonly NavAction[] => {
    const action = (kind: FolderDialog["kind"]): NavAction => ({ id: kind, labelKey: `machines.projects.folderActions.${kind}`, onSelect: () => openFolderDialog({ kind, place, path }) });
    return path === "" ? [action("newFolder")] : [action("newFolder"), action("rename"), action("move"), action("delete")];
  };
