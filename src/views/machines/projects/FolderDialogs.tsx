import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import { ConfirmDialog } from "../../../design-system/components/dialogs";
import { useSnackbar } from "../../../design-system/components/feedback";
import { closeFolderDialog, folderDialogSnapshot, subscribeFolderDialog, useFolderDialogHost } from "./folderActions";
import { LOCAL_FOLDER_COMMAND } from "./localFolder";
import NameDialog from "./NameDialog";
import { spaceOf } from "./places";
import { isWithin, joinPath, lastSegment, moveProblem, normalPath, parentPath, pathProblem } from "./projectPaths";
import type { SpaceOutcome } from "./projectSpace";

/**
 * **The folders' questions** (`folderActions.ts`): a new folder's name, a folder's new name, where it moves, and the
 * confirmation before it is deleted with all it holds — said how much, and, in the Local folder, that it goes from disk.
 * Each name judged as every place judges it (`projectPaths.ts`) before it is sent; what the place answers otherwise
 * (something there after all, the dev server gone, a refusal) said in a notice. Mounted beside the sidebar's tree and
 * in a folder's page; the first mounted asks (`useFolderDialogHost`).
 */
export default function FolderDialogs() {
  const { t } = useTranslation();
  const { show } = useSnackbar();
  const dialog = useSyncExternalStore(subscribeFolderDialog, folderDialogSnapshot);
  const asks = useFolderDialogHost();
  if (dialog === null || !asks) return null;
  const space = spaceOf(dialog.place);
  if (space === null) return null;
  const { folders, projects } = space.snapshot();
  const tree = { folders, projects: projects.map((project) => project.path) };
  const onDisk = dialog.place === "local";
  const name = lastSegment(dialog.path);

  /** A name or a path's problem, in words (`null`: none). */
  const worded = (problem: string | null, typed: string) => (problem === null ? null : t(`machines.projects.folder.${problem}`, { name: typed.trim() }));
  /** What the place answered, said when it wasn't done. */
  const report = (outcome: SpaceOutcome) => {
    if (outcome.kind === "done") return;
    const message =
      outcome.reason === "down"
        ? t("machines.projects.local.down", { command: LOCAL_FOLDER_COMMAND })
        : outcome.reason === "refused"
          ? t("machines.projects.failed", { message: outcome.message ?? "" })
          : t(`machines.projects.folder.${outcome.reason}`, { name });
    show({ message, severity: "error" });
  };
  /** Is something at `path` already (a folder, a project, or something in it)? */
  const taken = (path: string) => tree.folders.some((folder) => isWithin(folder, path)) || tree.projects.some((project) => isWithin(project, path) || isWithin(path, project));

  switch (dialog.kind) {
    case "newFolder":
      return (
        <NameDialog
          title={dialog.path === "" ? t("machines.projects.folderDialog.newTitle") : t("machines.projects.folderDialog.newTitleIn", { folder: dialog.path })}
          label={t("machines.projects.folderDialog.name")}
          confirm={t("machines.projects.folderDialog.create")}
          initial=""
          // A path makes the folders on the way too (`team/drafts`), never inside a project.
          problemOf={(typed) => {
            const path = joinPath(dialog.path, normalPath(typed));
            const problem =
              normalPath(typed) === ""
                ? "empty"
                : (pathProblem(path) ?? (tree.projects.some((project) => isWithin(path, project) && path !== project) ? "intoProject" : taken(path) ? "exists" : null));
            return worded(problem, typed);
          }}
          monospace
          onDone={(typed) => void space.createFolder(joinPath(dialog.path, normalPath(typed))).then(report)}
          onClose={closeFolderDialog}
          help={t("machines.projects.folderDialog.newHelp")}
          testId="folder-new"
        />
      );
    case "rename":
      return (
        <NameDialog
          title={t("machines.projects.folderDialog.renameTitle", { folder: name })}
          label={t("machines.projects.folderDialog.name")}
          confirm={t("machines.projects.folderDialog.rename")}
          initial={name}
          problemOf={(typed) =>
            worded(typed.trim() === "" ? "empty" : typed.includes("/") ? "invalid" : moveProblem(dialog.path, joinPath(parentPath(dialog.path), typed.trim()), tree), typed)
          }
          monospace
          onDone={(typed) => void space.move(dialog.path, joinPath(parentPath(dialog.path), typed)).then(report)}
          onClose={closeFolderDialog}
          testId="folder-rename"
        />
      );
    case "move":
      return (
        <NameDialog
          title={t("machines.projects.folderDialog.moveTitle", { folder: name })}
          label={t("machines.projects.folderDialog.into")}
          confirm={t("machines.projects.folderDialog.move")}
          initial={parentPath(dialog.path)}
          problemOf={(typed) => worded(moveProblem(dialog.path, joinPath(normalPath(typed), name), tree), typed)}
          monospace
          onDone={(typed) => void space.move(dialog.path, joinPath(normalPath(typed), name)).then(report)}
          onClose={closeFolderDialog}
          help={t("machines.projects.folderDialog.intoHelp")}
          required={false}
          testId="folder-move"
        />
      );
    case "delete": {
      const count = tree.projects.filter((project) => isWithin(project, dialog.path)).length;
      return (
        <ConfirmDialog
          open
          onClose={closeFolderDialog}
          onConfirm={() => {
            void space.remove(dialog.path).then(report);
            closeFolderDialog();
          }}
          title={t("machines.projects.folderDialog.deleteTitle", { folder: name })}
          message={t(onDisk ? "machines.projects.folderDialog.deleteMessageLocal" : "machines.projects.folderDialog.deleteMessage", { count })}
          confirmLabel={t("machines.projects.folderDialog.delete")}
          cancelLabel={t("machines.projects.cancel")}
          tone="destructive"
          testId="folder-delete"
        />
      );
    }
  }
}
