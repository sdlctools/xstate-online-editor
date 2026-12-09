import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router';

import { LEGAL_ROUTES } from '../legal/legalPages';

/** The footer's height in px — a strip of one line (it grows a line when it wraps). */
export const FOOTER_HEIGHT_PX = 36;

/**
 * The app shell's footer: rendered once by `Layout`, below the sidebar + body
 * row, on every screen — **when the app turns it on** (`SHELL_OPTIONS.footer`,
 * `shellOptions.ts`; off in the boilerplate). It mirrors the `Header` treatment (translucent fill,
 * blur, a divider border — here on the block-start edge) and stays a dense,
 * non-scrolling strip. Every inset is a logical property, so it mirrors with
 * the language. Row-wrapping, so the strip grows a line rather than overflow
 * at 320 px (WCAG 1.4.10).
 *
 * At its start, the legal pages' links (`views/legal/legalPages.ts`) — in a
 * build that has them; none without a site operator.
 */
const Footer = () => {
    const { t } = useTranslation();
    return (
        <Box
            component="footer"
            data-testid="layout-footer"
            sx={{
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                columnGap: 1.5,
                rowGap: 0.5,
                minHeight: FOOTER_HEIGHT_PX,
                paddingInline: 2,
                paddingBlock: 0.5,
                color: 'text.secondary',
                bgcolor: 'background.translucent',
                backdropFilter: 'blur(8px)',
                borderTop: '1px solid',
                borderColor: 'divider',
            }}
        >
            {LEGAL_ROUTES.length > 0 && (
                <Box
                    component="nav"
                    aria-label={t('footer.legal')}
                    data-testid="layout-footer-legal"
                    sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 1.5 }}
                >
                    {LEGAL_ROUTES.map(({ page, path, title }) => (
                        <Link
                            key={page}
                            component={RouterLink}
                            to={path}
                            variant="caption"
                            data-testid={`layout-footer-${page}-link`}
                            sx={{ color: 'text.secondary' }}
                        >
                            {t(title)}
                        </Link>
                    ))}
                </Box>
            )}
            <Typography variant="caption" data-testid="layout-footer-version" sx={{ marginInlineStart: 'auto' }}>
                v{__APP_VERSION__}
            </Typography>
        </Box>
    );
};

export { Footer };
