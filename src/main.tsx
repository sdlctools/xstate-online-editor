import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import CssBaseline from '@mui/material/CssBaseline'
import AppThemeWithLang from './theme/AppThemeWithLang'
// Side-effect import: initialises i18next before the tree reads a language.
import i18n, { asAppLanguage } from './i18n'
import './index.css'
// The console theme's face (JetBrains Mono, OFL). Only its @font-face rules
// load here: a browser fetches the font file when text is set in it, so a
// reader on another theme downloads nothing.
import '@fontsource-variable/jetbrains-mono'
import App from './App.tsx'
import { readyToReplace } from './appRouter'
import { PAGE_HEAD_ATTRIBUTE } from './views/main/siteHead'

/*
  The head: the shell renders the page's own title, description, canonical
  and previews' tags (`views/main/DocumentHead.tsx`), which React 19 adds
  rather than adopts — so the template's static <title> goes, and so do the
  tags of a page the build rendered ahead of time (`src/entry-server.tsx`),
  just before the app renders its own.
*/
const container = document.getElementById('root')!
const render = () => {
  for (const element of document.head.querySelectorAll(`title, [${PAGE_HEAD_ATTRIBUTE}]`)) element.remove()
  createRoot(container).render(
    <StrictMode>
      <AppThemeWithLang>
        {/*
          `enableColorScheme` sets the `color-scheme` CSS property from the active
          scheme, so the browser's own chrome — scrollbars, form controls — follows
          the toggle instead of staying light under a dark page.
        */}
        <CssBaseline enableColorScheme />
        <App />
      </AppThemeWithLang>
    </StrictMode>,
  )
}

/*
  A page the build rendered ahead of time (`yarn build:static`,
  `.claude/rules/static-pages.md`) arrives drawn. The app **replaces** it —
  `createRoot` draws the page anew over the markup, with the reader's own
  theme, scheme and sidebar from its first render, so nothing can mismatch —
  once its lazy route and its article body are loaded, so the swap shows no
  empty or "Loading…" frame. A plain build's empty #root renders at once.
*/
if (container.hasChildNodes()) void readyToReplace(asAppLanguage(i18n.language)).then(render, render)
else render()
