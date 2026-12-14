import { useState } from "react";
import { useTranslation } from "react-i18next";

import { ConfirmDialog } from "../../../design-system/components/dialogs";
import { RadioGroupField, TextInputField } from "../../../design-system/components/forms";
import NameDialog from "../projects/NameDialog";
import { spaceOf } from "../projects/places";
import { fileNameProblem, withDefaultExtension } from "../projects/projectFiles";
import { isWithin, MAX_DEPTH, normalPath, pathProblem } from "../projects/projectPaths";
import type { OpenProjectApi, ProjectPlace } from "./useOpenProject";

/** The question open, if any: a name to give, or an operation to confirm. */
export type ProjectDialog =
  | { kind: "newFile" }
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
 * **The project's questions** (`ProjectCodePane`'s): a file's name (new — `.ts` when it names no type — or renamed),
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
      return (
        <NameDialog
          title={t("machines.projects.newFile.title")}
          label={t("machines.projects.fileName.label")}
          confirm={t("machines.projects.newFile.confirm")}
          initial=""
          // A name with no type is a TypeScript file's (`api` → `api.ts`), judged and made as such.
          problemOf={(name) => fileProblem()(withDefaultExtension(name))}
          monospace
          onDone={(name) => project.addFile(withDefaultExtension(name))}
          onClose={onClose}
          testId="project-new-file"
        />
      );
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
