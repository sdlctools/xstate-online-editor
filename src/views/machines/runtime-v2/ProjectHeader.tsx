import NavigateNextRoundedIcon from "@mui/icons-material/NavigateNextRounded";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import { useTranslation } from "react-i18next";

import { Breadcrumbs, type Crumb } from "../../../design-system/components/navigation";
import { useOwnPageHeading } from "../../main/pageTitle";
import type { CompileError, Compiled } from "../playground/compile";
import { folderSegments } from "../projects/projectFiles";
import { EXAMPLE_GROUPS } from "../projects/shipped";
import type { OpenProjectApi } from "./useOpenProject";

/**
 * **Runtime v2's header: where the project is**, the sidebar's path to it (the design system's `Breadcrumbs`):
 * `Examples › <group> › <project>` for a shipped example,
 * `My projects › <folders…> › <project>` for a clone, `Local folder › <folders…> › <project>` for one on disk (`yarn local`). Examples, My projects and a group have no page of their own, so they are
 * words; the project is where the reader is, and **it is the page's `h1`**: the trail's current item
 * (`aria-current="page"`, its look) rendered as the heading (`currentComponent`), so the shell's hidden one steps
 * aside (`useOwnPageHeading`). The file open is not in it: its tab in the Code tab says which. After it, smaller,
 * the machine's size.
 *
 * Rendered only once the project's title is known: until then the shell's hidden `h1` (the screen's name) stands.
 */
export default function ProjectHeader({
  project,
  title,
  compiled,
  error,
}: {
  project: OpenProjectApi;
  title: string;
  compiled: Compiled | null;
  error: CompileError | null;
}) {
  const { t } = useTranslation();
  const rtl = useTheme().direction === "rtl";
  useOwnPageHeading();
  const crumbs: Crumb[] =
    project.kind === "example"
      ? [
          { id: "examples", label: t("nav.folders.examples"), plain: true },
          ...(project.group === undefined ? [] : [{ id: "group", label: t(EXAMPLE_GROUPS[project.group]), plain: true }]),
        ]
      : [
          { id: project.kind, label: t(project.kind === "local" ? "nav.folders.local" : "nav.folders.myProjects"), plain: true },
          // The folders it is in, as the sidebar draws them (data: their own names).
          ...folderSegments(project.folder).map((name, at) => ({ id: `folder-${at}`, label: name, plain: true })),
        ];

  return (
    <Box sx={{ display: "flex", alignItems: "baseline", columnGap: 1.5, rowGap: 0.5, flexWrap: "wrap", mb: 1.5 }} data-testid="runtime-v2-header">
      <Breadcrumbs
        crumbs={crumbs}
        current={title}
        currentComponent="h1"
        ariaLabel={t("machines.projects.breadcrumbs")}
        // A chevron pointing the way the trail runs: turned by hand under Hebrew, as MUI's icons are not.
        separator={<NavigateNextRoundedIcon fontSize="small" sx={{ color: "text.secondary", transform: rtl ? "scaleX(-1)" : undefined }} />}
        testId="project-breadcrumbs"
      />
      {compiled !== null && error === null && (
        <Typography variant="caption" sx={{ color: "text.secondary" }} data-testid="playground-compiled">
          {t("machines.projects.compiled", { count: compiled.chart.nodes.length })}
        </Typography>
      )}
    </Box>
  );
}
