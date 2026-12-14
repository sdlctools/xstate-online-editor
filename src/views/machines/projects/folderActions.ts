/**
 * **The folders' actions** — the ⋮ menu beside a folder of My projects or the Local folder in the sidebar, and on a
 * folder's card in a folder's page: Rename, Move, Delete; and **New folder**, in a folder's page's header only (made in
 * the folder on screen: one way to make one, `FolderView.tsx`). Choosing one opens its question (`FolderDialogs.tsx`), through the small store here, so the
 * shell's sidebar knows nothing of projects. The questions are mounted beside the sidebar's tree and in a folder's
 * page — the sidebar may be a drawer, closed — and asked by one of them only, the first mounted ({@link useFolderDialogHost}).
 */
import { useLayoutEffect, useState, useSyncExternalStore } from "react";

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

/** The actions on a folder of `place` (`""`: the place itself, which has none: it can't be renamed, moved or deleted). */
export const folderActionsOf =
  (place: ProjectPlace) =>
  (path: string): readonly NavAction[] => {
    const action = (kind: FolderDialog["kind"]): NavAction => ({ id: kind, labelKey: `machines.projects.folderActions.${kind}`, onSelect: () => openFolderDialog({ kind, place, path }) });
    return path === "" ? [] : [action("rename"), action("move"), action("delete")];
  };

/** The mounted hosts of the questions, in the order they were mounted: the first asks. */
const hosts: symbol[] = [];
const hostListeners = new Set<() => void>();
const subscribeHosts = (listener: () => void) => {
  hostListeners.add(listener);
  return () => {
    hostListeners.delete(listener);
  };
};

/** Is this host of the questions the one that asks them (the first of those mounted)? */
export function useFolderDialogHost(): boolean {
  const [me] = useState(() => Symbol("folder-dialog-host"));
  useLayoutEffect(() => {
    hosts.push(me);
    for (const listener of hostListeners) listener();
    return () => {
      hosts.splice(hosts.indexOf(me), 1);
      for (const listener of hostListeners) listener();
    };
  }, [me]);
  return useSyncExternalStore(subscribeHosts, () => hosts[0] === me);
}
