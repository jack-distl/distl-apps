# Distl Platform

Internal tools platform for Distl — a full-service digital marketing agency in Perth, Western Australia.

**Tagline:** Brand Purity. Digital Potency.

---

## Git Workflow (IMPORTANT — read this first)

This project uses a simple two-branch system:

- **`main`** = Production. This is what's live on the real website. Never push directly to main.
- **`testing`** = Staging. All new work goes here first. This has its own preview URL on Vercel.

### Rules for Claude Code sessions

1. **Default branch is `testing`.** Unless Jack specifically says "push to main" or "merge to main", all work happens on `testing` or on a feature branch that merges into `testing`.
2. **Never push directly to `main`.** Changes reach `main` only through a Pull Request from `testing` → `main`.
3. **Commit often with clear messages.** Every meaningful change should be a separate commit so it's easy to undo individual things.
4. **If something breaks, say so.** Don't try to hide errors — explain what went wrong and how to fix it.

### How Vercel deploys work

- When code is pushed to `main` → Vercel auto-deploys to the **production** URL
- When code is pushed to `testing` → Vercel auto-deploys to the fixed testing URL, **https://distl-apps-testing.vercel.app** (a project domain tied to the `testing` branch)
- Every branch and Pull Request also gets its own temporary preview URL, but Jack doesn't use those: each new URL means logging in again

Jack keeps one tab open on the testing URL, logged in. So a Claude session's work only counts as ready to look at once it's on `testing`: push your `claude/*` branch, then merge it into `testing` (`git fetch origin testing && git checkout testing && git merge --no-edit <your branch> && git push origin testing`), and tell Jack it's on the testing URL. If the merge conflicts, stop and tell Jack. Changes reach production through one PR from `testing` to `main`.

---

## About Distl

- **Location:** 3/73 Troy Terrace, Jolimont WA 6014
- **Phone:** 08 9381 4441
- **Email:** hello@distl.com.au
- **Website:** https://distl.com.au
- **Heritage:** 30+ years in marketing and brand building

### Services

- **Branding:** Brand strategy, brand identity, logo design, graphic design
- **Web:** WordPress, eCommerce, Shopify, UX, hosting
- **Marketing:** SEO, Google Ads, Social Media, Programmatic, GEO, Spotify Ads, Email

### Mission

Building Australia's most unstoppable brands through the framework: **Differentiate → Engage → Amplify → Grow**

### Values

1. **Start with empathy** — Listen harder. Find the insight that unlocks value.
2. **Play the long game** — Quick wins are good, but we focus on the big picture.
3. **Be an open book** — Warts and wins, there's nothing to hide.
4. **Less, but better** — Keep it simple but not stupid.
5. **Push the boundaries** — Go further, go deeper. Explore what's possible.
6. **Continuously improve** — There's always a better way. We work hard to find it.

---

## Brand & Styling

### Colours

| Name | Hex | Tailwind | Usage |
|------|-----|----------|-------|
| Coral | `#E8806A` | `coral` | Primary brand colour, logo, CTAs |
| Coral Dark | `#D66B55` | `coral-dark` | Hover states |
| Coral Light | `#F2A090` | `coral-light` | Light accents |
| Charcoal | `#1A1A1A` | `charcoal` | Headers, dark backgrounds |
| Off-Black | `#111111` | — | Footer, deep backgrounds |
| Cream | `#FAF9F7` | `cream` | Light backgrounds, cards |
| White | `#FFFFFF` | `white` | Content areas |
| Text Dark | `#333333` | `gray-800` | Body text |
| Text Light | `#666666` | `gray-500` | Secondary text |

### Typography

- **Font:** Poppins throughout, as in the client proposals (the Proposal Design System). Hierarchy comes from weight: big headings and headline numbers in ExtraLight (`font-extralight tracking-tight`), labels in Medium, body Regular
- **Body:** System sans-serif stack
- **Style:** Minimal, elegant, generous whitespace

### Design Principles

- Clean and uncluttered
- Generous whitespace
- High-quality imagery (real photos, not stock)
- Subtle animations and hover effects
- Cards with soft shadows
- Rounded corners (subtle, not bubbly)

### Layout rule: overview first, detail on a click

Every screen opens with the high-level picture and its detail closed: a panel shows a short summary (a few numbers, a bar, a line of names) and opens on a click, never remembered, so each visit starts closed (`components/Fold.jsx`). Whatever is shown is edited right where it is (`components/Inline.jsx`), not in an edit window or drawer. Internal views look like their client views, with the internal workings added. No capitals-lock labels and no eyebrow over a heading: sentence case everywhere.

### Proposal look

Screens borrow the proposals' visual language so they don't read as plain text: one ExtraLight heading per panel, big rounded panels (`rounded-[2rem]`, tint cards `rounded-[1.75rem] bg-sage`), the focal number on an ink panel (the plan's hours), numbered things as light pink or coral numerals (01, 02), short coral dashes as bullet markers, hairline rules, no shadows. Tier tables draw as the proposals' tier cards (`components/Markdown.jsx`).

### Tone of Voice

- Confident but not arrogant
- Warm and approachable
- Slightly playful (e.g., "Having a geez", "Before you pick us, pick our brains")
- Direct and jargon-free
- Australian vernacular welcome

---

## Project Structure (actual, current)

This is a **single React app** (not a monorepo). Everything lives in one place.

```
distl-apps/
├── src/                          # All the app code
│   ├── App.jsx                   # Main router — defines all pages/URLs
│   ├── main.jsx                  # Entry point (boots React)
│   ├── components/               # Reusable UI pieces (buttons, modals, etc.)
│   ├── features/                 # Feature-specific pages
│   │   ├── hub/                  # Dashboard & client list
│   │   ├── okr/                  # SEO plan (formerly OKR Planner)
│   │   └── sitemap/              # Sitemap Tool (SEO Foundations)
│   ├── hooks/                    # Data fetching (auth, clients, Supabase)
│   ├── lib/                      # Utilities, constants, mock data
│   │   └── sitemap/              # Sitemap Tool logic (CSV, tree, importers, exports)
│   └── styles/                   # Global CSS (Tailwind)
├── supabase/                     # Database migrations (SQL files)
│   └── migrations/               # Run these in order to set up the DB
├── index.html                    # HTML shell
├── package.json                  # Dependencies and scripts
├── vite.config.js                # Build tool config
├── tailwind.config.js            # Tailwind CSS config
├── vercel.json                   # Vercel deployment config
├── CLAUDE.md                     # This file (instructions for Claude Code)
├── WORKFLOW.md                   # Plain-English guide for Jack
└── .env.example                  # Environment variable template
```

### Key commands

```bash
pnpm install     # Install dependencies (run after cloning or adding packages)
pnpm dev         # Start local dev server at http://localhost:3000
pnpm build       # Build for production (Vercel runs this automatically)
pnpm preview     # Preview the production build locally
```

---

## Clients (the home page)

There is no Hub any more: `/` opens the Clients list (`features/hub/Clients.jsx`), clients first, then prospects and past clients. A Cards / List switch top right shows them as cards or one line each (remembered per browser, `distl.clientsView`). The sidebar lists every active client at the bottom: the client name opens their Overview, the chevron expands their tools. Under Clients, a small Add new client (a + on the rail) stays put while the list scrolls and opens the same `NewClientModal`. On desktop the sidebar collapses to an icon rail (Collapse at its foot, remembered per browser, `hooks/useSidebarCollapsed.js`). New clients are added from the Clients list or the Sitemap Tool home (shared `NewClientModal`). Every client screen has the same tab row (`components/ClientTabs.jsx`, `lib/clientTools.js`). Blueprint, Customer journey, SEO plan, Sitemap and Results only show once they have something in them (`toolsWithContent`: a Blueprint goal or item, an audience, an SEO plan period, SEO retainer or SEO running, a sitemap; Results once any of those or a plan exists), and the tab of the page you're on always shows. A client with nothing yet has Overview and Support plus **Get started**, which asks what we're doing: Planning a new site (SEO Foundations on the Sitemap) or Build out their Blueprint.

### Client Overview (`/clients/:client`)

The big picture of one client for the team, not day to day, and kept short. Built in `lib/clientSummary.js` (tested by `pnpm test:overview`) from what the other screens already keep; it writes nothing.

- **Header:** the name, stage and the Blueprint goal as one sentence, and the current retainer (each service's retainer from Edit client; a period's own retainer in the SEO plan or a plan wins)
- **What they're on:** one card per piece of ongoing work (SEO with AI search, then each plan's service): status and retainer, then two columns, the plan (the period running now and its list of tasks: SEO objectives or the plan's items) and its results (the latest numbers). Running Blueprint items with no plan are listed as projects, titles only
- Onboarding checklists, the Timeline (every period on one month axis), what we could help with next (titles only) and internal notes

No whys, no hours, no yearly figures here: Jack wants hours talked about only in the planning screens, and never as "$X means Y hours".

Internal only: `overview` is in `INTERNAL_TABS`, and in Client view the page hands over to the Blueprint. Every period's numbers live on Results.

---

## Apps

### SEO plan (`src/features/okr/`)

Formerly the OKR Planner. **Kept in step with the WordPress build** (`DistlDev/distl-app-wp`, `wp-content/plugins/distl-platform/app/src/features/okr/`), which both teams use alongside this app: same behaviour, same wording, this app's coral and cream look. The screens, `hooks/useOkrData.js`, `hooks/useFutureTasks.js`, `lib/taskLibrary.js` and the shared components (`Sortable`, `AddTile`, `PeriodPills`, `Stat`, `Tag`, `report/*`) copy across from there unchanged: `tailwind.config.js` maps the WordPress build's `pink` / `sage` / `ink` class names onto coral and cream, and `lib/optionLists.js` lays the Settings lists over each default. Only these differ, on purpose: Monday goes through the Vercel functions (`hooks/useMondayData.js`), and Team access gates Future tasks and Push to Monday. The WordPress build is now on the back burner; this app is the one to change.

**Purpose:** Plan how a client's SEO retainer hours are spent, period by period

**Key features:**

- Convert monthly retainer to hours ($180/hr); a period can override the client's retainer and reset back to it
- Allocate hours across objectives and tasks; the summary line says what is left to plan, "Show workings" opens the retainer, buffers (ad hoc 10%, account management, offsite) and the AM / SEO split
- Periods as pills (oldest to newest), sticky with the header above them: on every client screen the date pills are the floor of the sticky band. There is no per-period Shared with client switch; Client view shows every period (`is_published` is left in the tables, unused). A new period defaults to the three months after the latest; it can start blank or as a copy, and pull objectives from Future tasks. Deleting asks first. `?period=<id>` opens one (the client Overview links in this way)
- Objectives: Working on it / Parked (with the reason the client sees), Expand all / Collapse all on the right of the Objectives heading, drag to reorder, a More menu (add a blank task, duplicate, save as a template, move to future tasks, delete), an add tile at the end of the grid
- Tasks: drag to reorder, internal notes behind a Note button
- **Future tasks** tab: everything we might do for the client, grouped by template category. Search, collapse, drag between categories (which changes the category), pull into a period (moved, or kept as well), and send an objective back from a period with undo (`okr_future_objectives`, `okr_future_key_results`)
- Objective templates for common SEO work (`/okr/templates`, in the sidebar); Add objective filters them by type with pills
- Optional crosslink: an objective scoped to pages or a keyword group can name the sitemap pages it works on (`okr_objective_pages`), one page or a whole hub at a time. Under the box, Suggested pages match what's typed there against page names, URLs and keyword clusters, one click to link (`lib/pageSuggestions.js`, `pnpm test:suggest`). Entirely optional; clients with no sitemap are unaffected
- Push to Monday creates subitems and posts each task's details and internal notes as an update; a retry sends only the tasks Monday refused, and tasks already under the client on Monday are skipped
- **Client view**: one switch in the header for the whole app (remembered per browser). Every client screen shows what the client sees: the SEO plan becomes a report (the goal, the Sitemap review that overlaps the period with clicks, times seen on Google, average ranking and the pages that moved, then the objectives and tasks), and the Sitemap goes read only: the latest version's tree or table and Keyword Research, with no review cadence, import, export, versions, URL Architecture or Templates, and a page panel with nothing to edit

**Status:** Connected to Supabase (migrations 020 and 021 add Future tasks and the plain-English library wording)

### Sitemap Tool (`src/features/sitemap/`)

**Purpose:** The SEO Foundations sitemap for a client, kept as one editable page tree, then reviewed against real performance data over time. Everything the client sees comes from this one tree.

**Key features:**

- One sitemap per client. Pages carry name, URL, status (keep / add / opportunity / functional), page template, a keyword cluster with exactly one primary keyword, title tag, meta description and H1
- Hierarchy is derived from the URL path (`/about/our-people/` nests under `/about/`), so editing a URL moves the page; children can follow with a confirm
- Five tabs from the same tree: Sitemap (tree or table), Keyword Research, URL Architecture, Templates, Copywriting
- **Templates** follow the SEO Foundations Figma page cards (Katja's Indeko build), kept deliberately plain: each template is a list of sections, each a name, a description where lines starting with a dash show as bullets, and an optional recommended word range ("40–60", bottom right; the card shows the page total). A Tree / Side by side toggle (remembered per browser) switches the layout; Add template scrolls to the new card and outlines it. In the tree, templates are laid out like the sitemap: each sits under the template of the parent of its shallowest page, unused "X Child" templates under "X Parent", or wherever "Sits under" puts it (`parent_template_id`). Click a section to type into it in place; Enter moves to the description, Ctrl + Enter adds a row below, Esc finishes, Backspace on an empty section removes it. **Add row** (and the + between rows) offers every section already built on the sitemap's other templates, or a custom row, so each template is quicker than the last. **Dynamic fields** in braces fill in per page: `{Page title}`, `{Parent page}`, `{Child pages}`, `{Sibling pages}` (same hub), `{Main categories}` (top-level hubs); a bullet holding only a list field becomes one bullet per page (`lib/sitemap/templateBlocks.js`). **Dynamic fields** (button top right of Templates, or the foot of the editor's field menu) lists every field with where it comes from and what it gives for a chosen page, lets you tick exactly which pages count as Main categories (or go back to automatic), and add the sitemap's own fields: a hand-picked list of pages or a bit of text. Stored on `sitemaps.dynamic_fields` (migration 024). The highlighter top right of a section previews every section with that name across the templates, click to pin. Stored in `sitemap_page_templates.blocks` as `[{ id, title, details, words }]`; older shapes still open. `sitemaps.module_colours` (migration 022) is unused
- **Copywriting** tab (SEO Foundations version, not in Client view): the sitemap board again, each page with its template, words written against the recommended range and a Done tick (`copy_confirmed`). Clicking a page opens its keyword cluster at the top (primary first, volume, and how many times each appears in the copy so far), then its template's sections with dynamic fields filled in, a box per section for the copy, and a count that goes red over the range. Copy is stored per page and template section in `sitemap_page_copy` (migration 023); Export has a Copywriting CSV. **Copywriting brief** (Export menu, or Export brief on the tab): one Markdown file for a writer or a Claude prompt, per page in sitemap order with URL, template, status, H1 / title / meta when set, the keyword table, then each section with its brief (dynamic fields filled in), word range and a copy slot between `<!-- copy page=… section=… -->` and `<!-- /copy -->` holding any draft. **Import copywriting brief** (⋯ menu, or Import filled brief on the tab) reads a filled-in file or pasted text back, shows new and changed sections, and writes only those; empty slots never wipe copy (`lib/sitemap/copyBrief.js`, `CopyImportModal.jsx`)
- Detail side panel with every field editable in place; edits autosave through Supabase like the SEO plan. Under the keyword cluster it shows the page's template as a read-only outline with dynamic fields filled in for that page (or a "Page wireframe will be added here" placeholder). A page with no template can build one right there: start from an existing template or blank, add rows from the other templates or custom ones, set word ranges, then Save to templates, which creates it and gives it to the page (`TemplateBuilder.jsx`). Title tag, meta description and H1 are no longer shown there; they stay in the data, imports and exports
- **Template in, then fully editable:** the SEO Foundations CSVs (proposed sitemap, keyword clusters, optional metadata sheet) land the whole tree. Re-importing shows a diff and never overwrites edits unless chosen
- **Versions:** the planning version plus any number of review versions, each named after the period it covers (e.g. Jul – Sep 2026) and ordered by that period. Search Console queries attach to pages by page URL when the export has one, else by exact keyword, else by containing a tracked keyword (marked inferred). A review takes Search Console Pages and Queries CSVs, an Ahrefs or SEMrush rank tracking export and optionally refreshed volumes. Pages and keywords the files reveal are offered as additions, so the tree can start from nothing. Nothing unmatched is dropped; it is kept with the version for review
- **Board layout:** pages move left/right (columns) and up/down with hover arrows; "Show under" groups a page into another column visually without changing its URL. The table view reads the board left to right
- **Starting points:** the live site's sitemap.xml (fetched through `api/sitemap/fetch.js`, which checks every address it fetches, robots.txt lines, index entries and redirects included, is a public one), an uploaded sitemap.xml, the SEO Foundations CSVs, a WordPress import CSV, or review uploads
- **Current site or SEO Foundations** (`sitemaps.is_foundations`, migration 031): a new sitemap asks which. Current site is a plain sitemap of the site as it is (starting version "Current site"; no Templates, URL Architecture, Copywriting, WordPress export or auto templates). SEO Foundations is for a web build. Start SEO Foundations / Turn off SEO Foundations in the ⋯ menu switches it; turning on gives template-less pages the default for their depth, turning off deletes nothing. Sitemaps made before this stay SEO Foundations
- **Fetching the live site:** the index's files are read a few at a time with retries, and the import lists every file with its page count or why it failed (timed out, blocked), with Retry and Skip; Preview waits until every failure is retried or skipped, so nothing goes missing quietly
- **Tidy up** (`lib/sitemap/tidy.js`, `TidyModal.jsx`): pages with no page at their URL folder (team profiles at /team/x/ when the team page is /about/team/) are found by folder and shown under a page matched by name (Show under, URLs unchanged), in the import preview and from the ⋯ menu; a line above the board and a No parent filter point to them. Table view's bulk bar has Move under for anything else (every service under Services). `pnpm test:sitemap` covers the fetch and tidy
- **Bulk edit tracked keywords:** tick to remove across a page or the whole sitemap
- **Bulk edit in table view:** tick pages (or all shown) to set status, template or the Priority flag, edit their keywords, or remove them with undo
- **Ongoing use:** filters (Priority keywords, Tracked keywords), a Priority flag per page that lightly emphasises hubs being worked on, and Site / Hubs / All pages roll-ups that sum clicks, impressions and volume up the tree ("20 of 20 pages"). Arriving at a sitemap opens the Sitemap tab on the latest version with the Hubs roll-up, Tree view and no filters ticked. Templates and URL Architecture only show on the SEO Foundations version
- **Exports:** WordPress import CSV (fixed format, see `reference/seo-foundations/`), plus the tool's own sitemap and keyword cluster CSVs which re-import cleanly
- Review cadence per client: Quarterly / Biannual / Annual
- **Remake SEO Foundations** (the ⋯ menu next to Export): after a confirm, deletes the whole sitemap (pages, keywords, templates, menus, review versions; SEO plan objectives lose their page links) and returns to the starting points

**Logic lives in `src/lib/sitemap/`** (CSV parsing, tree derivation, importers, matching, exports). Run `pnpm test:sitemap` after touching it; the parity test proves the WordPress export is byte-identical to the reference file.

**Status:** Built, connected to Supabase (migrations 015 to 019, plus 022, now unused, 023 for the template tree and copywriting, 024 for dynamic field settings). Needs real-client testing.

### Moved across from the WordPress build (December 2026)

Everything the WordPress build (`DistlDev/distl-app-wp`) had now lives here, its data in Supabase. All of it shipped as **beta** features (`lib/features.js`), so only admins see it until Jack switches it on in Team access.

- **Blueprint** (`features/blueprint/`, `hooks/useBlueprint.js`, `lib/blueprint.js`): one board per client and prospect at `/clients/:client/blueprint`, with snapshots, the journey log, notes, client view and Export PDF. **Blueprint library** at `/blueprint/library` (`lib/blueprintLibrary.js` is the shipped library and starting points)
- **Plans** (`features/planner/`, `hooks/useServicePlans.js`, `lib/servicePlanner.js`): Google Ads and Paid social at `/paid-media/:client/:service`, Organic social at `/social/:client`, Email at `/email/:client`. A plan tab shows when the service is running on the Blueprint, the client has a retainer for it, or a plan exists. Each service has its own switch (`plan_google_ads` …)
- **Plan layout (internal view)**: looks like the client view's report panels, high-level first. The top is the goal and strategy beside the hours (number plus specialist / AM bar, Show workings), then the period, tier, retainer, media budget and settings as a strip of boxes, each edited where it is. Then **Campaigns and results** (Channels and results for organic social, Automations and results for email): the account's targets as headline numbers and the budget share bar with dollars per campaign always show; Show opens every target and the cards. A campaign (channel, flow) can carry its own targets (`detail.targets`); counts and revenue with the same name as an account target add up into it (`syncRollups`, run on every change in `updatePlan`), costs and rates don't. Spend per campaign is its share of the media budget, a month and over the period (`itemSpend`). Other cards (pillars, campaign themes), Visuals, the review notes and How the period landed are folds with a summary. Everything shown edits in place (`components/Inline.jsx`), no edit windows. Every pick from a list (stage, type, platform, settings like email platform, a campaign's target) ends in **Custom…**, which turns it into a box to type your own; the typed value is kept and shown as itself, and a custom stage gets its own group (`InlineSelect custom`, on by default in `InlineField`; tier, unit and status stay fixed because the maths reads them). `components/PlanOverview.jsx`, `components/PlanBoard.jsx`
- **Plan hours** (`lib/planHours.js`, `features/planner/components/PlanHours.jsx`): every plan turns its retainer into hours at $180/hr, with no ad hoc or account management buffers (they only matter on the SEO plan, which plans tasks against its hours; Jack, Dec 2026), and the AM / specialist split from the DM Client Health Check (30 / 70, Email all AM): hours a month, for the period, and the split. No task list on these plans, and Push to Monday stays on the SEO plan only: the other plans have no big list of tasks to send in one go. The push (`api/monday/_lib/boards.js`, `components/MondayPushModal.jsx`) skips tasks already under the client on Monday
- **Results** (`features/hub/Results.jsx`, `lib/results.js`, `lib/expectations.js`): `/clients/:client/results`. SEO's ranking is reported on **priority keywords only**, never the site's average: each review keeps its own list (`sitemap_version_keyword_positions.is_priority`, migration 035), so a period is judged on what we were watching then. `priorityKeywordMovements` in `lib/sitemap/perf.js` gives the average position, how many improved, held and dropped since the review before (only keywords on both reviews' lists and ranking in both), and those new to the list, ranking for the first time or not ranking; the first review shows positions only. SEO's whole panel has one switch, **Priority pages and keywords** (the default) or **Whole site** (`seoScopes`, `scopeSeries` in `lib/results.js`): the headline clicks, times seen, the average ranking and the chart on the right (Clicks / Ranking) all follow it. Priority means clicks and times seen for the priority pages (`priorityPageScope`: every page flagged Priority and the pages under it, but a priority Home page counts as itself only, or everything would be priority) and the ranking of that review's priority keywords, with the movement line and the pages and keywords behind a click; Whole site is labelled as such (every tracked keyword). No priority list: it opens on Whole site. A new review starts with the last review's list, or the primary keyword of every priority page and page under a priority hub (`defaultPriorityKeywordIds`); the sitemap's review view has Priority keywords for this review (ticks save to that review, Copy to later reviews carries the list on). No list: team view says so with a link to the Sitemap, Client view shows nothing Leads with what we expected, never with "is it better than last quarter" (Jack, Dec 2026: plenty of retainers are about holding ground or simply doing the work). Every SEO plan period and plan has an aim (Aiming to grow, Aiming to hold steady, Doing the work) and a "What we expect" sentence, set under the goal (`components/ExpectationField.jsx`, `aim` and `expectation` on `okr_periods` and `service_plans`, migration 031; saves only send them once set). The page: one sentence on how the services landed, an ink band of one tile per service, then per service what we expected, what happened against it (Ahead of what we expected, As expected, A little short), a chart of the periods with a mark for what we expected (SEO's clicks as columns), the work itself, and earlier periods in a fold. Team view adds Behind it and Next; Client view hides them
- **Settings** (`/settings`, `features/settings/PlatformSettings.jsx`, `lib/optionLists.js`): the editable lists and wording. Saved in `platform_settings` (admins only by RLS), loaded in `main.jsx` before the app imports (`lib/platformSettings.js`), because each module lays them over its defaults on import (`resolveList`). Sitemap statuses and review cadences, Blueprint services, columns, statuses, client stages and the plan lists all read from it
- **Client stages**: `clients.stage` is prospect, active or past; `is_active` follows it
- **Example client** (`lib/exampleClient.js`, `clients.is_example`): Saltbrook Homes, made up, above Clients in the sidebar and out of every list and count. Admins can put it back as shipped from the line above its tabs (`lib/exampleReset.js`)
- **Uploads** (Blueprint and plan visuals) go to the public Supabase Storage bucket `attachments` (`lib/storage.js`); rows keep `storage_path`. Nothing is stored as dropped: `uploadVisuals` shrinks images in the browser to WebP (1600px wide at most, 6000px tall; JPEG or PNG where the browser can't write WebP; the original if that's smaller; animated GIFs untouched), and a PDF becomes one WebP per page, up to 10, through pdf.js loaded only when a PDF is dropped (`lib/shrinkImage.js`, `pnpm test:visuals`). The CSP's `img-src` allows `https://*.supabase.co` so they show
- **Retainers and processes** (`/processes`, `/processes/:key`, `features/processes/`, `lib/processLibrary.js`, `hooks/useProcesses.js`): one page per retainer service (SEO, Google Ads, Paid social, Organic social, Email) plus Every client (rate and buffers, onboarding, adding a service, communication, offboarding), brought across from Monday in December 2026 (the "<Service> - Retainer Pricing & Workflow" docs in workspace 173018 and Andy's roadmap and off-boarding boards). The app doesn't link out to those Monday docs or boards anywhere (process pages, checklists, plans, Overview): these pages are the place to read and edit the process. Push to Monday on the SEO plan is separate and stays. Client emails show with Copy and Open as a draft (a `mailto:` link, so it opens in Outlook), with [Business name] filled in from the client; everything else, [Month] and the closing [Signature] included, stays in brackets for the sender. Every page has a monthly reporting email, a quarter check-in email (about two weeks before the quarter ends) and a quarterly reporting email with two versions as tabs (sent on its own, or the shorter follow-up after meeting up; a section's `variants`), and says how its hours are worked out (SEO 60 / 40 specialist to AM, Google Ads, paid and organic social 70 / 30, Email all AM), with the WorkflowMax check on Every client (internal reporting tracks the rolling three-month average; the AM can raise it with the marketing team lead any time). The page has a section list on the left that stays as you scroll. Sections start collapsed with a one-line summary (Open all / Close all); `components/Markdown.jsx` draws tier tables as side-by-side cards, `[split] Specialist 60 | AM 40` lines as split bars, numbered steps as circles, runs of `###` stages as left-to-right boxes and `**Label.**` paragraphs as cards. **Process** on the SEO plan, every plan and each line of the Overview opens the service's page over the plan. Only admins edit: a section is edited in place, the page is saved whole to `process_pages` and laid over the shipped one by key; Put back as shipped deletes the row. Web and branding are left out on purpose. Never shown to clients (hidden in Client view). Written in a small Markdown (`lib/miniMarkdown.js`): `##`/`###`, `-` bullets, `1.` steps, `**bold**`, links and pipe tables. The buffers (ad hoc 10%, account management 5%, offsite 5%) are baselines to push and pull per client, and the SEO plan's and plans' hints say so
- **Onboarding checklists** (`features/hub/ClientChecklists.jsx`, `lib/checklists.js`, `hooks/useClientChecklists.js`): on the client Overview. Adding a client asks for the name, then which services they're starting on (optional), then a retainer box for each service picked (paid and organic social share the one social media retainer); nothing presumes SEO. The services go on the Blueprint as running and an onboarding checklist starts with the Every client onboarding steps plus each service's Set-up steps. Adding a service from the + on the tabs starts a short one (Adding a service plus that service's Set-up). Or Start a checklist on the Overview. The items are the numbered steps of those sections, copied into the checklist when it starts (`client_checklists`, so a later page edit doesn't change one under way); ticks keep who and when, and each section has Tick all / Untick all. Items draw their **bold** and [links](…) as on the process page, so a link shows as its words, not the URL. Each checklist shows as lines of stages, one per service (`checklistLines`): each service's Set-up is split into stages by its `###` headings (Brief, Strategy and so on), a line fills as steps are ticked, Next up under each line ticks the next step in one click, and a stage opens its steps. In Client view the Blueprint shows any onboarding still under way as "Getting you started" (`ClientOnboardingLines`): the same lines with plain stage names, a We're here marker, what they get at the end of the stage and what we need from them, from `CLIENT_STAGES` in `lib/checklists.js` (keyed by the stage headings; no steps, names or tools). Feature `onboarding`
- **Tests**: `pnpm test` runs the sitemap tests plus the Blueprint, plans, routes, Results, Example, plan hours / Monday and processes checks (`scripts/*.test.mjs`)

### Customer journey (`src/features/journey/`, `lib/customerJourney.js`, `hooks/useCustomerJourney.js`)

Beta feature `customer_journey`, at `/clients/:client/journey` (`?audience=&stage=&message=` opens any of them). Who a client is talking to, what to say at each stage, and what carries it. For showing in the room: Client view is the same page read only. `pnpm test:journey`

- Up to four audiences, each across the four **stages**: Get known, Get considered, Get chosen, Get passed on. This is the plans' own list (`FUNNEL_STAGES`, keys unchanged, worded in Settings as Customer journey stages), so campaigns and messages use the same words. Never a second list
- Any number of messages per stage, each with its proof; the stage has what they're thinking, what we hold back, how we know it worked and the next move
- Status is worked out, never typed. **Live**: a live item in the service's current plan, a Blueprint item On track or Ready for a lift, or a typed place outside the app. **Planned**: a plan item not live yet, or a Blueprint Next move. **To try**: nothing. A Blueprint item at Later is suggested, not counted
- **Gaps always show to the client** (Jack, Dec 2026), as Next move: it means we know about it, the same idea as the Blueprint. The one exception to hiding what's empty in Client view; other empty fields stay hidden
- Links go both ways. Plan items hold `detail.messages` (ids), so they roll forward with the plan; messages hold `element_ids` (Blueprint items). `JourneyLinks.jsx` shows What it says on campaign cards and Blueprint items in both views; the Blueprint opens one item with `?item=<id>`
- Tab after Blueprint, shown once there's an audience. Started from Get started or + Add, for clients and prospects

### Client hub (`src/features/clienthub/`, `lib/clientHub.js`, `api/hub.js`)

Beta feature `client_hub`. A login for clients at `/hub`, so they stop getting Monday board links (from Jack and Tom, Dec 2026; spec https://claude.ai/artifact/FDLSUnLNAXXYDgD4unTnBG). Step one: Dashboard and Requests, then hours left in their WorkflowMax block. Help docs (SharePoint), Raise a job and the paperclip mascot come later.

- **Client logins live in their own Supabase project** (`distl-client-hub`, `clkgkiznkabepdllrvku`, `lib/hubSupabase.js`, storage key `distl-hub-auth`), never the team's: here any signed in person reads every table. Sign in with Google or an emailed link (`shouldCreateUser: false`). The team client ignores sign-in links on `/hub` and the hub client only reads them there (`detectSessionInUrl`). `/hub` draws outside the team login and layout (`HubApp.jsx`), noindex
- `api/hub.js` checks the hub session with the hub project, finds the one client the email belongs to (`hub_logins`, read with the service key) and returns only that client's name and requests. Ops: `me`, `request` for the client; `preview`, `invite` for the team; `boards` (search by name), `connect` for admins (Client hub switch, `loadAccess`)
- Each client's connection is one Monday board: an admin finds it by name on the Support tab (`op=boards`, names only; a pasted link works too, `boardIdFromLink`) and connects it (`op=connect`), one client per board. Every hub call names that board only, and a client never names a board (the server works it out from their login). Monday has no per-board tokens, so the hub's account (help@distl, `CLIPPY_MONDAY_TOKEN`) has to be on the board to open it, but the app is the gate, not that account's memberships. Requests are the items on the client's board (or one group, `hub_clients`); a new request is a new item plus an update, with the client's pick of Low, Medium, High or Urgent set on the board's Priority status column (`priorityValue`; no column or no such label, nothing is set). Nothing else on the board is filled in. The board has to let help@distl add items (an owner, or the board's permissions set to everyone or collaborators); the board card warns when it can't (`canAdd`). **Website** (`hub_clients.website`, migration 039, else the sitemap's domain) sits on the board card, so the page field is the site plus a slug (`pageUrl`). **Screenshots** (up to 5, add, drop or paste; HEIC goes as it is, since Chrome can't shrink it) are shrunk in the browser with `shrinkImage`, sent as base64 (3 MB at most) and land on the item's first Files column, or on the update if the board has none. A client sees each item's name, a plain status (Booked in, In progress, Waiting on you, Done) and only the updates the hub posted for them or team updates starting with "Client:" (`clientUpdate`); everything else stays internal. The team reads `hub_clients` but only the API writes it (migration 037). `pnpm test:hub`
- Team side: the **Support** tab, last in the client tab row (`client_hub` switch). In team view it's the setup as one row of three cards (Monday board, WorkflowMax hours, Users), each with a green dot when it's set up and its current value; a click opens that card's editor underneath (`SetupRow`). Under it, the client's requests as they see them (`TeamRequests`, click one for its updates, Open on Monday), and Open the hub top right opens `/hub/`. With Client view on it is the hub exactly as the client sees it (`HubView embedded`), so the Client view switch is the preview. It opens `/clients/:client/support` (`/clients/:client/hub` still works; `HubSetup.jsx`): Monday board (admins type to search boards by name, `op=boards&q=`, and click one), WorkflowMax hours and Users (add, turn off; `api/hub?op=invite` emails a hub-project invite). `/hub` and the Support tab draw the same `HubView.jsx`, in the app's own look (the coral Distl logo, the client tabs' underline style, coral and cream)
- **Hours left** (`api/wfm.js`, `lib/wfmHours.js`, `WfmHours.jsx`, migration 038, `pnpm test:wfm`; plan https://claude.ai/artifact/QE9k5pRDGN9AxHLX3jz4vu): a daily Vercel cron (`/api/wfm?op=sync`, 21:00 UTC, about 5am Perth; crons only run on production, so testing uses Sync now) reads every open WorkflowMax job with "block" in its name and its tasks (estimated minutes is the block, actual minutes is used) into `wfm_blocks`. An admin links a hub client to its WorkflowMax client (`hub_clients.wfm_client_uuid`, `op=link`); the Dashboard shows hours left across their open blocks, a bar and a Top up button that opens an email to help@distl.com.au (`topUpMailto`). Pages never call WorkflowMax. WorkflowMax has no read-only scope, so: `wfmGet` is the only way out (GET, `jobs` and `clients/<uuid>` only); the tokens live in `wfm_connection` (row security on, no policies) sealed with AES-GCM under `WFM_TOKEN_KEY`; refresh tokens rotate on every use, so refreshes take `wfm_take_lock` and save the new pair before use; a refused refresh sets `needs_reconnect` and the setup page asks an admin to Connect again. Connect is `op=connect` (admins, signed 10-minute state) back to `/api/wfm/callback` (vercel.json rewrite); the org id comes from the access token. WorkflowMax app: "Distl Hours" on developer.workflowmax.com (shared with Jack's Claude WorkflowMax connector, so never regenerate its secret without updating that too), redirect URLs for prod and testing. Env: `WFM_CLIENT_ID`, `WFM_CLIENT_SECRET`, `WFM_TOKEN_KEY`, `CRON_SECRET`
- Client view is the gate for anything the hub later shows from the app: only what Client view shows, read only
- Env: `VITE_HUB_SUPABASE_URL`, `VITE_HUB_SUPABASE_ANON_KEY` (public), `HUB_SUPABASE_SERVICE_ROLE_KEY` (invites), `CLIPPY_MONDAY_TOKEN`. Tables `hub_clients`, `hub_logins` (migrations 036, 037)

### Client snapshot (`src/features/snapshot/`, `lib/clientSnapshot.js`)

Beta feature `snapshot`. One page a client opens from a link with no login: their goal, the monthly investment split by service, the journey so far (when each service started, then what's next), one panel per service with the plan running now beside its latest results, and Coming up next. In the proposals' look (Poppins, ExtraLight numbers, tint panels, ink panel for the money, pink numerals, coral dashes).

- Built from the Overview's summary and Results (client view), so it says nothing those screens don't. No hours, no team notes, no Blueprint whys. Results are never framed as better or worse: each target shows as a bar with a tick for what we expected and a pill, Ahead of what we expected (10% or more better), As expected (from 5% under) or A little short. SEO shows search clicks each quarter as bars, then times seen and ranking against the quarter before; a plan's main count gets bars too once it has three periods. `pnpm test:snapshot`
- **Client snapshot** on the Overview header opens `/clients/:client/snapshot`: the page exactly as the client sees it, with Make a link above it. A link keeps the page as it is that day (`client_snapshots.data`, migration 032), so it never changes under the client; make a fresh one after each quarter's results, and Turn off old ones. Each link shows how many times it was opened
- The link is `/s/:token` (24 random characters), drawn outside the login and the app layout (`PublicSnapshot.jsx`). It reads through `api/snapshot.js`, the one API function with no session check: service key, token only, live links only, counts the open, noindex. A turned-off or unknown link says it has expired

### Pip, Sprinkles and bumper karts (bottom right, `src/components/assistant/`)

Beta features `assistant`, `sprinkles` and `karts` (Team access). All hidden in Client view.

- **Pip** (`AssistantDock.jsx`, `Penguin.jsx`): a little penguin in a space suit, bottom right; click him to ask anything about the platform. He answers from live data and links or jumps straight to the page. Two brains: **his own scripts** (`lib/assistant/scripts.js`, tested by `pnpm test:assistant`) that match the question to a client, service and page and answer retainers, who's on a service, SEO hours over or left (same maths as the SEO plan's summary line), the period running now, the latest Search Console review, the Blueprint, process pages, client counts and jumps, then a fuzzy search; and **Claude** (`api/assistant/chat.js`, model `claude-opus-5-5`) once `ANTHROPIC_API_KEY` is set on Vercel, which reads the database through the person's own session and only the tables their switches open (`api/assistant/_lib/data.js`). With no key the API answers 503 `no_key` and the scripts take over. Both keep the Example client out unless it's switched on.
- **Help docs** (`docs/pip/*.md`): how the app works in plain words, one file per area, question-shaped `##` sections with optional `Page:` and `Also:` lines (format in `docs/pip/README.md`). Served only through `api/assistant/docs.js` (session checked, Pip's switch on, each file only with its `feature:` switch on; vercel.json `includeFiles`), never in the bundle. The scripts search them (`lib/assistant/helpDocs.js`), Claude through its `search_help` tool. **Change the doc when you change a screen.**
- **No guessing:** Pip answers only when he's sure (a data intent he recognises, or a help section that clearly matches). Otherwise he says he's not sure and lists the closest help sections, pages and process sections as links. A client on screen is only used when the question is about a client's numbers; it no longer turns an unrelated question into that client's retainer.
- **Sprinkles** (`Sprinkles.jsx`): every click throws sprinkles that pool into mounds at the bottom of the screen until a reload. Pip offers them about a minute in (pulls an ice cream from behind his back), once a session, and about ten clicks in says to refresh to tidy them up. The ice cream cone switch only shows when Pip is switched off; otherwise they're turned on and off from Pip's offer or the line under his chat box.
- **Bumper karts** (`KartMode.jsx`): opens on a rules card with chequered flags and a big Ok, I'm ready button, then a 3, 2, 1, Go countdown with beeps. You drive a glowing hover kart (hover pods, swept fins, twin thrusters; an original design) with the arrow keys and Pip jumps out of the corner into his own kart to hunt you, firing rockets that get more accurate every five seconds (aim level 1 to 10: leads you more, wobbles less, fires faster). Space fires yours back; a hit spins a kart round once, then it blinks and can't be hit for a second, and counts on the scoreboard. Your kart ploughs boxes out of the way and your rockets blast them; Pip's kart and rockets glide over everything. Boxes only get CSS transforms (nothing is clicked or saved); Esc or the X stops it and everything slides back. The controls show as key caps in the bar along the top and on the rules card. Pip's process answers end with a link to the process page. Pip offers it about two minutes in, in his driving helmet. Both also sit under the chat box as "I can also: Add sprinkles, Play bumper karts". The dock tucks away to a tab (remembered per browser).

### Claude connector (`api/mcp.js`, `api/_lib/mcp/`)

Beta feature `claude_connector`. The app as a remote MCP server, so the team can use it from Claude (claude.ai, desktop, mobile, Claude Code). Added once in Claude under Organization settings, Connectors, Add, Custom, with the URL `https://<app>/api/mcp`, Sign in now, Register automatically. Each person then connects with their app login.

- **Sign-in:** Supabase Auth's OAuth 2.1 server (Authentication, OAuth Server: on, authorization path `/oauth/consent`, dynamic client registration on). `api/oauth-protected-resource.js` (served at `/.well-known/oauth-protected-resource`, vercel.json rewrites) points Claude at it; the consent page is `components/OAuthConsent.jsx`, outside the main layout. Because any app can register under any name, the page shows where the approval goes back to and warns (Allow anyway) unless that's claude.ai, claude.com or this computer (Claude Code). The token Claude gets is the person's own Supabase session, so every call runs as them and RLS applies
- **Access follows Team view:** the person's own switches, else Everyone, admins everything (`loadAccess` from Pip's `api/assistant/_lib/data.js`). Tools only register for switches that are on; the server checks switches itself because most tables only check signed in. Example client out unless switched on
- **Tools:** reads (`find_clients`, `get_client`, `get_seo_plan`, `get_future_tasks`, `get_blueprint`, `get_plan`, `get_sitemap`, `get_process`, `query`), then `propose_change` (saves nothing, returns before and after plus a change code signed with `MCP_CHANGE_SECRET`, else the service key, for two hours) and `apply_change` (only that person's codes, refuses if the fields moved since). Add and edit only: SEO objectives, tasks and period goal, Future tasks, Blueprint goal, items and team notes (status changes go in the journey log), plan goal, strategy, summary and items, and process sections for admins. No deletes, retainers, dates, media budgets, new clients or Monday push
- **Sitemap through the connector** (`api/_lib/mcp/sitemap.js`): `get_sitemap` returns ids (sitemap, pages, versions; `include` keywords for keyword ids, versions for row counts; `url_prefix` for one section). Changes: `edit_sitemap` (domain, review cadence), `add_sitemap_review` (a review version for whole months, named like "Oct – Dec 2026", refused if that period has one), `import_sitemap_review_data` (gsc_pages, gsc_queries or rankings rows, as a list or CSV text, up to 1,000 a call; URLs match pages by path through `sitePath` in `lib/sitemap/tree.js`, rankings match keywords by text, both through the app's `buildReviewSnapshot`; replace clears only that review's rows of that kind and its upload record, add folds in; top 10 queries per page by default; writes a `sitemap_version_uploads` row; unmatched rows are listed, never created), `set_review_priority_keywords` (a review's priority keyword list by id or text, `carry_forward` for later reviews; rankings rows also take `is_priority`, and a new review or a first rankings import starts with the default list; `get_sitemap` lists each review's `priority_keyword_ids`), `add_sitemap_keywords` (one primary per page, duplicates skipped) and `edit_sitemap_keyword` (text, volume, primary, or move to another page). Proposals over 2 KB (an import's rows) wait in `assistant_proposals` (migration 034), so the change code stays short and apply doesn't need the rows again. `scripts/mcp-sitemap.test.mjs` runs them against an in-memory database
- **Know-how:** the server's `INSTRUCTIONS` (`api/_lib/mcp/server.js`) teach Claude how the app hangs together, the house rules on hours and wording, and workshop-first: read, talk it through, propose, wait for a yes, apply, link. No separate skill. Keep them in step when the app changes
- Every save is logged in `assistant_changes` (migration 030) with the values it replaced. `pnpm test:mcp`

### Future App Ideas

- **Reporting Dashboard** — Generate monthly client reports
- **Keyword Tracker** — Track ranking positions over time
- **Content Planner** — Plan blog posts and content calendar
- **Competitor Monitor** — Track competitor rankings
- **GEO Tracker** — Track AI/generative search visibility

---

## Database (Supabase)

### Core Tables

```
clients
├── id (uuid, primary key)
├── name (text)
├── abbreviation (text, 3-5 chars)
├── monthly_retainer (integer, dollars)
├── is_active (boolean)
├── created_at (timestamp)
└── updated_at (timestamp)

team_members
├── id (uuid, primary key)
├── email (text)
├── name (text)
├── role (text: 'admin' or 'member')
├── avatar_url (text, nullable)
└── created_at (timestamp)
```

### App-Specific Tables

```sql
-- SEO plan (formerly OKR Planner)
okr_periods (client_id, start_month, start_year, end_month, end_year, goal, is_published, seo_retainer, ...)
okr_objectives (period_id, title, scope, is_actioned, not_actioned_reason, ...)
okr_key_results (objective_id, task, description, internal_notes, am_hours, seo_hours, ...)
okr_objective_pages (objective_id, page_id)   -- optional link to Sitemap Tool pages
okr_future_objectives (client_id, category, title, scope, scope_detail, ...)   -- Future tasks
okr_future_key_results (objective_id, task, description, internal_notes, am_hours, seo_hours, ...)

-- Sitemap Tool
sitemaps (client_id, review_cadence, menus, module_colours, dynamic_fields, ...)
sitemap_page_copy (page_id, section_id, body, ...)   -- Copywriting tab
sitemap_page_templates (sitemap_id, code, name, description, blocks, parent_template_id, ...)
sitemap_pages (sitemap_id, name, url, status, template_id, title_tag, meta_description, h1, post_type, group_parent_id, is_priority, copy_confirmed, ...)
sitemap_keywords (page_id, keyword, volume, is_primary, ...)
sitemap_versions (sitemap_id, name, type, period_start, period_end, ...)
sitemap_version_keyword_positions (version_id, keyword_id, position, ranking_url, is_priority)   -- is_priority: that review's priority keywords (migration 035)
sitemap_version_uploads / _page_metrics / _keyword_positions / _queries (per version performance rows)

-- Moved from the WordPress build (migration 027)
blueprints (client_id unique, template_id, goal, summary), blueprint_elements, blueprint_attachments (storage_path),
blueprint_log, blueprint_snapshots, blueprint_notes, blueprint_library, blueprint_templates, blueprint_template_elements
service_plans (client_id, service, period, tier, goal, strategy, result, retainer, media_spend, settings, is_published),
service_plan_items, service_plan_metrics, service_plan_log, service_plan_attachments (storage_path)
journey_audiences (client_id, name, who, moments, stages jsonb), journey_messages (audience_id, stage, message, proof, places, element_ids)   -- Customer journey (migration 041)
platform_settings (setting_key, value jsonb)   -- Settings lists; admins write
process_pages (key, title, sections jsonb, updated_by_name)   -- Retainers and processes edits (migration 029); admins write
client_checklists (client_id, kind onboarding|service, services, groups jsonb, ticks jsonb, started_by, completed_at)   -- migration 029
client_snapshots (token unique, client_id, data jsonb, created_by, revoked_at, open_count, last_opened_at)   -- snapshot links (migration 032)
hub_clients (client_id, monday_board_id, monday_group_id, wfm_client_uuid, ...), hub_logins (client_id, email unique, name, disabled_at, last_sign_in_at)   -- client hub (migration 036)
wfm_connection (single row: sealed tokens, account_id, last sync), wfm_blocks (job_uuid, client_uuid, block_minutes, used_minutes)   -- WorkflowMax hours (migration 038), no policies: API only
wp_archive (table_name, rows jsonb)   -- every WordPress table as exported on the move (migration 028), no policies: service role only
```

### Authentication and Team access

- Supabase Auth with email/password
- Team members only (no client logins — we present to clients)
- All apps share the same auth session
- **Team access** (`/admin/access`, admins only, `features/admin/TeamAccess.jsx`): one switch per feature per person. `team_members` is keyed by login email (`role` admin or member, `features` jsonb of the person's own switches, `last_seen_at`); `platform_features` holds the Everyone switch per feature. Admins see everything. Anyone else gets their own switch if set, else Everyone, which starts on, or off for a feature marked `beta`. Every new login gets a member row (trigger on `auth.users`). Migration 025
- **Team view** (admins only, switch in the header next to Client view): draws the whole UI as the team sees it, the Everyone switches, or as one member picked from the coral strip under the header, so Jack can check access or present without logging in as someone else. UI only: the admin's own database access is unchanged. Remembered per browser (`distl.viewAs`), handled in `hooks/useAccess.jsx` (`realIsAdmin` is the signed-in person's own role, `isAdmin` and `can` follow the view)
- **The features list is `src/lib/features.js`.** A new feature or app goes in there; build it with `beta: true` so it ships hidden and Jack switches it on for testers in Team access, then for Everyone. In the UI use `useAccess().can(key)` or `<Feature name="key">` (`hooks/useAccess.jsx`), and `<Gate feature="key">` on its route in `App.jsx`. For a beta app's tables, `has_feature('key')` in the RLS policy locks the data too (switches alone only hide the UI). **Migration 033:** every signed-in person reads every table (the Overview, Results, Pip and snapshots read across tools), but adding, changing and deleting follows the switch of the screen that owns the table (SEO plan, sitemap, each plan's `plan_<service>`, Blueprint notes / snapshots / attachments, Blueprint library); blueprints, blueprint_elements and blueprint_log stay open because adding a client or service writes them (`lib/addService.js`). Only admins can delete a client. `has_feature()` falls back to on when a key has no `platform_features` row, so **a new beta feature needs its Everyone row (`everyone = false`) in its migration**, as 033 does for the existing ones
- **The API functions check the session.** Call them with `apiFetch` (`lib/apiFetch.js`), which sends the Supabase access token; each function starts with `requireUser` or `requireAdmin` (`api/_lib/auth.js`). `api/admin/invite.js` emails a Supabase invite (admins only)

---

## Tech Stack

| Layer | Tech |
|-------|------|
| Framework | React 18 |
| Build | Vite |
| Styling | Tailwind CSS |
| Icons | lucide-react |
| Database | Supabase (Postgres) |
| Auth | Supabase Auth |
| Hosting | Vercel |
| Package Manager | pnpm |

---

## URL Structure

```
/                     # Redirects to /clients
/clients              # All clients list
/clients/:client      # Client overview (the big picture: services and why, retainers, now, results)
/okr                  # Redirects to /clients: the SEO plan is reached from the client
/okr/templates        # Objective templates
/okr/:client          # SEO plan for a client (?period=<id> opens one period)
/sitemap              # Sitemap Tool home
/sitemap/:client      # Sitemap Tool for a client
/clients/:client/blueprint  # Blueprint
/clients/:client/journey    # Customer journey
/clients/:client/results    # Results
/paid-media/:client/:service, /social/:client, /email/:client   # Plans
/blueprint/library    # Blueprint library and starting points
/processes            # Retainers and processes (/processes/:key for one page)
/settings             # Settings: lists and wording
/admin/access         # Team access: who sees which features (admins only)
/clients/:client/snapshot  # Client snapshot: preview and links
/s/:token             # A client snapshot link (no login)
/hub                  # The client hub: a client's own login (separate Supabase project)
/clients/:client/support  # Support tab: client hub setup and preview (/hub works too)
/oauth/consent        # Allow Claude (or another app) to connect as you
/api/mcp              # The Claude connector (MCP server)
```

`:client` is the client's name as a slug (`/okr/amped-digital`), the same as the WordPress build; an id still resolves, so old links keep working (`lib/clientRoutes.js`, `hooks/useClientRoute.js`).

```
```

---

## Key Principles

1. **Clients are central** — Everything links back to clients
2. **Internal-first** — Built for the team, not client self-serve
3. **Dual views** — Apps can have internal vs client-facing modes
4. **Hours matter** — Many features relate to tracking billable time
5. **Less, but better** — Keep it simple but not stupid (Distl value!)
6. **Play the long game** — Build for sustainability, not just speed

---

## Current Status

- [x] SEO plan (formerly OKR Planner) — connected to Supabase, in step with the WordPress build
- [x] Security — Auth gate, RLS policies, security headers
- [x] Hub — removed; Clients is the home page and each client's Overview is the big picture
- [x] Sitemap Tool — Built (SEO Foundations sitemap, keyword clusters, reviews, WordPress export)
- [x] Team access — Jack is admin; per-person and Everyone switches for each feature, beta features start hidden
- [ ] Full authentication — Login works, needs polish

### Going full Vercel and Supabase (December 2026)

The WordPress build (`DistlDev/distl-app-wp`) is on the back burner and left as it is. Everything runs on Vercel and Supabase from here. Everything from the WordPress build has been moved across: the code (see "Moved across from the WordPress build" above) and the live data (migrations 026 to 028; WordPress-only rows merged in by id, Supabase winning where both had a row, uploads copied into Storage, and a full copy of every WordPress table kept in `wp_archive`). Roles are admin or member (migration 026). Supabase project `upnnzjdwygpwvahxzlya`, Vercel project `distl-apps`; Claude Code can reach both through their connectors.

---

*Last updated: December 2026*
