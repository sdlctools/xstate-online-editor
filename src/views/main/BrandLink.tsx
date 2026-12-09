import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import AppsRoundedIcon from '@mui/icons-material/AppsRounded';
import { Link as RouterLink } from 'react-router';
import { useTranslation } from 'react-i18next';
import { visuallyHidden } from '../../design-system/components/a11y';

/**
 * **The brand** — the app's mark and name, a link home, at the start of both
 * layouts' headers (`Layout.tsx`, `FullPageLayout.tsx`). It pushes whatever
 * follows it to the bar's far end, in whichever direction that is. The mark
 * is the app's logo: replace `AppsRoundedIcon` when a new app starts
 * (`CLAUDE.md`, "Starting a new app").
 */
export const BrandLink = ({ compact }: { compact: boolean }) => {
    const { t } = useTranslation();
    return (
        <Box
            component={RouterLink}
            to="/"
            data-testid="layout-brand-link"
            sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.25,
                color: 'text.primary',
                textDecoration: 'none',
                minWidth: 0,
                marginInlineEnd: 'auto',
            }}
        >
            <Box
                aria-hidden
                sx={{
                    width: 30,
                    height: 30,
                    borderRadius: 1,
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                    bgcolor: 'primary.main',
                    color: 'primary.contrastText',
                }}
            >
                <AppsRoundedIcon fontSize="small" />
            </Box>
            {/*
                Under the breakpoint the name goes out of sight rather than
                away: the mark alone is the home link, and the words stay its
                accessible name.
            */}
            <Typography
                component="span"
                sx={{
                    fontWeight: 800,
                    letterSpacing: '-0.01em',
                    ...(compact ? visuallyHidden : {}),
                }}
            >
                {t('app.brandText')}
            </Typography>
        </Box>
    );
};
