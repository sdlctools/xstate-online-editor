import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import { Outlet } from 'react-router';
import { paletteVar } from '../../design-system/theme';
import ColorModeIconDropdown from '../../theme/ColorModeIconDropdown';
import LanguageSwitch from '../../theme/LanguageSwitch';
import { BrandLink } from './BrandLink';
import { PageTitleContext } from './pageTitle';
import { useShellCompact } from './shellCompact';
import { useShellPage } from './shellPage';
import { SkipLink } from './SkipLink';

/**
 * **A page with no sidebar** — sign-in, sign-up, a landing page: the route's
 * screen alone, centred in the window, under a slim header that keeps the
 * brand (the way back home), the language and light / dark. Everything else a
 * page owes its reader is the shell's own (`shellPage.tsx`): the title and
 * head, one `h1`, the focus on a navigation, the skip link.
 *
 * A route uses it as the children of a pathless route beside the shell's
 * (`routes.tsx`); a static path there ranks above the shell's not-found one.
 * No shipped route does today — it stays
 * for an app's own standalone pages, and its test renders it directly.
 * The window scrolls here, not `main`: there is no sidebar to keep in place.
 */
const FullPageLayout = () => {
    const compact = useShellCompact();
    const { pageStore, head, mainProps, hiddenHeading, focusMain } = useShellPage();

    return (
        <PageTitleContext.Provider value={pageStore}>
            {head}
            <Box
                data-testid="full-page-root"
                sx={(theme) => ({
                    minHeight: '100vh',
                    display: 'flex',
                    flexDirection: 'column',
                    bgcolor: 'background.default',
                    color: 'text.primary',
                    // A wash of the theme's primary from the top, under every theme and scheme.
                    backgroundImage: `radial-gradient(ellipse at 50% 0%, ${theme.alpha(paletteVar(theme, 'primary.main'), 0.08)}, transparent 70%)`,
                })}
            >
                <SkipLink onSkip={focusMain} />
                <Box
                    component="header"
                    data-testid="full-page-header"
                    sx={{ display: 'flex', alignItems: 'center', gap: 1, px: { xs: 2, md: 3 }, py: 1.5 }}
                >
                    <BrandLink compact={compact} />
                    <Stack direction="row" spacing={compact ? 0.5 : 1} sx={{ alignItems: 'center' }}>
                        <LanguageSwitch compact={compact} />
                        <ColorModeIconDropdown />
                    </Stack>
                </Box>
                <Box
                    component="main"
                    {...mainProps}
                    data-testid="full-page-main"
                    sx={{
                        flexGrow: 1,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        px: { xs: 2, md: 3 },
                        pb: { xs: 4, md: 6 },
                        outline: 'none',
                    }}
                >
                    {hiddenHeading}
                    <Outlet />
                </Box>
            </Box>
        </PageTitleContext.Provider>
    );
};

export { FullPageLayout };
