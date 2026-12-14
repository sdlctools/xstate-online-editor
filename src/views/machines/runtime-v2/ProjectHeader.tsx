import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";

import { useOwnPageHeading } from "../../main/pageTitle";
import type { CompileError, Compiled } from "../playground/compile";
import PlaceTrail from "./PlaceTrail";
import type { OpenProjectApi } from "./useOpenProject";

/**
 * **Runtime v2's header: where the project is**, the sidebar's path to it (`PlaceTrail`): the place and the folders
 * it is in, then the project: `Examples › basics › <project>` for a shipped example, `My projects › <folders…> ›
 * <project>` for the reader's, `Local folder › <folders…> › <project>` for one on disk (`yarn local`). The place and
 * each folder link to their page (`FolderView.tsx`); the project is where the reader is, and **it is the page's
 * `h1`**: the trail's current item (`aria-current="page"`, its look) rendered as the heading, so the shell's hidden
 * one steps aside (`useOwnPageHeading`). The file open is not in it: its tab in the Code tab says which. After it,
 * smaller, the machine's size.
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
  useOwnPageHeading();

  return (
    <Box sx={{ display: "flex", alignItems: "baseline", columnGap: 1.5, rowGap: 0.5, flexWrap: "wrap", mb: 1.5 }} data-testid="runtime-v2-header">
      <PlaceTrail kind={project.kind} folder={project.folder} current={title} ariaLabel={t("machines.projects.breadcrumbs")} testId="project-breadcrumbs" />
      {compiled !== null && error === null && (
        <Typography variant="caption" sx={{ color: "text.secondary" }} data-testid="playground-compiled">
          {t("machines.projects.compiled", { count: compiled.chart.nodes.length })}
        </Typography>
      )}
    </Box>
  );
}
