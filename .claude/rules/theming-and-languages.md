---
paths:
  - "src/theme/**"
  - "src/design-system/theme/**"
  - "src/design-system/themes/**"
  - "src/i18n.ts"
  - "src/languages.ts"
  - "src/lib/languagePath.ts"
  - "src/locales/**"
  - "src/main.tsx"
  - "index.html"
  - "scripts/theme-bootstrap.js"
  - "src/views/dev/themeEditor/**"
---

# Theming, light/dark, direction and languages

Loaded when you work on the theme, the language set-up, the catalogs or the boot. Ported from the reference app's
`theme/`, `design-system/theme(s)/`, `i18n.ts` and `lib/languagePath.ts`.

## 1. One provider owns the look — `theme/AppThemeWithLang.tsx`

It holds **the reader's theme** (`ThemeChoiceContext`, from `theme/themeChoice.ts`: `localStorage` `app.theme`, an
unknown id falls back to the default) and builds `themeById(themeId)`. Screens read and change it with
`useThemeChoice()`. It derives **direction from the language** (`rtlLanguages`), then picks together:
- the emotion cache: `rtlCache` (key `muirtl`, with `@mui/stylis-plugin-rtl`) or `ltrCache` (key `muiltr`); the
  distinct keys keep flipped and unflipped rules apart in `<head>`;
- `theme.direction`;
- the MUI locale bundle (`enUS` / `heIL` from `@mui/material/locale`), passed to `buildTheme` as `localization`;
- `dir` and `lang` on `<html>` and `<body>`.

These must change together, which is why they live in one component. Don't add a nested `ThemeProvider` or
`CacheProvider` that sets any of them.

**The one sanctioned exception: `ForceLTR`** (`design-system/theme/ForceLTR.tsx`, exported from
`design-system/theme`). It wraps a subtree that must stay left to right whatever the language — code, a number with
its unit, a chart's axis, a game board, a player's controls — and sets, for that subtree only, all three things
direction is made of: the `ltrCache` (no RTL plugin, so `marginInlineStart` and MUI's own styles are not flipped), a
theme with `direction: "ltr"` (through `ThemeProvider`'s function form, so the outer theme's CSS colour variables are
kept, not rebuilt) and `dir="ltr"`. It never changes the language, the locale or the theme; under English it changes
nothing. For a single token (an id, a path) the `dir="ltr"` attribute alone is enough (`screens.md` §2); reach for
`ForceLTR` when a whole laid-out region must not mirror. `ForceLTR.test.tsx` holds it to that.

It also feeds `usePrefersReducedMotion()` into the theme: under `prefers-reduced-motion: reduce` every transition is
`none` and ripples are off (`REDUCED_MOTION_TRANSITIONS`, `accessibilityOverrides`).

`main.tsx` order matters: `import './i18n'` runs before anything reads the language, and `CssBaseline
enableColorScheme` sits inside the provider so scrollbars and form controls follow the scheme.

## 2. The theme is data — `design-system/themes/`

- `types.ts`: `ThemeDefinition` = `{ id, labelKey, light, dark, focusRingWidth, typography, shape, components }`.
  Each palette **must** set `focusRing` and `controlBorder` (the accessibility colours, ≥ 3:1 on every background)
  and `series` (the chart colours, below).
  `components` are the **knobs** (`ComponentKnobs`): `buttonRadius`, `outlinedButtonBorder`, `selectedRow` (radius,
  tint at rest/hover, `accent` bar width along the start edge), `linkUnderline`, `chipFontWeight`; `null` leaves
  MUI's own.
- Three themes, ported from the reference without their chess tokens:
  - `default.ts`: blue on cool greys. Text at WCAG AA (`contrastThreshold: 4.5`; `error`/`warning`/`info` darkened).
  - `highContrast.ts` (`high-contrast`): black/white pages, strong dividers and control borders, 3 px focus ring,
    4 px corners, 2 px outlined-button borders, underlined links, a 3 px accent bar on the selected row.
  - `console.ts`: the Tango terminal palette, everything in JetBrains Mono (`@fontsource-variable/jetbrains-mono`,
    imported in `main.tsx`; the file loads only when text is set in it), square corners, a cursor-like accent bar.
    JetBrains Mono has no Hebrew, so Hebrew falls back to the next monospace face in `TERMINAL_FONT`.
- `registry.ts`: `themes` (the picker's order), `DEFAULT_THEME_ID`, `isThemeId`, `themeById`.
- `overrides.ts`: turns the knobs into MUI overrides; papers lose the dark-mode gradient and buttons are flat in every
  theme.
- `design-system/theme/augment.ts` adds the app's tokens to MUI's types: `background.translucent` (header/footer,
  under a blur), `background.sunken` (the rail), `palette.focusRing`, `palette.controlBorder`, `palette.series`,
  `mixins.focusRing`, `typography.fontFamilyMonospace`. A new token goes here and in both palettes.
- **The series colours** — `palette.series.s1` … `s8` (`themes/series.ts`: `SERIES_KEYS`, `seriesSlots`): eight
  categorical colours for a chart's lines, bars and slices, one set per theme and scheme, always in the same hue order
  (blue, orange, aqua, yellow, magenta, green, violet, red) so a slot means the same hue in every theme. Each holds
  **3:1 against `background.default`, `paper` and `sunken`** (a graphic, WCAG 1.4.11); high contrast has its own
  deeper/brighter set at 4.5:1, console uses the Tango ANSI colours. Slots repeat past eight — never invent a ninth
  hue at runtime. Draw with `seriesColor(theme, slot)` (`design-system/theme`; slot from 0, wraps), which is the
  slot's CSS variable under the app's theme (it follows light/dark) and the colour itself in the gallery's preview.
  Pass the same slot for the same thing in every chart, so it keeps its colour.
- **`paletteVar(theme, "text.secondary")`** (`design-system/theme`): any palette colour as the scheme in use has it,
  for what `sx` cannot reach — an SVG's `style`, a computed gradient. Use it instead of `theme.palette.x` (always
  the light value under CSS variables) and instead of a local copy. A `var()` resolves in `style`, never in an SVG
  presentation attribute (`fill="…"`).

`buildTheme(definition, direction, { reducedMotion, localization })` builds **one theme with both schemes as CSS
variables** (`cssVariables: { colorSchemeSelector: "data-mui-color-scheme" }` + `colorSchemes.light/dark`). A scheme
change swaps variables instead of re-rendering styled nodes, so the toggle is instant. Consequences:
- Read colours through `sx` palette paths (`"text.secondary"`) or `theme.vars`, never `theme.palette.x` in a
  computed string: that would be the light value in both modes.
- Theme values are already complete CSS (`var(--mui-shape-borderRadius, 10px)`): `borderRadius: 1` in `sx` is right;
  `` `${theme.shape.borderRadius}px` `` is an invalid length that gets dropped silently.
- `theme.mixins.focusRing` is set after `createTheme`, from the palette's variable.

Light/dark is MUI's `useColorScheme()`: `mode` is `light | dark | system` (persisted by MUI in `localStorage`),
`undefined` until read — render a same-size placeholder for that frame (`ColorModeIconDropdown`). The header toggle
flips the *resolved* mode; Settings → Appearance also offers `system`.

Settings → Appearance (`views/settings/AppearanceTab.tsx`) lists `themes` as radio cards, each with a light and a
dark miniature (`SchemePreview`), then the colour mode and the language. Light/dark is not a theme: every theme has
both.

**Adding a theme** is three edits: a file beside `default.ts` (both palettes in full, including `focusRing`,
`controlBorder` and `series`), an entry in `registry.ts`, and `settings.appearance.themes.<id>` in both catalogs. No
component changes. Two tools do them, sharing one generator (`themes/codegen.ts`: a theme's data → its file, one object
literal, the house order at the top level):
- **`yarn theme:bootstrap <id>`** (`scripts/theme-bootstrap.js` over the pure `themes/bootstrap.ts`, loaded through
  Vite's module runner): copies a registered theme (`--from`, default `default`) under the new id, registers it and
  names it in both catalogs (`--name`, else made of the id; `--name-he`, else the English name under a `TODO` —
  `locales.test.ts` fails until it is translated). It refuses a bad or taken id, an unknown `--from` or a file shape it
  does not recognise, listing every problem and writing nothing; `--dry-run` prints the files. It then measures the
  copy with `contrast.ts` and names every failing token to tune.
- **The theme editor** (`/dev/theme-editor`, `views/dev/themeEditor/`, dev-only like the gallery): opens a registered
  theme (`?theme=<id>`, else the reader's own), edits every token by section (each palette, each scheme's eight
  series colours, typography, shape and knobs, the focus ring) against a live preview (one scheme, its own cache and
  `dir`; the UI sample, or charts for the series), with the contrast report always in view (a badge per section, a
  caption per field, "Go to a failure"). Undo, reset, a draft file (JSON) to carry work over. **Save** downloads the
  theme's file (the same `themeSource`) — replace the theme's file with it; a new id shows the bootstrap command to
  run first. It writes nothing itself and guards unsaved work. Its words are English and not in the catalogs (only
  `pages.themeEditor` / `nav.themeEditor` are), like the gallery's.

`themes/contrast.test.ts` then measures it in both schemes (`contrast.ts`, `contrastReport` / `contrastSummary`):
text at 4.5:1, the focus ring, control borders and every series colour at 3:1, on `background.default`, `paper` and
`sunken`. A series colour that fails is darkened (light) or lightened (dark) keeping its hue and chroma, not swapped
for another hue. Never rename a theme's `id`: it is the stored choice.

## 3. The language is in the URL — `i18n.ts`, `lib/languagePath.ts`

- `/he/...` is Hebrew; English (the default) is **unprefixed**. The prefix sits between Vite's `base` and the app's
  routes and is the router's `basename` (`routerBasename`), so app code never writes it.
- **Boot** (`initialLanguage`): a prefix in the address wins. With none, a stored choice (`localStorage`
  `app.language`) other than English rewrites the address to the prefixed one with `history.replaceState`
  **before the first render**. No browser-language detection: the same URL shows everyone the same page.
- **Switching** (`LanguageSwitch.tsx`): store the choice, `replaceState` to `switchedLanguageUrl(...)` (path, query
  and hash kept), then `i18n.changeLanguage`. `App.tsx` makes a new router for the new language and the screen
  remounts; if `hasUnsavedWork()`, a `ConfirmDialog` asks first.
- `asAppLanguage` narrows whatever i18next reports (`he-IL`, `undefined`) to a shipped language. Use it, don't
  compare `i18n.language` directly.
- Catalogs are bundled, not fetched, and `useSuspense: false`: there is nothing to wait for.

## 4. The catalogs — `locales/en.ts`, `he.ts`

- `en.ts` is the source; `he.ts` is typed `const he: typeof en`, so a key missing from Hebrew fails `yarn build`.
  (The reverse — a stale key only in Hebrew — is also a type error.)
- Group by area: `app`, `nav` (+ `nav.folders`), `shell`, `language` (each language's name *in the catalog's
  language*), `pages` (route titles), then one group per screen (`home`, `settings.appearance`, ...).
- `t()` is not typed against the catalog: a wrong key renders the key itself. Check new keys in the browser in both
  languages.
- Hebrew text should be natural Hebrew, not a word-for-word translation; keep product and library names in Latin script.
  Use gender-neutral or plural imperative forms for instructions, as the existing strings do.

## 5. Adding a language

1. `src/locales/<lang>.ts` typed `typeof en`; register it in `resources` in `i18n.ts`.
2. Add it to `supportedLanguages` in `languages.ts`, and to `rtlLanguages` if it is right-to-left.
3. Its MUI locale in `getLocale` (`AppThemeWithLang.tsx`).
4. Its name under `language.<lang>` in **every** catalog.

Its URL prefix, the switch's list and the direction follow with no other edit.
