import { useState } from "react";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import MoreVertRoundedIcon from "@mui/icons-material/MoreVertRounded";
import NavigateNextRoundedIcon from "@mui/icons-material/NavigateNextRounded";
import RestoreRoundedIcon from "@mui/icons-material/RestoreRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import { Link as RouterLink, useLocation } from "react-router";
import { useTranslation } from "react-i18next";

import { visuallyHidden } from "../../../design-system/components/a11y";
import { InlineAlert } from "../../../design-system/components/feedback";
import { AnchoredMenu } from "../../../design-system/components/menus";
import { Breadcrumbs, type Crumb } from "../../../design-system/components/navigation";
import { PanelTabs, tabPanelProps } from "../../../design-system/components/tabs";
import { IconAction } from "../../../design-system/components/toolbars";
import CodeEditor, { type Reveal } from "../playground/CodeEditor";
import type { CompileError, Compiled } from "../playground/compile";
import { ENTRY_FILE } from "../projects/projectFiles";
import { projectRoute } from "../projects/projectNav";
import { EXAMPLE_GROUPS } from "../projects/shipped";
import ProjectDialogs, { type ProjectDialog } from "./ProjectDialogs";
import type { OpenProjectApi } from "./useOpenProject";

/** The file tabs' and their panel's ids (`tabPanelProps`). */
const FILES_ID_PREFIX = "runtime-v2-files";

/**
 * **The Code tab of a project**: where the file on screen is and what may be done with the project, a tab per file
 * opened, the file in CodeMirror, and — when the project doesn't compile — the error, in its file, at its line.
 *
 * - **The trail** (the design system's `Breadcrumbs`) is the sidebar's path to the file: `Examples › <group> ›
 *   <project> › <file>` for a shipped example, `My projects › <project> › <file>` for a clone. The project's crumb
 *   opens its entry (the page's query kept); Examples, My projects and a group have no page of their own, so they
 *   are words. After it, smaller, the machine's size.
 * - **A shipped example** is read only: a line says so, beside **Clone**, which makes it the reader's own project
 *   (My projects) and opens it there.
 * - **A clone** is the reader's: its edits save themselves (a word says when), **Reset changes** brings back the
 *   files it was cloned from (asked first), and its menu renames or deletes the file on screen (never the entry) or
 *   the project itself (deleting asked first).
 * - **The tabs**: the files opened this visit (from the sidebar, an error's place, a new file), the entry first,
 *   marked and always open (`closable: false`). Every other tab closes by the design system's `PanelTabs` (`onClose`:
 *   its ×, a middle click, **Delete** while it has the focus, or the **Close <file>** button after the strip), the
 *   one on screen handing over to its neighbour (`useOpenProject`'s `closeFile`, which moves the address).
 *   **New file** (`+`) ends the row: on a clone it asks the name (`ProjectDialogs`) and opens the
 *   file; on an example it is off, saying to clone it, as the read-only line does.
 * - **The error**: the loader's or the code's own message, and a button naming its file and place that opens that
 *   file with the cursor there. The machine on the other tabs is the last one that compiled.
 */
export default function ProjectCodePane({ project, compiled, error }: { project: OpenProjectApi; compiled: Compiled | null; error: CompileError | null }) {
  const { t } = useTranslation();
  const { search } = useLocation();
  const rtl = useTheme().direction === "rtl";
  const [reveal, setReveal] = useState<(Reveal & { file: string }) | undefined>(undefined);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [dialog, setDialog] = useState<ProjectDialog | null>(null);
  const open = project.project;
  const readOnly = open?.readOnly ?? true;
  const active = project.activeFile;
  const code = open?.files[active] ?? "";

  const message = error === null ? null : error.kind === "raw" ? error.message : t(`machines.playground.errors.${error.kind}`, { module: error.module, file: error.file });
  const place =
    error === null
      ? null
      : error.line === undefined
        ? error.file === undefined
          ? null
          : t("machines.projects.errorFile", { file: error.file })
        : error.column === undefined
          ? t("machines.projects.errorPlaceLine", { file: error.file ?? ENTRY_FILE, line: error.line })
          : t("machines.projects.errorPlace", { file: error.file ?? ENTRY_FILE, line: error.line, column: error.column });
  /** The error's file opened, the cursor at its place. */
  const goToError = () => {
    if (error === null) return;
    const file = error.file ?? ENTRY_FILE;
    if (file !== active) project.openFile(file);
    if (error.line !== undefined) setReveal({ file, line: error.line, column: error.column, n: (reveal?.n ?? 0) + 1 });
  };

  // ─── The tabs ──────────────────────────────────────────────────────────────────────────────────────────────────
  // The path left to right whatever the language (data); the entry's mark in the reader's words.
  const fileLabel = (path: string) => (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center" }}>
      <Box component="span" dir="ltr" sx={{ fontFamily: "fontFamilyMonospace", fontSize: 13 }}>
        {path}
      </Box>
      {path === ENTRY_FILE && " "}
      {path === ENTRY_FILE && (
        <Box component="span" sx={{ color: "text.secondary", marginInlineStart: 0.5 }}>
          {t("machines.projects.entryMark")}
        </Box>
      )}
    </Box>
  );

  // ─── The trail ─────────────────────────────────────────────────────────────────────────────────────────────────
  const crumbs: Crumb[] =
    project.kind === "example"
      ? [
          { id: "examples", label: t("nav.folders.examples"), plain: true },
          ...(project.group === undefined ? [] : [{ id: "group", label: t(EXAMPLE_GROUPS[project.group]), plain: true }]),
        ]
      : [{ id: "my-projects", label: t("nav.folders.myProjects"), plain: true }];
  if (project.title !== undefined) {
    crumbs.push({ id: "project", label: project.title, link: { component: RouterLink, to: `${projectRoute(project.kind, project.id)}${search}` } });
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0, gap: 1, p: 1.5 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
        {/* The tab's heading, for a screen reader's list of them; the trail is what is seen. */}
        <Typography component="h2" sx={visuallyHidden}>
          {t("machines.playground.code.title")}
        </Typography>
        <Breadcrumbs
          crumbs={crumbs}
          current={
            <Box component="span" dir="ltr" sx={{ fontFamily: "fontFamilyMonospace", fontSize: 13 }}>
              {active}
            </Box>
          }
          ariaLabel={t("machines.projects.breadcrumbs")}
          // A chevron pointing the way the trail runs: turned by hand under Hebrew, as MUI's icons are not.
          separator={<NavigateNextRoundedIcon fontSize="small" sx={{ color: "text.secondary", transform: rtl ? "scaleX(-1)" : undefined }} />}
          testId="project-breadcrumbs"
        />
        {compiled !== null && error === null && (
          <Typography variant="caption" sx={{ color: "text.secondary" }} data-testid="playground-compiled">
            {t("machines.projects.compiled", { count: compiled.chart.nodes.length, files: project.files.length })}
          </Typography>
        )}
        <Box sx={{ flex: 1 }} />
        {open !== null && !readOnly && (
          <>
            <Typography variant="caption" role="status" sx={{ color: "text.secondary" }} data-testid="project-save-status">
              {t(project.saving ? "machines.projects.saving" : "machines.projects.saved")}
            </Typography>
            <Button size="small" variant="outlined" startIcon={<RestoreRoundedIcon />} disabled={!project.changed} onClick={() => setDialog({ kind: "reset" })}>
              {t("machines.projects.reset.action")}
            </Button>
            <IconAction label={t("machines.projects.menu")} popupOpen={menuAnchor !== null} onClick={(event) => setMenuAnchor(event.currentTarget)} testId="project-menu-button">
              <MoreVertRoundedIcon fontSize="small" />
            </IconAction>
            <AnchoredMenu
              anchorEl={menuAnchor}
              onClose={() => setMenuAnchor(null)}
              entries={[
                { id: "rename-file", label: t("machines.projects.renameFile.action", { file: active }), disabled: active === ENTRY_FILE, onClick: () => setDialog({ kind: "renameFile", path: active }) },
                { id: "delete-file", label: t("machines.projects.deleteFile.action", { file: active }), disabled: active === ENTRY_FILE, onClick: () => setDialog({ kind: "deleteFile", path: active }) },
                { id: "rename-project", label: t("machines.projects.renameProject.action"), onClick: () => setDialog({ kind: "renameProject" }) },
                { id: "delete-project", label: t("machines.projects.deleteProject.action"), onClick: () => setDialog({ kind: "deleteProject" }) },
              ]}
              testId="project-menu"
            />
          </>
        )}
      </Box>
      {open !== null && readOnly && (
        <Box
          data-testid="project-read-only"
          sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", px: 1.5, py: 0.75, borderRadius: 1, bgcolor: "action.hover" }}
        >
          <LockOutlinedIcon fontSize="small" sx={{ color: "text.secondary" }} />
          <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }}>
            {t("machines.projects.readOnly")}
          </Typography>
          <Button size="small" variant="contained" startIcon={<ContentCopyRoundedIcon />} onClick={() => void project.clone()} data-testid="project-clone">
            {t("machines.projects.clone")}
          </Button>
        </Box>
      )}
      {open !== null && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, minWidth: 0 }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <PanelTabs
              tabs={project.openFiles.map((path) => ({ id: path, label: fileLabel(path), closable: path !== ENTRY_FILE }))}
              value={project.openFiles.includes(active) ? active : false}
              onChange={project.openFile}
              onClose={project.closeFile}
              closeLabel={(tab) => t("machines.projects.closeFile", { file: tab.id })}
              fullWidth={false}
              ariaLabel={t("machines.projects.filesLabel")}
              idPrefix={FILES_ID_PREFIX}
              testId="project-files"
            />
          </Box>
          <IconAction
            label={t(readOnly ? "machines.projects.newFile.cloneFirst" : "machines.projects.newFile.action")}
            onClick={() => setDialog({ kind: "newFile" })}
            disabled={readOnly}
            testId="project-new-file-button"
          >
            <AddRoundedIcon fontSize="small" />
          </IconAction>
        </Box>
      )}
      {/* A flex column whose child (ForceLTR's wrapper, which has no height of its own) fills it, so the editor's
          height: 100% resolves and CodeMirror scrolls inside instead of growing past the pane. */}
      <Box
        {...tabPanelProps(FILES_ID_PREFIX, active)}
        sx={{
          flex: 1,
          minHeight: { xs: "45vh", md: 0 },
          display: "flex",
          flexDirection: "column",
          "& > *": { flex: 1, minHeight: 0, display: "flex", flexDirection: "column" },
        }}
      >
        {open === null ? (
          <Typography variant="body2" sx={{ color: "text.secondary" }} data-testid="project-loading">
            {t("machines.projects.loading")}
          </Typography>
        ) : (
          <CodeEditor
            // A new editor per file: its own undo history, its own read-only state.
            key={`${open.kind}:${open.id}:${active}`}
            value={code}
            onChange={project.edit}
            label={t("machines.projects.editorLabel", { file: active })}
            reveal={reveal?.file === active ? reveal : undefined}
            readOnly={readOnly}
            testId="playground-editor"
          />
        )}
      </Box>
      {error !== null && (
        <InlineAlert
          severity="error"
          dense
          title={t("machines.playground.code.errorTitle")}
          testId="playground-error"
          action={
            place !== null ? (
              <Button size="small" color="inherit" onClick={goToError} data-testid="playground-error-place">
                {place}
              </Button>
            ) : undefined
          }
        >
          <Box component="span" dir="auto" sx={{ display: "block", fontFamily: "fontFamilyMonospace", fontSize: 13, overflowWrap: "anywhere" }}>
            {message}
          </Box>
          {compiled !== null && (
            <Box component="span" sx={{ display: "block", mt: 0.5 }}>
              {t("machines.playground.code.lastGood")}
            </Box>
          )}
        </InlineAlert>
      )}
      <ProjectDialogs dialog={dialog} onClose={() => setDialog(null)} project={project} />
    </Box>
  );
}
