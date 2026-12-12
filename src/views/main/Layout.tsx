import { useState, useCallback } from 'react';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Toolbar from '@mui/material/Toolbar';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import GitHubIcon from '@mui/icons-material/GitHub';
import SettingsRoundedIcon from '@mui/icons-material/SettingsRounded';
import { Link as RouterLink, Outlet, useLocation, useMatches } from 'react-router';
import { useTranslation } from 'react-i18next';
import { NavDrawer } from '../../design-system/components/navigation';
import { IconAction } from '../../design-system/components/toolbars';
import ColorModeIconDropdown from '../../theme/ColorModeIconDropdown';
import LanguageSwitch from '../../theme/LanguageSwitch';
import SideBar from './Sidebar';
import { SHELL_FOOTER_HEIGHT_VAR } from '../../design-system/components/toolbars';
import { Footer, FOOTER_HEIGHT_PX } from './Footer';
import { SHELL_OPTIONS } from './shellOptions';
import { useShellCompact } from './shellCompact';
import { asksCollapsedSidebar, asksExpandedSidebar, screenIdOf, sidebarScopeOf } from './routeHandle';
import { folderContents } from './navTree';
import { BrandLink } from './BrandLink';
import { REPOSITORY_URL } from './repository';
import { SkipLink } from './SkipLink';
import { useShellPage } from './shellPage';
import { useSidebarCollapsed } from './sidebarState';
import { PageTitleContext } from './pageTitle';

/**
 * The nav rail's width, in pixels. Its content is fixed-width (an icon, a
 * label, one level of indent), so it takes a fixed width and the body keeps
 * everything the rail does not need.
 */
const SIDEBAR_WIDTH_PX = 280;
/** Collapsed: a rail of icons — one small icon button and the rail's padding. */
const SIDEBAR_RAIL_WIDTH_PX = 56;

const Header = ({ compact, onOpenNav }: { compact: boolean; onOpenNav: () => void }) => {
    const onSettings = useLocation().pathname.startsWith('/settings');
    const { t } = useTranslation();

    return (
        <AppBar
            position="static"
            elevation={0}
            data-testid="layout-header"
            sx={{
                flexShrink: 0,
                color: 'text.primary',
                bgcolor: 'background.translucent',
                backdropFilter: 'blur(8px)',
                borderBottom: '1px solid',
                borderColor: 'divider',
            }}
        >
            <Toolbar variant="dense" sx={{ gap: compact ? 1 : 2, minHeight: 56 }}>
                {/*
                    Under the breakpoint the sidebar is a drawer, and this is
                    what opens it — a real button with a required name, in the
                    bar that already holds the shell's controls.
                */}
                {compact && (
                    <IconAction
                        label={t('shell.openNav')}
                        onClick={onOpenNav}
                        edge="start"
                        testId="layout-nav-button"
                    >
                        <MenuRoundedIcon fontSize="small" />
                    </IconAction>
                )}

                <BrandLink compact={compact} />

                <Stack direction="row" spacing={compact ? 0.5 : 1} sx={{ alignItems: 'center' }}>
                    {/* The repository (`repository.ts`), in a new tab: the editor stays as it is. */}
                    <IconAction
                        label={t('shell.github')}
                        link={{ href: REPOSITORY_URL, target: '_blank', rel: 'noopener noreferrer' }}
                        testId="layout-github-link"
                    >
                        <GitHubIcon fontSize="small" />
                    </IconAction>
                    {/* Under the breakpoint, the language's short code. */}
                    <LanguageSwitch compact={compact} />
                    <ColorModeIconDropdown />
                    {/* Settings: the app's own chrome, so here and not among the sidebar's screens. */}
                    <IconAction
                        label={t('shell.settings')}
                        link={{ component: RouterLink, to: '/settings' }}
                        color={onSettings ? 'primary' : 'default'}
                        testId="layout-settings-link"
                    >
                        <SettingsRoundedIcon fontSize="small" />
                    </IconAction>
                </Stack>
            </Toolbar>
        </AppBar>
    );
};

/**
 * **The app shell**: the header (brand, language, colour mode), the nav rail
 * at the inline start — a drawer under the breakpoint — the screen in the
 * body, and — when the app turns it on (`SHELL_OPTIONS.footer`) — the footer. Every screen is a child route rendered through the
 * `<Outlet />`; the rail follows the route (`Sidebar.tsx`).
 */
const DefaultLayout = () => {
    /*
      The shell's one breakpoint. A media query rather than a CSS one, because
      what changes is not only the styling: under it the rail is a drawer (a
      different element, mounted only while it is open).
    */
    const compact = useShellCompact();

    /*
      The navigation drawer, open only under the breakpoint. It closes on a
      navigation — `location.key` changes on every one, a link to the route
      already shown included — and when the window grows back past the
      breakpoint, where the rail is on screen. Both are adjusted during render
      against what was last seen, React's own answer to "reset state when a
      value changes"; an effect would paint the open drawer for a frame first.
    */
    const location = useLocation();
    const [navOpen, setNavOpen] = useState(false);
    const [seenLocationKey, setSeenLocationKey] = useState(location.key);
    if (seenLocationKey !== location.key) {
        setSeenLocationKey(location.key);
        if (navOpen) setNavOpen(false);
    }
    if (navOpen && !compact) setNavOpen(false);
    const openNav = useCallback(() => setNavOpen(true), []);
    const closeNav = useCallback(() => setNavOpen(false), []);

    /*
      The page — its title, head, `h1` and the focus on a navigation — as
      every layout frames it (`shellPage.tsx`).
    */
    const matches = useMatches();
    const { t } = useTranslation();
    const { pageStore, head, mainProps, hiddenHeading, focusMain } = useShellPage();
    /*
      The sidebar's width: the reader's choice, unless the screen asks for the
      room (`sidebarState.ts`). Only above the breakpoint — under it the
      sidebar is a drawer, always whole.
    */
    const sidebarScope = sidebarScopeOf(matches);
    const [navCollapsed, toggleNavCollapsed] = useSidebarCollapsed(
        screenIdOf(matches),
        asksCollapsedSidebar(matches),
        asksExpandedSidebar(matches),
    );
    // A scoped screen shows only that folder's contents, every folder open.
    const sidebarTree = sidebarScope !== undefined ? folderContents(sidebarScope) : undefined;
    const sidebarExpandAll = sidebarScope !== undefined;

    const footer = SHELL_OPTIONS.footer;

    return (
        <PageTitleContext.Provider value={pageStore}>
            {/* The `<title>`, the description, the canonical, the previews' tags (`DocumentHead.tsx`). */}
            {head}
            <Box
                data-testid="layout-root"
                sx={{
                    // The footer's height, for what floats above it (`FloatingAction`); unset without one.
                    ...(footer ? { [SHELL_FOOTER_HEIGHT_VAR]: `${FOOTER_HEIGHT_PX}px` } : {}),
                    display: 'flex',
                    flexDirection: 'column',
                    bgcolor: 'background.default',
                    color: 'text.primary',
                    height: '100vh',
                    width: '100vw',
                    overflow: 'hidden',
                }}
            >
                <SkipLink onSkip={focusMain} />
                <Header compact={compact} onOpenNav={openNav} />

                <Box
                    data-testid="layout-wrapper"
                    sx={{
                        display: 'flex',
                        flexGrow: 1,
                        // Without this the row refuses to shrink below its
                        // content and pushes the shell past the viewport.
                        minHeight: 0,
                        overflow: 'hidden',
                    }}
                >
                    {/*
                        The rail, or — under the breakpoint — the drawer it
                        becomes, opened from the header and holding exactly the
                        same thing.
                    */}
                    {compact ? (
                        <NavDrawer
                            open={navOpen}
                            onClose={closeNav}
                            label={t('nav.ariaLabel')}
                            width={SIDEBAR_WIDTH_PX}
                            testId="layout-nav-drawer"
                        >
                            <SideBar tree={sidebarTree} expandAll={sidebarExpandAll} />
                        </NavDrawer>
                    ) : (
                        <Box
                            data-testid="layout-sidebar-container"
                            data-collapsed={navCollapsed ? '' : undefined}
                            sx={(theme) => ({
                                width: `${navCollapsed ? SIDEBAR_RAIL_WIDTH_PX : SIDEBAR_WIDTH_PX}px`,
                                flexShrink: 0,
                                display: 'flex',
                                flexDirection: 'column',
                                transition: theme.transitions.create('width', {
                                    duration: theme.transitions.duration.shorter,
                                }),
                            })}
                        >
                            <SideBar tree={sidebarTree} expandAll={sidebarExpandAll} collapsed={navCollapsed} onToggleCollapsed={toggleNavCollapsed} />
                        </Box>
                    )}

                    {/*
                        The screen — the `main` landmark, named by the page's
                        title. It scrolls, not the window, so the header,
                        rail and any footer stay put.
                    */}
                    <Box
                        component="main"
                        {...mainProps}
                        data-testid="layout-main"
                        sx={{
                            // Everything the rail does not take. `minWidth: 0`
                            // so a wide table cannot push this past the window.
                            flexGrow: 1,
                            minWidth: 0,
                            overflowY: 'auto',
                            outline: 'none',
                            p: { xs: 2, md: 3 },
                        }}
                    >
                        {hiddenHeading}
                        <Outlet />
                    </Box>
                </Box>

                {footer && <Footer />}
            </Box>
        </PageTitleContext.Provider>
    );
};

export { DefaultLayout };
