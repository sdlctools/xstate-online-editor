import { createSvgIcon } from "@mui/material/utils";

/**
 * **The app's logo**: a state machine at its smallest — two states, a transition each way, the second a final state
 * (a ring around a dot). Line art in `currentColor`, so it takes the text's colour in every theme and scheme, as the
 * header's other icons do. `public/favicon.svg` is the same drawing, in fixed colours (a favicon has no
 * `currentColor`).
 */
export const AppLogo = createSvgIcon(
  <g fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <circle cx="5" cy="12" r="3" />
    <circle cx="19" cy="12" r="3" />
    <circle cx="19" cy="12" r="1.1" fill="currentColor" stroke="none" />
    <path d="M7.2 9.2Q12 4 16.8 9.2" />
    <path d="M13.9 8.9L16.8 9.2L16.6 6.3" />
    <path d="M16.8 14.8Q12 20 7.2 14.8" />
    <path d="M10.1 15.1L7.2 14.8L7.4 17.7" />
  </g>,
  "AppLogo",
);
