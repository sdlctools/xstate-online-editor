import { useState, useSyncExternalStore, type ReactNode } from "react";
import CreateNewFolderOutlinedIcon from "@mui/icons-material/CreateNewFolderOutlined";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import FolderOpenRoundedIcon from "@mui/icons-material/FolderOpenRounded";
import MoreVertRoundedIcon from "@mui/icons-material/MoreVertRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import Typography from "@mui/material/Typography";
import { Link as RouterLink, useLocation } from "react-router";
import { useTranslation } from "react-i18next";

import { AnchoredMenu } from "../../../design-system/components/menus";
import { EmptyState } from "../../../design-system/components/states";
import { IconAction } from "../../../design-system/components/toolbars";
import { MONOSPACE_FONT_FAMILY, paletteVar } from "../../../design-system/theme";
import { asAppLanguage } from "../../../i18n";
import { localizedText, type LocalizedText } from "../../../lib/localizedText";
import { useOwnPageHeading, usePageTitle } from "../../main/pageTitle";
import MapPreview from "../map/MapPreview";
import { folderActionsOf, openFolderDialog } from "../projects/folderActions";
import FolderDialogs from "../projects/FolderDialogs";
import { folderContents, type FolderSummary } from "../projects/folderContents";
import { LOCAL_FOLDER_COMMAND, localFolderSnapshot, localStore, subscribeLocalFolder } from "../projects/localFolder";
import { myProjectsSnapshot, subscribeMyProjects } from "../projects/myProjects";
import type { ProjectPlace } from "../projects/places";
import { titleOf } from "../projects/projectMeta";
import { FOLDER_ICON, folderRoute, placeNameKey, PROJECT_ICON, projectRoute, type ProjectKind } from "../projects/projectNav";
import { lastSegment, parentPath } from "../projects/projectPaths";
import type { SpaceSnapshot } from "../projects/projectSpace";
import { SHIPPED_FOLDERS, SHIPPED_PROJECTS } from "../projects/shipped";
import PlaceTrail from "./PlaceTrail";
import { useProjectPreview, type PreviewSource } from "./useProjectPreview";

/** A project as its card shows it: its path, its title, and what its map is drawn from. */
type CardProject = { path: string; title: LocalizedText; source: PreviewSource };

/** The cards' grid: as many columns as fit, each at least this wide. */
const CARD_MIN_PX = 220;
/** A project card's map's height. */
const PREVIEW_PX = 132;

/** A folder card's glimpse shows this many projects at most; past it, the last tile is dimmed under "+N". */
const MOSAIC_TILES = 4;

/** One tile of a folder card's glimpse: a project's map, small (nothing while it is drawn, or when it can't be). */
function MosaicTile({ project, more, area }: { project: CardProject; more: number; area: string }) {
  const preview = useProjectPreview(project.source);
  return (
    <Box sx={{ gridArea: area, position: "relative", minWidth: 0, minHeight: 0, bgcolor: "background.paper", borderRadius: 1, overflow: "hidden", p: 0.5 }} data-testid={`folder-tile-${project.path}`}>
      {preview.kind === "ok" ? (
        <MapPreview tree={preview.tree} compact testId={`folder-tile-map-${project.path}`} />
      ) : (
        preview.kind === "error" && (
          <Box sx={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "text.disabled" }}>
            <ErrorOutlineRoundedIcon fontSize="small" />
          </Box>
        )
      )}
      {more > 0 && (
        // The rest, said over the last tile, as a gallery says the photos it doesn't show.
        <Box
          sx={(theme) => ({
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: `color-mix(in srgb, ${paletteVar(theme, "background.paper")} 70%, transparent)`,
          })}
          data-testid="folder-tile-more"
        >
          <Typography variant="h5" component="span" sx={{ fontWeight: 700, color: "text.primary" }}>
            +{more}
          </Typography>
        </Box>
      )}
    </Box>
  );
}

/**
 * The tiles' layout by how many there are: one fills the glimpse, two side by side, three a large one and two
 * stacked beside it, four a square of four.
 */
const MOSAIC_AREAS: Readonly<Record<number, string>> = { 1: '"a a" "a a"', 2: '"a b" "a b"', 3: '"a b" "a c"', 4: '"a b" "c d"' };

/**
 * A folder's glimpse, as a gallery shows an album: the maps of the first projects in it (at any depth, by path), the
 * last tile dimmed under "+N" when there are more; an empty folder, its icon. A picture only: the card's words say
 * how much is in it.
 */
function FolderMosaic({ folder, projectAt }: { folder: FolderSummary; projectAt: (path: string) => CardProject | undefined }) {
  const shown = folder.inside.slice(0, MOSAIC_TILES).flatMap((path) => projectAt(path) ?? []);
  const more = folder.inside.length - MOSAIC_TILES;
  return (
    <Box
      aria-hidden="true"
      sx={{ height: PREVIEW_PX, bgcolor: "background.sunken", borderBottom: 1, borderColor: "divider", p: 0.75 }}
      data-testid={`folder-card-mosaic-${folder.path}`}
      data-tiles={shown.length}
    >
      {shown.length === 0 ? (
        <Box sx={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <FolderOpenRoundedIcon sx={{ color: "text.disabled", fontSize: 48 }} />
        </Box>
      ) : (
        <Box sx={{ height: "100%", display: "grid", gap: 0.75, gridTemplateColumns: "1fr 1fr", gridTemplateRows: "1fr 1fr", gridTemplateAreas: MOSAIC_AREAS[shown.length] }}>
          {shown.map((project, at) => (
            <MosaicTile key={project.path} project={project} area={"abcd"[at]} more={at === MOSAIC_TILES - 1 && more > 0 ? more : 0} />
          ))}
        </Box>
      )}
    </Box>
  );
}

/**
 * A folder as a card: a glimpse of what is in it (`FolderMosaic`), its name and how much it holds, and in a reader's
 * place its ⋮ (New folder, Rename, Move, Delete).
 */
function FolderCard({ kind, folder, to, projectAt }: { kind: ProjectKind; folder: FolderSummary; to: string; projectAt: (path: string) => CardProject | undefined }) {
  const { t } = useTranslation();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const actions = kind === "example" ? [] : folderActionsOf(kind)(folder.path);
  const counts = [
    ...(folder.folders > 0 ? [t("machines.folderView.folderCount", { count: folder.folders })] : []),
    ...(folder.projects > 0 ? [t("machines.folderView.projectCount", { count: folder.projects })] : []),
  ];
  return (
    <Card variant="outlined" sx={{ position: "relative", height: "100%" }} data-testid={`folder-card-${folder.path}`}>
      <CardActionArea component={RouterLink} to={to} sx={{ display: "flex", flexDirection: "column", alignItems: "stretch", height: "100%" }}>
        <FolderMosaic folder={folder} projectAt={projectAt} />
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, p: 2, paddingInlineEnd: actions.length > 0 ? 6 : 2, flexGrow: 1 }}>
          <FOLDER_ICON sx={{ color: "text.secondary", flexShrink: 0 }} />
          <Box sx={{ minWidth: 0 }}>
            <Typography dir="auto" sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
              {folder.name}
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              {counts.length > 0 ? counts.join(" · ") : t("machines.folderView.emptyFolder")}
            </Typography>
          </Box>
        </Box>
      </CardActionArea>
      {actions.length > 0 && (
        // Beside the name, outside the card's link (a button in a link is no button).
        <Box sx={{ position: "absolute", bottom: 16, insetInlineEnd: 4 }}>
          <IconAction label={t("nav.folderActions", { name: folder.name })} popupOpen={anchor !== null} onClick={(event) => setAnchor(event.currentTarget)} testId={`folder-card-actions-${folder.path}`}>
            <MoreVertRoundedIcon fontSize="small" sx={{ color: "text.secondary" }} />
          </IconAction>
          <AnchoredMenu
            anchorEl={anchor}
            onClose={() => setAnchor(null)}
            entries={actions.map((action) => ({ id: action.id, label: t(action.labelKey, { ...action.values }), onClick: action.onSelect }))}
            testId={`folder-card-menu-${folder.path}`}
          />
        </Box>
      )}
    </Card>
  );
}

/** A project as a card: its machine's map, small, then its title and its folder's name. */
function ProjectCard({ project, to }: { project: CardProject; to: string }) {
  const { t, i18n } = useTranslation();
  const preview = useProjectPreview(project.source);
  const title = localizedText(project.title, asAppLanguage(i18n.language));
  return (
    <Card variant="outlined" sx={{ height: "100%" }} data-testid={`project-card-${project.path}`}>
      <CardActionArea component={RouterLink} to={to} sx={{ display: "flex", flexDirection: "column", alignItems: "stretch", height: "100%" }}>
        <Box
          sx={{ height: PREVIEW_PX, bgcolor: "background.sunken", borderBottom: 1, borderColor: "divider", p: 1, display: "flex", alignItems: "center", justifyContent: "center", color: "text.secondary" }}
          data-testid={`project-card-preview-${project.path}`}
          data-preview={preview.kind}
        >
          {preview.kind === "ok" ? (
            <MapPreview tree={preview.tree} testId={`project-card-map-${project.path}`} />
          ) : preview.kind === "error" ? (
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <ErrorOutlineRoundedIcon fontSize="small" />
              <Typography variant="body2">{t("machines.folderView.previewError")}</Typography>
            </Box>
          ) : (
            <Typography variant="body2">{t("machines.folderView.previewLoading")}</Typography>
          )}
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, p: 2, flexGrow: 1 }}>
          <PROJECT_ICON sx={{ color: "text.secondary", flexShrink: 0 }} />
          <Box sx={{ minWidth: 0 }}>
            <Typography dir="auto" sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
              {title}
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              <Box component="span" dir="ltr" sx={{ fontFamily: MONOSPACE_FONT_FAMILY }}>
                {lastSegment(project.path)}
              </Box>
              {preview.kind === "ok" && ` · ${t("machines.folderView.states", { count: preview.states })}`}
            </Typography>
          </Box>
        </Box>
      </CardActionArea>
    </Card>
  );
}

/** A grid of cards under its heading. */
function CardSection({ heading, id, children }: { heading: string; id: string; children: ReactNode }) {
  return (
    <Box component="section" aria-labelledby={id} sx={{ mb: 3 }}>
      <Typography id={id} component="h2" variant="subtitle2" sx={{ color: "text.secondary", mb: 1 }}>
        {heading}
      </Typography>
      <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 2, gridTemplateColumns: `repeat(auto-fill, minmax(${CARD_MIN_PX}px, 1fr))` }}>
        {children}
      </Box>
    </Box>
  );
}

/** A place's tree, as a folder's page takes it: its folders, its projects, whether it is in and can be written to. */
function usePlace(kind: ProjectKind): { folders: readonly string[]; projects: CardProject[]; connection: SpaceSnapshot["connection"] | "ok" } {
  const mine = useSyncExternalStore(subscribeMyProjects, myProjectsSnapshot);
  const local = useSyncExternalStore(subscribeLocalFolder, localFolderSnapshot);
  if (kind === "example") {
    return {
      folders: SHIPPED_FOLDERS,
      projects: SHIPPED_PROJECTS.map((project) => ({ path: project.id, title: project.title, source: { key: `example:${project.id}`, load: project.load } })),
      connection: "ok",
    };
  }
  const snapshot = kind === "mine" ? mine : local;
  if (snapshot === null) return { folders: [], projects: [], connection: "loading" };
  return {
    folders: snapshot.folders,
    projects: snapshot.projects.map((project) => ({ path: project.path, title: titleOf(project.meta, project.path), source: { key: `${kind}:${project.path}`, files: project.files } })),
    connection: snapshot.connection,
  };
}

/**
 * **A folder's page** (`/projects/team/drafts`, `/examples/basics`, `/local`; a place's top at its own name): what the
 * folder holds, as cards — **its folders** (a glimpse of the maps of the projects in each, as a gallery shows an
 * album: up to four, the last under "+N" when there are more; their names, how much is in each; in the reader's
 * places a ⋮ of Rename, Move, Delete, New folder) and **its projects** (each its machine's map, small: `MapPreview`, and its title); a card
 * opens its folder's page or its project, keeping the address's query. The header is the trail up (`PlaceTrail`), the
 * folder its `h1`, and in the reader's places **New folder** — made here, in the folder on screen. Reached from the
 * trail of a project's page or of another folder's; the sidebar stays the tree to browse without leaving the page.
 */
export default function FolderView({ kind, path }: { kind: ProjectKind; path: string }) {
  const { t, i18n } = useTranslation();
  const { search } = useLocation();
  const place = usePlace(kind);
  const name = path === "" ? t(placeNameKey(kind)) : lastSegment(path);
  useOwnPageHeading();
  usePageTitle(name, { alone: true });
  const writable: ProjectPlace | null = kind !== "example" && place.connection === "ok" ? kind : null;
  const contents = place.connection === "ok" ? folderContents({ folders: place.folders, projects: place.projects.map((project) => project.path) }, path) : null;
  const byPath = new Map(place.projects.map((project) => [project.path, project]));
  const language = asAppLanguage(i18n.language);
  const projects = (contents?.projects ?? []).map((at) => byPath.get(at)!);
  projects.sort((a, b) => localizedText(a.title, language).localeCompare(localizedText(b.title, language)));
  const newFolder = writable !== null && (
    <Button variant="outlined" size="small" startIcon={<CreateNewFolderOutlinedIcon />} onClick={() => openFolderDialog({ kind: "newFolder", place: writable, path })} data-testid="folder-view-new-folder">
      {t("machines.folderView.newFolder")}
    </Button>
  );

  return (
    <Box data-testid="folder-view" sx={{ display: "flex", flexDirection: "column", minHeight: 0 }}>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", columnGap: 2, rowGap: 1, flexWrap: "wrap", mb: 2 }}>
        <PlaceTrail kind={kind} folder={parentPath(path)} current={name} top={path === ""} ariaLabel={t("machines.folderView.breadcrumbs")} testId="folder-breadcrumbs" />
        {newFolder}
      </Box>
      {place.connection === "loading" ? (
        <EmptyState testId="folder-view-loading">{t("machines.folderView.loading")}</EmptyState>
      ) : place.connection === "down" || place.connection === "refused" ? (
        <EmptyState
          tone="notice"
          action={
            <Button size="small" variant="outlined" onClick={() => void localStore()?.refresh()}>
              {t("machines.projects.local.retry")}
            </Button>
          }
          testId="folder-view-unavailable"
        >
          {t(place.connection === "down" ? "machines.projects.local.down" : "machines.projects.local.refused", { command: LOCAL_FOLDER_COMMAND })}
        </EmptyState>
      ) : contents !== null && contents.folders.length === 0 && projects.length === 0 ? (
        <EmptyState icon={<FolderOpenRoundedIcon />} action={newFolder || undefined} testId="folder-view-empty">
          {t(kind === "mine" ? "machines.folderView.emptyMine" : "machines.folderView.empty")}
        </EmptyState>
      ) : (
        contents !== null && (
          <>
            {contents.folders.length > 0 && (
              <CardSection heading={t("machines.folderView.folders")} id="folder-view-folders">
                {contents.folders.map((folder) => (
                  <li key={folder.path}>
                    <FolderCard kind={kind} folder={folder} to={`${folderRoute(kind, folder.path)}${search}`} projectAt={(at) => byPath.get(at)} />
                  </li>
                ))}
              </CardSection>
            )}
            {projects.length > 0 && (
              <CardSection heading={t("machines.folderView.projects")} id="folder-view-projects">
                {projects.map((project) => (
                  <li key={project.path}>
                    <ProjectCard project={project} to={`${projectRoute(kind, project.path)}${search}`} />
                  </li>
                ))}
              </CardSection>
            )}
          </>
        )
      )}
      {/* The folders' questions, asked here when the sidebar's tree isn't mounted (a drawer, closed). */}
      <FolderDialogs />
    </Box>
  );
}
