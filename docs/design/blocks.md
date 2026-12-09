# Blocks

`src/blocks/<family>/<Block>/` — the app's own components: complex, **domain-aware** and presentational. A block
knows the app's data shapes (a record, its status, how two of them relate) and words itself through
`useTranslation()`, but never where its data comes from: records arrive as props, changes leave as callbacks, a link
is a `LinkTarget` the screen passes. It sits between the screens and the design system:

| Tier | Folder | Knows the domain | Reads stores / routes / the server |
| --- | --- | --- | --- |
| Screens | `src/views/<module>/` | yes | **yes — the only one** |
| **Blocks** | `src/blocks/<family>/<Block>/` | yes | no |
| Patterns, Base | `src/design-system/` | no | no |

Make a block when the same domain-shaped piece — a record's card, its status chip, a table of them — is wanted on
more than one screen, or is big enough to want its own gallery page and test. A piece one screen uses stays beside
that screen; a piece with no domain in it belongs in the design system (`adding-a-component.md`).

## What a block may import

- **Yes**: every tier of the design system (a section's `index.ts`, `design-system/theme`), `src/lib/`'s types and
  pure helpers, MUI's layout atoms (`Box`, `Stack`, `Typography`, `Paper`, `Button`, `Chip`, …), the catalogs
  through `react-i18next`, another block through its family's `index.ts`.
- **No** (`src/blocks/boundary.test.ts`): a screen (`src/views/`) or the shell (`App.tsx`, `routes.tsx`); the router
  (`react-router`); the API layer (`src/api/`) or the app's data (`src/data/`); and the MUI atoms the design system
  wraps — `Dialog`, `Table`, `Tabs`, `Snackbar`, `Alert`, `Tooltip`, `Menu`, `Switch`, `Slider`, `Autocomplete`, … —
  from their own module or the `@mui/material` barrel. The test's message names what to use instead (`BaseDialog`,
  `DataTable`, `PanelTabs`, `useSnackbar()`, `InlineAlert`, `IconAction`, `AnchoredMenu`, …).

## Adding a block

1. **The family.** A family groups blocks the way a section groups components. Use one in `src/blocks/families.ts`
   (`BLOCK_FAMILIES`, in gallery order), or add one there and a folder with an `index.ts`
   (`src/blocks/families.test.ts` holds the registry and the folders to each other). The scaffold ships the
   templates' `auth` family and one placeholder family, `general`: rename it or replace it once the app has its own.
2. **The folder** `src/blocks/<family>/<Name>/`: `Name.tsx`, `Name.test.tsx`, `Name.gallery.tsx`, `index.ts` and
   `fixtures.ts` — the block's demo records, imported **only** by its gallery and its test. Then
   `export * from "./Name";` in the family's `index.ts`.
3. **The house rules** are the design system's (`docs/design/README.md`, "The component rules"): a `testId` prop, no
   colour literal, logical properties, motion through `theme.transitions`, the focus ring, a required accessible
   name. `src/blocks/conventions.test.ts` checks them over the source (`src/test/tierConventions.ts`).
4. **The gallery**: `Name.gallery.tsx` default-exports a `GalleryModule<BlockFamilyId>`
   (`{ section: "<family>", title, demos }`). The route discovers it (`src/views/dev/design/blocksTier.ts`), and the
   gallery shows a **Blocks** tier after Base and Patterns: `/dev/design/blocks/<family>/<Name>`. While no block has
   a gallery the tier is left out of the menu.
5. **The doc**: a row in the table below — the block's name in backticks in the first cell, its family, what it is.
   The conventions test fails a block without one.
6. **The test**: by role and name, every variation, `expectNoAxeViolations` (`.claude/rules/testing.md`).

## The blocks

| Block | Family | What it is |
| --- | --- | --- |
| `SignInForm` | `auth` | The sign-in form: email, password, "remember me", the button; optional forgotten-password link, providers (`ProviderButtons`), a sign-up link, the host's refusal and a busy state. Checks what is plainly wrong first (`lib/credentials.ts`). The template screens' (`views/templates/`). |
| `SignUpForm` | `auth` | The sign-up form: full name (any script), email, a new password with its rule shown, "updates by email", the button; optional providers, a sign-in link, the host's refusal and a busy state. Checked as `SignInForm` is. |
| `ProviderButtons` | `auth` | The other ways in: an "or" rule and a full-width button per identity provider ("Sign in / Sign up with …"); nothing with none. Used by both forms. |
| `ResetPasswordDialog` | `auth` | "Forgot your password?": a `FormDialog` asking for the account's email, its button off until the field holds an address; opens with the sign-in form's. |
| `OrderSummary` | `commerce` | What an order holds and comes to: each line's name (as written) and price or "Included", the shipping ("Free" at nothing), the total in bold under a rule — a named description list, amounts in the reader's language (`lib/checkout.ts`). The checkout template's. |
| `AddressFields` | `commerce` | A postal address: names, two street lines, city, region, postal code, country — two to a row from `sm`, each with its autofill token, the reader's words in any script; with `showErrors`, the empty required fields marked. |
| `PaymentFields` | `commerce` | How the reader pays: card or bank transfer as two cards; a card's number (grouped by four), name, `MM/YY` and code, each `cc-*` and left to right, and "remember this card"; a transfer's account (the host's) to pay; with `showErrors`, the wrong card fields marked. |
| `PricingCard` | `marketing` | A plan on a pricing page: an `article` named by its `h3`, the price per month large (no cents when round, "Let's talk" for none), who it is for, what it includes after ticks (`IconList`), the button or link; the recommended one raised, outlined and marked. The marketing template's. |
| `EmployeeForm` | `people` | An employee's form: name (any script), age (18–100), join date, department, full-time; Cancel (a link or a press) and the button the host names ("Add", "Save"). The host holds the draft, so one form adds and changes; checked on the press (`lib/employees.ts`), the first wrong field focused. The CRUD template's. |
