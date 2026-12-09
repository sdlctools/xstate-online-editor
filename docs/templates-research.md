# Templates — what we have, what we learned, what to build next

Notes for the next templates (2026-11-30, after the Startups template, PR #6). The templates are whole pages to start
from, filed in the sidebar under *Templates* (`src/views/templates/`, `screens.md` §4). Nothing here is decided: it is
the list to pick from when we get back to it.

## 1. What the templates cover now

Since `feature/templates-index` the folder has **an index** (`/templates`, `views/templates/catalog/`): a card per
section from `templateCatalog.ts`. Each section of several examples has **a lobby** in the shared `TemplateLobby`, and
every template has **a trail** back (`TemplateFrame`). A new section is an entry in the catalog, a lobby route, and a
sidebar folder with `to`.

| Template | Where | Kind of page |
| --- | --- | --- |
| Sign in, sign up, sign in (two columns) | `views/templates/` | Auth pages, on the layout with no sidebar |
| Checkout | `views/templates/` | A three-step purchase beside an order summary |
| Marketing page | `views/templates/marketing/` | One generic landing page |
| Dashboard | `views/templates/` | Inside an app: figures, charts, a table |
| Employees (CRUD) | `views/templates/employees/` | Inside an app: list, record, add / edit / delete |
| Skills marketplace | `views/templates/skills-marketplace/` | A storefront: front page, browse with filters, listing, product page, a skill's page with a replayed agent session |
| Product pages | `views/templates/product-page/` | A digital product's site, split hero (utility, microservice, learning product) |
| Libraries | `views/templates/libraries/` | Ten JavaScript libraries' landing pages, from data (21 sites researched) |
| Startups | `views/templates/startups/` | Ten cloud / AI startups' mini-sites (home and two inner pages each) and their gallery, from data (24 sites researched) |
| AI chat apps | `views/templates/ai-chat/` | Inside an app: ten working AI chat apps and their lobby — streamed answers, chats to manage, models, settings, plans, a shared chat, an arena, a support widget, a desk of coding agents — from data (23 products and agentvera.dev researched) |

Outside the templates the app also ships the **Blog** (MDX, `views/blog/`) and the optional **legal pages**.

Between them these cover the marketing **outside** of a product well:
- landing pages, of several kinds;
- pricing, changelog, customers, about;
- a content hub;
- a docs *landing* page.

The **inside** of a product is covered only thinly: one dashboard and one CRUD list.

## 2. What we learned making them

How to research:

- **Browse, don't fetch.** The Libraries research used a text fetcher, which saw words and structure but no colour,
  type or layout, and four sites gave back too little. The Startups research used Claude in Chrome (a real browser).
  - Per site: a short DOM extract (fonts, background, nav links, headings), then screenshots at 0, 25, 50, 75 and 100 %
    of the page, then an inner page or two.
  - That caught what makes a site look like itself.
  - Run it as one background agent writing notes to a file, so the screenshots stay out of the main conversation.
- **Leave cookie banners alone** (never accept), sign into nothing, send no form.
- **Say what each made-up thing follows.** Each template's `README.md` lists the sites researched, what each page has,
  and what each of our pages took from which. That lets the user ask "make this one more like X" later.

How to build:

- **Data over screens.** One page component drawing many sites from typed data (`libraryTypes.ts`,
  `startupTypes.ts`) scales well. A new entry is a data file and a line in an index. Data files can be written in
  parallel, against one finished example.
- **A look from the theme.** Distinct-looking sites came from the theme alone — no colour literals, no second
  `ThemeProvider` (`startupTypes.ts` `Look`):
  - the theme's dark scheme on a subtree (`data-mui-color-scheme="dark"`, the selector the theme is built with);
  - a serif or monospace face;
  - backdrops drawn with gradients from the palette;
  - series colours as accents.
- **Gotcha: `theme.alpha()` on a series colour** gives `rgba(var(--…Channel) / a)`, and the series colours have no
  channel variable. The whole `background-image` then computes to `none`, silently. Use `color-mix(in srgb, <colour>
  N%, transparent)` instead (`tint()` in `startups/startupSite.ts`).
- **Gotcha: `width: 1` in `sx` is 100 %,** not 1 px. A hand-written visually-hidden span overflowed a phone screen
  under RTL. Use `visuallyHidden` from `design-system/components/a11y`.
- **Moving between pages of one route** (a site's Home → Pricing) keeps the route's title key, so the shell does not
  move the focus. The screen focuses its own `h1` (`tabIndex -1`) and scrolls to the top.
  - Coming *back* to a gallery restores its scroll and focuses the card the reader opened, a beat after the shell's
    focus move (`catalog/lobbyReturn.ts`, used by every lobby through `catalog/TemplateLobby`).
- **Load data with the route.** Ten sites' bilingual words were 80 kB gzipped in one chunk. A per-entry dynamic
  import behind the route's `loader` (`startups/data/load.ts`, `useLoaderData`) brought a page to ~17 kB plus ~7 kB
  per site.
  - Suspense with `use()` worked in the browser, but in jsdom it stalled a second navigation in the same route; the
    router's loader did not.
- **Check in a real browser** in light, dark and Hebrew, at phone width:
  - a sideways scroll (`scrollWidth > clientWidth`, and under RTL an element's `left < 0`);
  - a blank backdrop;
  - Latin names in Hebrew lists: wrap each list item in its own `<bdi>` (`Intl.ListFormat#formatToParts`).

## 3. What to build next

Ranked by value to an app cloned from this boilerplate: first what every app needs inside it, then the website kinds
still missing.

### First: inside an app

1. **AI chat app.** *Done: `views/templates/ai-chat/` (see its `README.md`).* The one interface nearly every 2026 product has.
   - Pages:
     - a conversation list (search, pin, rename, delete, archive);
     - a conversation: streamed answer, stop and regenerate, edit a message, copy;
     - tool-call steps that fold open, attachments, a model picker;
     - a side panel for a generated document or code;
     - sharing a conversation, an empty state with suggested prompts.
   - Research: ChatGPT, Claude, Gemini, Perplexity, Le Chat, Copilot; open-source UIs (Open WebUI, LibreChat), and
     the Vercel AI chatbot template.
   - Reuse: the product pages' replayed agent session (`product-page/agentSession.ts`) for a scripted stream,
     `CodeBlock`, `SplitPanes`, `MarkdownText`.
   - Care:
     - a polite live region for the streamed answer;
     - the stop button reachable;
     - reduced motion pauses the typing;
     - Hebrew answers `dir="auto"`.
2. **Account and workspace settings.** Every SaaS needs them, and they are tedious to do well.
   - Pages:
     - profile, security (password, two-factor, sessions);
     - team members and invitations with roles;
     - billing: plan, usage meters, invoices, payment method;
     - API keys: create, show once, revoke;
     - notifications, a danger zone (delete with a typed confirmation).
   - Research: Linear, Vercel, GitHub, Stripe dashboard, Clerk's user profile, Notion.
   - Reuse: `SettingsSection` / `SettingsFrame`, `DataTable`, `ConfirmDialog`, `CopyField`, the `commerce` blocks, the
     existing Settings screen's tab-per-segment shape.
3. **Onboarding.**
   - A multi-step setup wizard (workspace name, invite the team, connect a source).
   - A "get started" checklist that remembers its progress.
   - Empty states that teach.
   - Research: Linear, Notion, Vercel, PostHog, Attio.
   - Reuse: `FormSteps`, `Checklist`, `EmptyState`.
4. **Notifications inbox and activity feed.**
   - Read / unread, filters, grouped by day, "mark all as read".
   - A bell with a count in the header.
   - Research: GitHub, Linear, Slack, Knock and Novu (inbox components).
5. **Admin console.** Pages:
   - users, with search and impersonation;
   - an audit log, filterable and exportable;
   - feature flags with a rollout;
   - a job queue with retries;
   - system health.

   Research: Retool's templates, Supabase studio, Clerk's dashboard, Stripe's admin.

### Then: websites still missing

6. **Documentation site.** Probably the most-wanted site type for a developer product; every startup we drew would
   have one.
   - Pages and parts:
     - a sidebar tree, a ⌘K search dialog, a version switcher;
     - "On this page", previous / next;
     - code in language tabs with copy;
     - callouts, steps;
     - an API reference page (endpoint, parameters, request and response, try it);
     - "copy page for an agent" and `llms.txt`.
   - Research: Stripe docs, Vercel, Supabase, Neon, Mintlify sites, Docusaurus, Nextra, Starlight, the MUI docs.
   - Reuse: the Blog's MDX pipeline and its sections drawer, `DocumentSections`, `TreeView`, `CodeBlock`.
7. **Help centre.**
   - A search hero, categories, articles with "was this helpful?", related articles.
   - A contact form with a category; a status banner when something is down.
   - Research: Intercom, Zendesk guides, Notion's help centre, Linear's docs, Stripe support.
8. **Status page.** Small, very "cloud", and the natural sibling of the startups.
   - Components with 90-day uptime bars.
   - The current incident with its timeline of updates.
   - Incident history, scheduled maintenance, subscribe (email, RSS, webhook).
   - Research: Atlassian Statuspage (e.g. status.openai.com, githubstatus.com), Instatus, Better Stack, incident.io.
   - Reuse: `StatusTimeline`, `StateBadge`.
9. **Online store.**
   - A catalogue with filters and sorting (the filter in the address, as the marketplace's Browse).
   - A product page: gallery, variants, reviews, delivery.
   - A cart drawer, leading into the existing checkout.
   - Research: Shopify themes (Dawn and others), Allbirds, Apple Store, Vercel's commerce template.
   - Reuse: the marketplace's Browse, the `commerce` blocks, `OrderSummary`.
10. **Feedback board and roadmap.**
    - Requests with upvotes and statuses.
    - A now / next / later roadmap.
    - Ties to the changelog we already draw.
    - Research: Canny, Featurebase, Linear's public roadmap, GitHub's public roadmap.

### Later

11. **Portfolio, personal site, résumé.**
    - For a developer and for a designer: projects, writing, a printable CV.
    - Research: well-known personal sites, read.cv, Framer and Webflow portfolio templates.
12. **Agency or studio site.** Services, case studies with results, process, team, contact.
13. **Event or conference site.** Schedule by day and track, speakers, tickets, venue, sponsors. Research: Config,
    React Conf, Vercel Ship, AI Engineer Summit.
14. **Course or learning platform.**
    - A course's landing page, its curriculum.
    - A lesson player with notes and progress, a quiz.
    - Research: Frontend Masters, Egghead, Maven, Coursera.
15. **Newsletter or publication.** Issues, an archive, subscribe, a paywall teaser, an author page. Research:
    Substack, Ghost, Beehiiv, Buttondown.
16. **Job board or careers site.**
    - Filters, a role's page, an application form.
    - A careers page with the company's values.
    - Research: Ashby and Greenhouse job boards, Work at a Startup, Wellfound.
17. **Booking page.** A public scheduling link: pick a day and a slot in the visitor's time zone, a form, a
    confirmation with "add to calendar". Research: Cal.com, Calendly, SavvyCal.
18. **Small pages.** These could be one folder:
    - coming soon;
    - under maintenance;
    - a 500 page;
    - a waitlist with a referral position;
    - an unsubscribe page;
    - an "email confirmed" page.

## 4. Suggested order

1. **AI chat app**
2. **Account and workspace settings**, with **onboarding**
3. **Documentation site**
4. **Status page**
5. **Online store**

Why this order:
- The first two make every app built from the boilerplate better.
- The documentation site and status page complete the startup story: every startup we drew would have both.
- The store fills the largest category of website still missing, and reuses checkout.

To start one, paste the prompt in [`templates-prompt.md`](templates-prompt.md) into a new session.

For each, the same way as before: a `feature/template-<name>` branch off `development`, then research in Chrome
written to the template's `README.md`. Build data-driven where several variants share one engine, check in the
browser in both languages and schemes, and open a PR into `development`.
