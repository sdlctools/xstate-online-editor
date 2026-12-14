import { useState } from "react";
import { useTranslation } from "react-i18next";

import { ConfirmDialog } from "../../../design-system/components/dialogs";
import { RadioGroupField, TextInputField } from "../../../design-system/components/forms";
import { fileNameProblem, folderPathProblem, normalFolder, withDefaultExtension } from "../projects/projectFiles";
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
  | { kind: "clone" };

/**
 * **A name asked for** — a new file's, a file's new one, the project's, the folder it moves to — in the design
 * system's confirm dialog: the field, what is wrong with it (said under it once something is typed, else the `help`),
 * and the confirm off until it is right. A name not `required` may be empty (a folder: the top).
 */
function NameDialog({
  title,
  label,
  confirm,
  initial,
  problemOf,
  monospace,
  onDone,
  onClose,
  testId,
  help,
  required = true,
}: {
  title: string;
  label: string;
  confirm: string;
  initial: string;
  /** What is wrong with a name, in words, or `null`. */
  problemOf: (name: string) => string | null;
  monospace: boolean;
  onDone: (name: string) => void;
  onClose: () => void;
  testId: string;
  help?: string;
  required?: boolean;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(initial);
  const problem = problemOf(name);
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      onConfirm={() => {
        if (problem !== null) return;
        onDone(name.trim());
        onClose();
      }}
      title={title}
      confirmLabel={confirm}
      cancelLabel={t("machines.projects.cancel")}
      confirmDisabled={problem !== null}
      testId={testId}
    >
      <TextInputField
        label={label}
        value={name}
        onChange={setName}
        error={problem !== null && name !== initial}
        helperText={name !== initial ? (problem ?? help) : help}
        dir={monospace ? "ltr" : "auto"}
        monospace={monospace}
        required={required}
        testId={`${testId}-name`}
      />
    </ConfirmDialog>
  );
}

/**
 * **Where a clone goes** (under `yarn local`): My projects, in this browser, or the Local folder, on disk (its path
 * said) — radios in the design system's confirm dialog, My projects first and chosen.
 */
function CloneDialog({ project, onClose }: { project: OpenProjectApi; onClose: () => void }) {
  const { t } = useTranslation();
  const [to, setTo] = useState<ProjectPlace>("mine");
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      onConfirm={() => {
        void project.clone(to);
        onClose();
      }}
      title={t("machines.projects.cloneTo.title")}
      confirmLabel={t("machines.projects.clone")}
      cancelLabel={t("machines.projects.cancel")}
      testId="project-clone-to"
    >
      <RadioGroupField<ProjectPlace>
        label={t("machines.projects.cloneTo.label")}
        options={project.cloneTargets.map((value) => ({ value, label: t(`machines.projects.cloneTo.${value}`) }))}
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
        testId="project-clone-to-place"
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
    case "moveProject":
      return (
        <NameDialog
          title={t("machines.projects.moveProject.title")}
          label={t("machines.projects.moveProject.label")}
          confirm={t("machines.projects.moveProject.confirm")}
          initial={project.folder}
          problemOf={(name) => {
            const problem = folderPathProblem(name, onDisk);
            if (problem !== null) return t(problem === "invalid" && onDisk ? "machines.projects.folder.invalidLocal" : `machines.projects.folder.${problem}`, { name: name.trim() });
            return normalFolder(name) === project.folder ? t("machines.projects.moveProject.same") : null;
          }}
          // A folder on disk is a path, left to right; one of My projects is the reader's words.
          monospace={onDisk}
          onDone={(name) => void project.moveProject(name)}
          onClose={onClose}
          help={t(onDisk ? "machines.projects.moveProject.helpLocal" : "machines.projects.moveProject.help")}
          required={false}
          testId="project-move"
        />
      );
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
      return <CloneDialog project={project} onClose={onClose} />;
  }
}
