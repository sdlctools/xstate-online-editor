import { useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";

import { ConfirmDialog } from "../../../design-system/components/dialogs";
import { RadioGroupField, SelectField, TextInputField } from "../../../design-system/components/forms";
import NameDialog from "../projects/NameDialog";
import { spaceOf } from "../projects/places";
import { fileNameProblem, folderNameProblem, withDefaultExtension } from "../projects/projectFiles";
import { isWithin, joinPath, lastSegment, MAX_DEPTH, normalPath, parentPath, pathProblem } from "../projects/projectPaths";
import type { OpenProjectApi, ProjectPlace } from "./useOpenProject";

/** The question open, if any: a name to give, or an operation to confirm. */
export type ProjectDialog =
  | { kind: "newFile"; folder?: string }
  | { kind: "newFolder"; folder?: string }
  | { kind: "renameFolder"; folder?: string }
  | { kind: "deleteFolder"; folder?: string }
  | { kind: "renameFile"; path: string }
  | { kind: "deleteFile"; path: string }
  | { kind: "reset" }
  | { kind: "renameProject" }
  | { kind: "moveProject" }
  | { kind: "deleteProject" }
  | { kind: "clone" }
  | { kind: "copyTo" }
  | { kind: "moveTo" };

/**
 * **Where a project goes** — a clone of the example open, a copy of the project open, or the project itself moved to
 * the other place: the place (radios, when there are two: My projects, in this browser, or the Local folder, on disk,
 * its path said) and the folder there (a path, as every place takes it; empty: the top), in the design system's
 * confirm dialog.
 */
function TransferDialog({ mode, project, onClose }: { mode: "clone" | "copy" | "move"; project: OpenProjectApi; onClose: () => void }) {
  const { t } = useTranslation();
  const places = mode === "move" ? project.places.filter((place) => place !== project.kind) : project.places;
  const [to, setTo] = useState<ProjectPlace>(places[0] ?? "mine");
  const [folder, setFolder] = useState("");
  const target = spaceOf(to)?.snapshot();
  const path = normalPath(folder);
  const problem =
    path === ""
      ? null
      : (pathProblem(path) ?? ((target?.projects ?? []).some((other) => isWithin(path, other.path)) ? "intoProject" : null));
  const confirm = () => {
    if (problem !== null) return;
    void (mode === "clone" ? project.clone(to, path) : mode === "copy" ? project.copyTo(to, path) : project.moveTo(to, path));
    onClose();
  };
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      onConfirm={confirm}
      title={t(`machines.projects.transfer.${mode}Title`)}
      confirmLabel={t(`machines.projects.transfer.${mode}`)}
      cancelLabel={t("machines.projects.cancel")}
      confirmDisabled={problem !== null}
      testId={`project-${mode}-to`}
    >
      {places.length > 1 && (
        <RadioGroupField<ProjectPlace>
          label={t("machines.projects.cloneTo.label")}
          options={places.map((value) => ({ value, label: t(`machines.projects.cloneTo.${value}`) }))}
          value={to}
          onChange={setTo}
          help={
            to === "local" && project.localDir !== undefined ? (
              <span>
                {t("machines.projects.cloneTo.localHelp")}{" "}
                <span dir="ltr">{project.localDir}</span>
              </span>
            ) : (
              t(`machines.projects.cloneTo.${to}Help`)
            )
          }
          testId={`project-${mode}-to-place`}
        />
      )}
      <TextInputField
        label={t("machines.projects.transfer.folder")}
        value={folder}
        onChange={setFolder}
        error={problem !== null}
        helperText={problem !== null ? t(`machines.projects.folder.${problem}`, { name: path }) : t("machines.projects.transfer.folderHelp")}
        dir="ltr"
        monospace
        testId={`project-${mode}-to-folder`}
      />
    </ConfirmDialog>
  );
}

/**
 * A dialog's two fields, a folder picked and a name typed: Enter in the name confirms, as the button does. By hand: the
 * select's own input makes the form one of two fields, which a browser doesn't submit on Enter.
 */
function FolderAndNameForm({ onEnter, children }: { onEnter: () => void; children: ReactNode }) {
  return (
    <Box
      component="form"
      noValidate
      onSubmit={(event: FormEvent) => event.preventDefault()}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key === "Enter" && event.target instanceof HTMLInputElement && event.target.type === "text" && !event.target.hasAttribute("aria-hidden")) {
          event.preventDefault();
          onEnter();
        }
      }}
      sx={{ display: "grid", gap: 2, pt: 1 }}
    >
      {children}
    </Box>
  );
}

/**
 * **Something new in a folder of the project** — a file, or a folder: which folder (the project's top, or one of its
 * own, listed) and its name (a `/` in it makes folders on the way too), in the design system's confirm dialog; the
 * name focused as it opens, Enter confirming, what is wrong said once something is typed. A file's name with no type is
 * a TypeScript file's (`api` → `api.ts`).
 */
function InFolderDialog({ what, project, folder: initial, onClose }: { what: "file" | "folder"; project: OpenProjectApi; folder: string; onClose: () => void }) {
  const { t } = useTranslation();
  const [folder, setFolder] = useState(project.folders.includes(initial) ? initial : "");
  const [name, setName] = useState("");
  const files = project.project?.files ?? {};
  const typed = what === "file" ? withDefaultExtension(name) : normalPath(name);
  const path = typed === "" ? "" : joinPath(folder, typed);
  const problem = (() => {
    if (what === "folder") {
      const why = folderNameProblem(path, files, project.folders);
      return why === null ? null : t(`machines.projects.folderName.${why}`);
    }
    // A file never where a folder is, nor in a file.
    if (project.folders.includes(path)) return t("machines.projects.folderName.taken");
    if (path.split("/").slice(0, -1).some((_, at, parts) => Object.hasOwn(files, parts.slice(0, at + 1).join("/")))) return t("machines.projects.fileName.invalid");
    const why = fileNameProblem(path, files);
    return why === null ? null : t(`machines.projects.fileName.${why}`, { name: path });
  })();
  const keys = what === "file" ? "machines.projects.newFile" : "machines.projects.newFolder";
  const confirm = () => {
    if (problem !== null) return;
    if (what === "file") project.addFile(path);
    else project.addFolder(path);
    onClose();
  };
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      onConfirm={confirm}
      title={t(`${keys}.title`)}
      confirmLabel={t(`${keys}.confirm`)}
      cancelLabel={t("machines.projects.cancel")}
      confirmDisabled={problem !== null}
      testId={what === "file" ? "project-new-file" : "project-new-folder"}
    >
      <FolderAndNameForm onEnter={confirm}>
        <SelectField
          label={t(what === "file" ? "machines.projects.newFile.folder" : "machines.projects.newFolder.in")}
          value={folder}
          onChange={setFolder}
          emptyOption={t("machines.projects.newFile.top")}
          options={project.folders.map((value) => ({ value, label: value }))}
          optionDir="ltr"
          fullWidth
          testId={`project-new-${what}-folder`}
        />
        <TextInputField
          label={t(what === "file" ? "machines.projects.fileName.label" : "machines.projects.newFolder.name")}
          value={name}
          onChange={setName}
          placeholder={t(`${keys}.placeholder`)}
          error={problem !== null && name !== ""}
          helperText={name !== "" && problem !== null ? problem : t(`${keys}.help`)}
          dir="ltr"
          monospace
          required
          autoFocus
          testId={`project-new-${what}-name`}
        />
      </FolderAndNameForm>
    </ConfirmDialog>
  );
}

/**
 * **A folder of the project renamed** where it is: which (listed; the file on screen's, at first) and its new name —
 * a name, not a path — the one it has filled in; everything in it goes with it.
 */
function RenameFolderDialog({ project, folder: initial, onDisk, onClose }: { project: OpenProjectApi; folder: string; onDisk: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const [folder, setFolder] = useState(project.folders.includes(initial) ? initial : (project.folders[0] ?? ""));
  const [name, setName] = useState(lastSegment(folder));
  const typed = name.trim();
  const to = joinPath(parentPath(folder), typed);
  // Its own name is no mistake, only nothing to do: the confirm off, nothing said.
  const unchanged = to === folder;
  const problem = (() => {
    if (unchanged) return null;
    if (typed.includes("/")) return t("machines.projects.renameFolder.noSlash");
    const why = folderNameProblem(typed === "" ? "" : to, project.project?.files ?? {}, project.folders);
    return why === null ? null : t(`machines.projects.folderName.${why}`);
  })();
  const confirm = () => {
    if (problem !== null || unchanged || folder === "") return;
    project.renameFolder(folder, to);
    onClose();
  };
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      onConfirm={confirm}
      title={t("machines.projects.renameFolder.title")}
      confirmLabel={t("machines.projects.renameFolder.confirm")}
      cancelLabel={t("machines.projects.cancel")}
      confirmDisabled={problem !== null || unchanged || folder === ""}
      testId="project-rename-folder"
    >
      <FolderAndNameForm onEnter={confirm}>
        <SelectField
          label={t("machines.projects.renameFolder.which")}
          value={folder}
          onChange={(next) => {
            // Another folder: its own name to start from.
            setFolder(next);
            setName(lastSegment(next));
          }}
          options={project.folders.map((value) => ({ value, label: value }))}
          optionDir="ltr"
          fullWidth
          testId="project-rename-folder-which"
        />
        <TextInputField
          label={t("machines.projects.renameFolder.name")}
          value={name}
          onChange={setName}
          error={problem !== null}
          helperText={problem ?? t(onDisk ? "machines.projects.renameFolder.helpDisk" : "machines.projects.renameFolder.help")}
          dir="ltr"
          monospace
          required
          autoFocus
          testId="project-rename-folder-name"
        />
      </FolderAndNameForm>
    </ConfirmDialog>
  );
}

/** **A folder of the project deleted**, with every file and folder in it: which (listed), and how much goes. */
function DeleteFolderDialog({ project, folder: initial, onDisk, onClose }: { project: OpenProjectApi; folder: string; onDisk: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const [folder, setFolder] = useState(project.folders.includes(initial) ? initial : (project.folders[0] ?? ""));
  const count = Object.keys(project.project?.files ?? {}).filter((path) => path.startsWith(`${folder}/`)).length;
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      onConfirm={() => {
        if (folder !== "") project.deleteFolder(folder);
        onClose();
      }}
      title={t("machines.projects.deleteFolder.title")}
      confirmLabel={t("machines.projects.deleteFolder.confirm")}
      cancelLabel={t("machines.projects.cancel")}
      confirmDisabled={folder === ""}
      tone="destructive"
      testId="project-delete-folder"
    >
      <Box sx={{ display: "grid", gap: 2, pt: 1 }}>
        <SelectField
          label={t("machines.projects.deleteFolder.which")}
          value={folder}
          onChange={setFolder}
          options={project.folders.map((value) => ({ value, label: value }))}
          optionDir="ltr"
          fullWidth
          testId="project-delete-folder-which"
        />
        <Typography variant="body2" data-testid="project-delete-folder-message">
          {count === 0 ? t("machines.projects.deleteFolder.messageEmpty", { folder }) : t("machines.projects.deleteFolder.message", { folder, count })}
          {onDisk && count > 0 && ` ${t("machines.projects.deleteFolder.fromDisk")}`}
        </Typography>
      </Box>
    </ConfirmDialog>
  );
}

/**
 * **The project's questions** (`ProjectCodePane`'s): a new file or folder (in which of its folders, `InFolderDialog`),
 * a folder renamed or deleted with what it holds, a file's new name,
 * the project's name, where a clone goes, and the confirmations before what can't be undone — Reset changes, a file
 * deleted, the project deleted (a Local folder project's from disk: said so).
 */
export default function ProjectDialogs({ dialog, onClose, project }: { dialog: ProjectDialog | null; onClose: () => void; project: OpenProjectApi }) {
  const { t } = useTranslation();
  if (dialog === null || project.project === null) return null;
  const files = project.project.files;
  // A Local folder project's files are deleted from disk, and nothing brings them back.
  const onDisk = project.kind === "local";
  const place = project.kind === "example" ? null : project.kind;
  const fileProblem = (current?: string) => (name: string) => {
    const problem = fileNameProblem(name, files, current);
    return problem === null ? null : t(`machines.projects.fileName.${problem}`, { name: name.trim() });
  };

  switch (dialog.kind) {
    case "newFile":
      return <InFolderDialog what="file" project={project} folder={dialog.folder ?? parentPath(project.activeFile)} onClose={onClose} />;
    case "newFolder":
      return <InFolderDialog what="folder" project={project} folder={dialog.folder ?? parentPath(project.activeFile)} onClose={onClose} />;
    case "renameFolder":
      return <RenameFolderDialog project={project} folder={dialog.folder ?? parentPath(project.activeFile)} onDisk={onDisk} onClose={onClose} />;
    case "deleteFolder":
      return <DeleteFolderDialog project={project} folder={dialog.folder ?? parentPath(project.activeFile)} onDisk={onDisk} onClose={onClose} />;
    case "renameFile":
      return (
        <NameDialog
          title={t("machines.projects.renameFile.title", { file: dialog.path })}
          label={t("machines.projects.fileName.label")}
          confirm={t("machines.projects.renameFile.confirm")}
          initial={dialog.path}
          problemOf={(name) => (name.trim() === dialog.path ? t("machines.projects.fileName.same") : fileProblem(dialog.path)(name))}
          monospace
          onDone={(name) => project.renameFile(dialog.path, name)}
          onClose={onClose}
          testId="project-rename-file"
        />
      );
    case "renameProject":
      return (
        <NameDialog
          title={t("machines.projects.renameProject.title")}
          label={t("machines.projects.renameProject.label")}
          confirm={t("machines.projects.renameProject.confirm")}
          initial={project.title ?? ""}
          problemOf={(name) => (name.trim() === "" ? t("machines.projects.renameProject.empty") : null)}
          monospace={false}
          onDone={project.renameProject}
          onClose={onClose}
          testId="project-rename"
        />
      );
    case "moveProject": {
      const space = place === null ? null : spaceOf(place);
      const tree = { folders: space?.snapshot().folders ?? [], projects: (space?.snapshot().projects ?? []).map((other) => other.path) };
      return (
        <NameDialog
          title={t("machines.projects.moveProject.title")}
          label={t("machines.projects.moveProject.label")}
          confirm={t("machines.projects.moveProject.confirm")}
          initial={project.folder}
          problemOf={(name) => {
            const into = normalPath(name);
            if (into === project.folder) return t("machines.projects.moveProject.same");
            if (into === "") return null;
            // A name taken there is no problem: the project takes the next free one (`starter-2`).
            const problem =
              pathProblem(into) ?? (tree.projects.some((other) => isWithin(into, other)) ? "intoProject" : into.split("/").length >= MAX_DEPTH ? "tooDeep" : null);
            return problem === null ? null : t(`machines.projects.folder.${problem}`, { name: into });
          }}
          monospace
          onDone={(name) => void project.moveProject(normalPath(name))}
          onClose={onClose}
          help={t(onDisk ? "machines.projects.moveProject.helpLocal" : "machines.projects.moveProject.help")}
          required={false}
          testId="project-move"
        />
      );
    }
    case "deleteFile":
      return (
        <ConfirmDialog
          open
          onClose={onClose}
          onConfirm={() => {
            project.deleteFile(dialog.path);
            onClose();
          }}
          title={t("machines.projects.deleteFile.title", { file: dialog.path })}
          message={t(onDisk ? "machines.projects.deleteFile.messageLocal" : "machines.projects.deleteFile.message")}
          confirmLabel={t("machines.projects.deleteFile.confirm")}
          cancelLabel={t("machines.projects.cancel")}
          tone="destructive"
          testId="project-delete-file"
        />
      );
    case "reset":
      return (
        <ConfirmDialog
          open
          onClose={onClose}
          onConfirm={() => {
            project.reset();
            onClose();
          }}
          title={t("machines.projects.reset.title")}
          message={t("machines.projects.reset.message")}
          confirmLabel={t("machines.projects.reset.confirm")}
          cancelLabel={t("machines.projects.cancel")}
          tone="destructive"
          testId="project-reset"
        />
      );
    case "deleteProject":
      return (
        <ConfirmDialog
          open
          onClose={onClose}
          onConfirm={() => {
            project.deleteProject();
            onClose();
          }}
          title={t("machines.projects.deleteProject.title", { title: project.title ?? "" })}
          message={t(onDisk ? "machines.projects.deleteProject.messageLocal" : "machines.projects.deleteProject.message")}
          confirmLabel={t("machines.projects.deleteProject.confirm")}
          cancelLabel={t("machines.projects.cancel")}
          tone="destructive"
          testId="project-delete"
        />
      );
    case "clone":
      return <TransferDialog mode="clone" project={project} onClose={onClose} />;
    case "copyTo":
      return <TransferDialog mode="copy" project={project} onClose={onClose} />;
    case "moveTo":
      return <TransferDialog mode="move" project={project} onClose={onClose} />;
  }
}
