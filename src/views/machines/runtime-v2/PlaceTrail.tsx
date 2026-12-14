import NavigateNextRoundedIcon from "@mui/icons-material/NavigateNextRounded";
import { useTheme } from "@mui/material/styles";
import { Link as RouterLink, useLocation } from "react-router";
import { useTranslation } from "react-i18next";

import { Breadcrumbs, type Crumb } from "../../../design-system/components/navigation";
import { folderRoute, placeNameKey, type ProjectKind } from "../projects/projectNav";
import { segmentsOf } from "../projects/projectPaths";

/**
 * **Where something is in a place** — the page's header trail (the design system's `Breadcrumbs`): the place, then
 * the folders on the way (`folder`, their path; `""`: none), then where the reader is (`current`), **the page's `h1`**;
 * at the place's own page (`top`) the place alone, the heading.
 * The place and each folder are links to their page (`FolderView.tsx`: what the folder holds, as cards), keeping the
 * address's query (the tab, the view), so a project opened from there opens as the last one was seen. The sidebar
 * stays the tree to browse without leaving the page; the trail is the way up.
 */
export default function PlaceTrail({
  kind,
  folder,
  current,
  top = false,
  ariaLabel,
  testId,
}: {
  kind: ProjectKind;
  folder: string;
  current: string;
  top?: boolean;
  ariaLabel: string;
  testId: string;
}) {
  const { t } = useTranslation();
  const { search } = useLocation();
  const rtl = useTheme().direction === "rtl";
  const names = segmentsOf(folder);
  const link = (path: string) => ({ component: RouterLink, to: `${folderRoute(kind, path)}${search}` });
  const crumbs: Crumb[] = top
    ? []
    : [
        { id: kind, label: t(placeNameKey(kind)), link: link("") },
        // The folders on the way, as the sidebar draws them (data: their own names).
        ...names.map((name, at) => ({ id: `folder-${at}`, label: name, link: link(names.slice(0, at + 1).join("/")) })),
      ];
  return (
    <Breadcrumbs
      crumbs={crumbs}
      current={current}
      currentComponent="h1"
      ariaLabel={ariaLabel}
      // A chevron pointing the way the trail runs: turned by hand under Hebrew, as MUI's icons are not.
      separator={<NavigateNextRoundedIcon fontSize="small" sx={{ color: "text.secondary", transform: rtl ? "scaleX(-1)" : undefined }} />}
      testId={testId}
    />
  );
}
