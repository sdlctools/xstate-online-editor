import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import { useTranslation } from 'react-i18next';
import { visuallyHidden } from '../../design-system/components/a11y';
import { AppLogo } from './AppLogo';
import { releaseUrl } from './repository';

/**
 * **The brand** — the app's logo and name, a link home, then the version, a link to its release notes on GitHub; at
 * the start of the header (`Layout.tsx`). It pushes whatever follows it to the bar's far end, in whichever direction
 * that is. The logo is `AppLogo`, in the text's colour; the version is `package.json`'s (`__APP_VERSION__`).
 */
export const BrandLink = ({ compact }: { compact: boolean }) => {
    const { t } = useTranslation();
    return (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0, marginInlineEnd: 'auto' }}>
            <Box
                component={RouterLink}
                to="/"
                data-testid="layout-brand-link"
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                    color: 'text.primary',
                    textDecoration: 'none',
                    minWidth: 0,
                }}
            >
                <AppLogo aria-hidden sx={{ fontSize: 30, flexShrink: 0 }} />
                {/*
                    Under the breakpoint the name goes out of sight rather than
                    away: the logo alone is the home link, and the words stay its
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
            <Box
                component="a"
                href={releaseUrl(__APP_VERSION__)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t('shell.releaseNotes', { version: __APP_VERSION__ })}
                data-testid="layout-version-link"
                dir="ltr"
                sx={{
                    flexShrink: 0,
                    paddingInline: 0.875,
                    paddingBlock: 0.25,
                    fontSize: 12,
                    fontWeight: 500,
                    lineHeight: 1.4,
                    color: 'text.secondary',
                    border: 1,
                    borderColor: 'divider',
                    borderRadius: 99,
                    textDecoration: 'none',
                    '&:hover': { color: 'text.primary', borderColor: 'text.secondary' },
                }}
            >
                v{__APP_VERSION__}
            </Box>
        </Box>
    );
};
