import type { MouseEvent } from 'react';
import Box from '@mui/material/Box';
import { useTranslation } from 'react-i18next';
import { visuallyHidden } from '../../design-system/components/a11y';
import { MAIN_ID } from './shellPage';

/**
 * **Skip to main content** (WCAG 2.4.1) — the first stop of the tab order,
 * out of sight until it has the focus. It moves the focus itself rather than
 * following its `#` (which would add a history entry the router then reads as
 * a navigation); the `href` keeps it a real link. Both layouts render it
 * (`Layout.tsx`, `FullPageLayout.tsx`).
 */
export const SkipLink = ({ onSkip }: { onSkip: () => void }) => {
    const { t } = useTranslation();
    return (
        <Box
            component="a"
            href={`#${MAIN_ID}`}
            onClick={(event: MouseEvent) => {
                event.preventDefault();
                onSkip();
            }}
            data-testid="layout-skip-link"
            sx={(theme) => ({
                ...visuallyHidden,
                '&:focus': {
                    clip: 'auto',
                    width: 'auto',
                    height: 'auto',
                    margin: 0,
                    overflow: 'visible',
                    zIndex: theme.zIndex.tooltip,
                    insetBlockStart: 8,
                    insetInlineStart: 8,
                    px: 2,
                    py: 1,
                    borderRadius: 1,
                    bgcolor: 'background.paper',
                    color: 'text.primary',
                    boxShadow: theme.shadows[4],
                    ...theme.mixins.focusRing,
                },
            })}
        >
            {t('shell.skipToMain')}
        </Box>
    );
};
