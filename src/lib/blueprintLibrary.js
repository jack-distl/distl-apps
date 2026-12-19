// The Blueprint's default library: everything Distl sells, as
// outcomes a client cares about, plus the starting points that pre-load a
// likely selection for an industry.
//
// This is the single source of truth. `pnpm build` runs
// scripts/export-blueprint-seed.mjs, which writes build/blueprint-library.json
// for the PHP seeder (Distl_Platform_Blueprint_Seed); mock mode and "reset to
// the library default" read it directly. Once seeded, the team edits the
// library in-app and boards keep their own copies, so editing this file later
// only changes fresh installs and the defaults offered in the app, unless the
// change is recorded in SEED_CHANGES with a bumped SEED_VERSION (and a
// DB_VERSION step that calls Distl_Platform_Blueprint_Seed::upgrade_statements).
//
// Voice: plain, candid, Australian English. No em dashes, no jargon, no
// dollar figures. If a marketing manager has to look up a word, rewrite it.
// The headline has to work cold: someone should picture it without the what
// or why ("A site that keeps getting better" fails; "Your website, looked
// after and improved every month" passes). Not everything is seen through a
// marketing lens: brand and web can win on credibility, pride and being
// recognised, not only on enquiries. One service can carry several framings
// (the websites do), so the team picks the one that fits the client.
// "What it includes" is read by the client: say what they get, not the
// scope of work (no rounds, warranties, allowances or package tiers).
// Inclusions live inside an item, never as their own card.
//
// Each entry is title, what, why and includes (the client's copy), the
// services, and an internal impact. Whether it is ongoing work or a project
// is derived from the services (elementKind in blueprint.js).

import { DOMAINS, elementKind } from './blueprint.js'

export const SEED_VERSION = 4

const ENTRIES = [
  // ─── Be Findable ─────────────────────────────────────────────
  {
    key: 'seo',
    domain: 'be_findable',
    service: 'seo',
    title: 'Show up when people search for what you sell',
    what: 'Ongoing work on your website and its content so Google ranks you for the searches that bring customers, not just your own name.',
    why: 'Most buying journeys start with a search. If a competitor owns those results they get the enquiry, and you never hear about it.',
    includes: 'A first month finding the searches worth winning and checking your site and content for problems, then a plan for each quarter or half-year: new and better pages, a monthly check of the site’s health, links from other reputable websites where they make sense, and a monthly report you can actually read.',
    impact: 'high',
  },
  {
    key: 'local',
    domain: 'be_findable',
    service: 'seo',
    title: 'Show up on Google Maps when people nearby search',
    what: 'Making your business the one that appears in the map results when someone nearby searches for what you do.',
    why: 'For a local business the map is the shortlist. Three names show, and if yours is not one of them you are not in the running.',
    includes: 'Your Google Business Profile set up and kept current, a plan for winning more reviews, your details listed the same way on the directories people use, a page for each area you serve, and regular posts and photos.',
    impact: 'high',
  },
  {
    key: 'geo',
    domain: 'be_findable',
    service: 'seo,ai_seo',
    title: 'Get recommended by ChatGPT and Google’s AI',
    what: 'Shaping your content so ChatGPT, Gemini and Google’s AI answers name your business when people ask them questions.',
    why: 'More people ask an AI before they ever click a link. If you are not in the answer, you are not in the conversation.',
    includes: 'A check of what AI tools say about you today, content written so they can quote it, code behind the scenes that tells them plainly who you are and what you do, mentions on the sites they trust, and tracking of where you are named.',
    impact: 'medium',
  },

  // ─── Be There When Intent Is High ────────────────────────────
  {
    key: 'google_ads',
    domain: 'be_there',
    service: 'google_ads',
    title: 'Capture the people searching right now',
    what: 'Paid search that puts you at the top of the results the moment someone is looking, with campaigns built on your numbers rather than guesswork.',
    why: 'Some people are ready to buy today. Ads get you in front of them now, while the organic work builds underneath.',
    includes: 'Ads on Google search, Google’s automated campaigns across YouTube, Maps and Gmail where they fit, product ads for online stores, ads that follow up people who have visited your site, tracking of the enquiries and sales the ads bring in, ad copy and advice on the pages people land on, and a goal each quarter with the numbers against it.',
    impact: 'high',
  },
  {
    key: 'paid_social',
    domain: 'be_there',
    service: 'paid_social',
    title: 'Reach likely customers before they search',
    what: 'Advertising on the social platforms your customers scroll, built to reach the right people and bring them back until they enquire.',
    why: 'Not everyone is searching yet. Paid social builds demand and keeps you in front of the people who have shown interest.',
    includes: 'A plan that reaches new people first and then turns their interest into enquiries, the right audiences, ads designed and tested, fresh ads every quarter, ads that follow up people who have shown interest, tracking of the enquiries and sales they bring in, and a goal each quarter.',
    impact: 'medium',
  },
  {
    key: 'programmatic',
    domain: 'be_there',
    service: 'programmatic',
    title: 'Be seen on thousands of websites and apps',
    what: 'Display, video and audio ads bought across thousands of websites and apps, targeted by audience rather than by site.',
    why: 'When you need broad reach beyond search and social, programmatic puts your brand in front of the right people wherever they are online.',
    includes: 'Who to reach and where, banner and video ads across websites and apps, controls that keep your ads off sites you would not want to be seen on, the ads made in every size those sites need, and reporting.',
    impact: 'medium',
  },
  {
    key: 'spotify',
    domain: 'be_there',
    service: 'spotify',
    title: 'Be heard on Spotify, between the songs and podcasts',
    what: 'Audio and video ads on Spotify, targeted by audience, location and listening habits.',
    why: 'Audio reaches people in moments no screen does, and it builds familiarity with your name over time.',
    includes: 'Who to reach, the ads themselves (made by us or from what you supply), when they run and for how long, and reporting.',
    impact: 'low',
  },
  {
    key: 'chatgpt_ads',
    domain: 'be_there',
    service: 'chatgpt_ads',
    title: 'Show up inside ChatGPT',
    what: 'Paid placements inside ChatGPT for the questions your customers ask it.',
    why: 'A growing share of research happens inside AI tools. Being there early is cheap while the space is quiet.',
    includes: 'A check first that it suits your business, then setting it up, running it and reporting on it.',
    impact: 'medium',
  },

  // ─── Be Known and Trusted ────────────────────────────────────
  {
    key: 'brand_strategy',
    domain: 'be_known',
    service: 'brand',
    title: 'Know exactly why customers should choose you',
    what: 'A briefing or a workshop that pins down who you are for, what makes you different and how you talk about it, starting with a short exercise on the looks you like and dislike, so your taste is captured rather than guessed at.',
    why: 'If you cannot say clearly why someone should choose you, nothing downstream has anything to stand on.',
    includes: 'Your challenges and opportunities, who your customers are, what your competitors are doing, what you stand for, your personality and how you sound, what makes you different, one clear sentence on why people should choose you, and six key messages.',
    impact: 'high',
  },
  {
    key: 'brand_identity',
    domain: 'be_known',
    service: 'brand',
    title: 'Look like the business you want to be',
    what: 'The visual identity: logo, colour, type and imagery style, designed from your strategy and refined with you until it is right.',
    why: 'If your identity reads a tier below where you want to compete, it undercuts your pricing and everything else you do.',
    includes: 'Two or three logo ideas to choose from, refined with you until it is right, your colours and fonts, a style for your photography, and your logo in every file format you will need.',
    impact: 'high',
  },
  {
    key: 'brand_theming',
    domain: 'be_known',
    service: 'brand',
    title: 'Recognisable at a glance, even without your logo',
    what: 'The supporting graphics, patterns, icons and layouts that sit around the logo, so everything you put out looks like you.',
    why: 'A logo on its own is not a brand. The shapes, patterns and graphics around it are what make a website, a sign and a social post look like the same business.',
    includes: 'Shapes, patterns and ways of setting type that carry your logo’s look into everything else, shown on three kinds of material your business uses, such as menus, signs or brochures, some made just for you.',
    impact: 'medium',
  },
  {
    key: 'design_support',
    domain: 'be_known',
    service: 'design',
    title: 'Everything you put out looks and sounds the part',
    what: 'A standing arrangement for the design, artwork and copy your business needs month to month.',
    why: 'Inconsistent, rushed collateral makes a good business look smaller than it is.',
    includes: 'Stationery and business cards, email signatures, capability statements, brochures and reports, presentation and proposal templates, signage, uniforms, packaging, social and email templates, and the copy that goes with them.',
    impact: 'medium',
  },
  {
    key: 'physical_brand',
    domain: 'be_known',
    service: 'design',
    title: 'Signs, vehicles and uniforms that match your brand',
    what: 'Your brand designed onto the things people see in person: signs, vehicle signwriting, uniforms, site boards and shopfronts.',
    why: 'For a lot of businesses the street is where people meet you first. A branded vehicle, a site sign or a shopfront that looks the part does the same job as a good website.',
    includes: 'Designs for your signs, vehicles, uniforms and anything else people see in person, drawn up at the sizes your printer or signwriter needs.',
    impact: 'medium',
  },
  {
    key: 'brand_book',
    domain: 'be_known',
    service: 'brand',
    title: 'A brand guide your team and suppliers can follow',
    what: 'The handbook for your brand: how the logo, colours, type and imagery are used, with real examples, so staff and suppliers get it right without asking.',
    why: 'A brand starts to drift the first time someone new designs a flyer. A guide keeps every piece consistent long after launch.',
    includes: 'How to use your logo, colours, fonts, images, icons, illustrations and photography, how it all looks in print and on screen, ready-made templates for business cards, social posts, web pages, ads, signs and email signatures, and clear do’s and don’ts.',
    impact: 'medium',
  },
  {
    key: 'photo_video',
    domain: 'be_known',
    service: 'photo_video',
    title: 'Photos and video that show the real business',
    what: 'Planned shoots of your people, places and work, art directed to your brand and delivered ready to use.',
    why: 'Stock images make a business look like everyone else. Real photos and video are the quickest way to show who you are.',
    includes: 'Planning each shoot and directing it on the day, the photo and video shoots themselves, a look that matches your brand, and edited photos and videos ready for your website, social and ads.',
    impact: 'medium',
  },

  // ─── Be Worth Choosing ───────────────────────────────────────
  // Five ways to frame a website; a board usually carries one. Industry
  // leading and shows off your work are the same modular build as turns
  // visitors into enquiries, with the design listed first.
  {
    key: 'leading_site',
    domain: 'be_worth_choosing',
    service: 'web',
    title: 'An industry-leading website',
    what: 'A website that looks and reads like the best in your industry, built on your brand and fast on any screen.',
    why: 'Before anyone calls, they look you up. If your site looks a step behind your competitors, people assume the business is too.',
    includes: 'A design built around your brand that works on phones, tablets and computers, your pages planned around what people look for, ready-made page sections you can mix and match, a plan for moving your old pages across so you keep the search rankings you have, a blog or news section, enquiry forms, visitor tracking in Google’s free tools, training so your team can update the site, and a month of fixes after launch.',
    impact: 'high',
  },
  {
    key: 'showcase_site',
    domain: 'be_worth_choosing',
    service: 'web',
    title: 'A website that shows off your work',
    what: 'A website built around your projects, spaces or products, with galleries and stories that let the work do the selling.',
    why: 'For a builder, a designer or a venue, the work is the proof. People want to see it before they pick up the phone.',
    includes: 'Galleries and project pages your team can add to, a design built around your brand that works on phones, tablets and computers, your pages planned around what people look for, a plan for moving your old pages across so you keep the search rankings you have, enquiry forms, visitor tracking in Google’s free tools, training so your team can update the site, and a month of fixes after launch.',
    impact: 'high',
  },
  {
    key: 'modular_site',
    domain: 'be_worth_choosing',
    service: 'web',
    title: 'A website that turns visitors into enquiries',
    what: 'A fast, professional site built from Distl’s own modular components, with the structure and content mapped to what people search for.',
    why: 'Your website is where interest becomes an enquiry. If it is slow, dated or hard to use, you lose people at the last step.',
    includes: 'Research into what people search for, used to plan your pages and how they fit together, a plan for moving your old pages across so you keep the search rankings you have, a design that works on phones, tablets and computers, ready-made page sections you can mix and match, a blog or news section, enquiry forms, visitor tracking in Google’s free tools, training so your team can update the site, and a month of fixes after launch.',
    impact: 'high',
  },
  {
    key: 'custom_site',
    domain: 'be_worth_choosing',
    service: 'web',
    title: 'A website built around how your business works',
    what: 'A bespoke design and build for businesses whose site has to do more: complex products, integrations, several audiences or regions.',
    why: 'When ready-made page designs would hold you back, a custom build is shaped around exactly what your customers need to do.',
    includes: 'Research into what people search for before design starts, a site designed from scratch around how your customers use it, custom page layouts and features, movement and animation where it helps, connections to the other systems you use, work to make it fast, moving your old site across and launching, training so your team can update it, and a month of fixes after launch.',
    impact: 'high',
  },
  {
    key: 'ecommerce',
    domain: 'be_worth_choosing',
    service: 'web',
    title: 'An online store that makes buying easy',
    what: 'A store built to sell: clear products, fast pages and an easy checkout.',
    why: 'Every extra step in the checkout costs sales. A well-built store removes friction from the first search to the receipt.',
    includes: 'Choosing the right platform, organising your products so they are easy to browse and filter, checkout and payments, shipping and GST set up, tracking of what sells, and launch.',
    impact: 'high',
  },
  {
    key: 'web_support',
    domain: 'be_worth_choosing',
    service: 'web',
    title: 'Your website, looked after and improved every month',
    what: 'Hosting, updates, security and backups, plus hours each month to make changes and add pages.',
    why: 'A website left alone slowly falls out of date. A little care each month keeps it fast, safe and current, and changes happen without starting a new project.',
    includes: 'Hosting sized to your site, WordPress kept up to date and secure, regular backups, and a block of hours each month for improvements and new pages as the business changes.',
    impact: 'medium',
  },
  {
    key: 'app_dev',
    domain: 'be_worth_choosing',
    service: 'web',
    title: 'An app, portal or online tool built for your business',
    what: 'A custom app or online tool, such as a client login, a booking system or a quote calculator, for the parts of your service a website alone cannot do.',
    why: 'Some businesses need customers or staff to do something, not just read something.',
    includes: 'Working out exactly what it needs to do, designing it around the people who will use it, building it, connecting it to your other systems, testing, launch and ongoing support.',
    impact: 'medium',
  },

  // ─── Be Remembered ───────────────────────────────────────────
  {
    key: 'organic_social',
    domain: 'be_remembered',
    service: 'organic_social',
    title: 'Be a familiar face in your customers’ social feeds',
    what: 'A social strategy and the ongoing posting, content and community management to carry it out.',
    why: 'People decide who to trust partly on whether you show up consistently where they already spend their time.',
    includes: 'A plan for what to post and why, the handful of topics you want to be known for, a goal for each platform, posts and short videos, photo and video shoots, replying to comments and messages, and a review every six months.',
    impact: 'medium',
  },
  {
    key: 'email',
    domain: 'be_remembered',
    service: 'email',
    title: 'Stay in front of the people you have already won',
    what: 'Automated flows and regular campaigns to the list you own, so past customers and warm leads keep hearing from you.',
    why: 'Your customer list is the one audience you do not have to pay to reach. Most businesses leave it idle.',
    includes: 'Your email platform set up, branded templates, automatic welcome and follow-up emails, a campaign each month, the right message for each group of people on your list, growing that list, and reporting.',
    impact: 'medium',
  },
  {
    key: 'content',
    domain: 'be_remembered',
    service: 'content',
    title: 'Articles, guides and videos people come back for',
    what: 'Articles, guides, video and photography, made to a plan, that feed your website, social and email at once.',
    why: 'Content is how you earn attention instead of buying all of it, and it compounds.',
    includes: 'A plan for what to make and why, a calendar of what goes out when, articles and guides, video and photography, and each piece reworked to suit your website, social and email.',
    impact: 'medium',
  },
]

/**
 * The library as the app and the seed use it. `kind` (ongoing or project) is
 * derived from the services, the same rule the board uses, so nobody sets it.
 */
export const LIBRARY = ENTRIES.map(({ key, domain, ...rest }) => ({ key, domain, kind: elementKind(rest), ...rest }))

/**
 * What changed in each seed version, for installs seeded with an earlier one.
 * `was` holds the copy the previous version shipped, per element and field:
 * the upgrade (Distl_Platform_Blueprint_Seed::upgrade_statements) replaces a
 * field only where the library row still holds that exact text, so anything
 * the team has edited in-app stays as they left it. `added` elements are
 * inserted once, unless a row with the same title already exists. Boards are
 * never touched; each keeps its own copy and can reset a card to the library.
 *
 * Version 2 used to record `recommend` and `examples` too; those columns are
 * gone (DB_VERSION 7), so only what, why and includes are recorded.
 * Version 3 is the plain-language rewrite of "What it includes" (and two
 * "What it is" lines) for the client.
 * Version 4 is the language pass: headlines anyone can picture, more ways to
 * frame a website, a brand item for the street. From version 4 `was` can
 * hold `title` too: the upgrade renames first, guarded on the old title, and
 * the same guarded pass runs once over board cards that still carry the
 * shipped wording (Distl_Platform_Blueprint_Seed::board_statements).
 */
export const SEED_CHANGES = {
  2: {
    added: ['brand_book', 'photo_video'],
    was: {
      seo: {
        includes: 'A search strategy built on your most profitable services, priority keywords, new and improved pages, technical health, internal linking, link building, and monthly numbers you can actually read.',
      },
      google_ads: {
        includes: 'Search campaigns, Shopping and Performance Max where they fit, remarketing, conversion tracking, ad copy and landing page advice, a quarterly goal and the numbers against it.',
      },
      paid_social: {
        includes: 'A campaign plan by funnel stage, audiences, creative and testing, remarketing, conversion tracking, a quarterly goal.',
      },
      brand_strategy: {
        what: 'A workshop and roadmap that pins down who you are for, what makes you different and how you talk about it.',
        includes: 'Brand challenges and opportunities, target market, competitor landscape, purpose, values, personality and tone of voice, point of difference, tagline, proposition statement and key messages.',
      },
      brand_identity: {
        what: 'The visual identity: logo, colour, type and imagery style, with the guide that keeps them consistent.',
        includes: 'Logo system, colour palette, typography, photography style, master logo files in every format, a style guide with real applications.',
      },
      brand_theming: {
        includes: 'Graphic devices and patterns, iconography, layout principles, templates for the touchpoints you use most.',
      },
      design_support: {
        includes: 'Collateral and signage, presentation and document templates, social and email templates, copywriting, print management, photography and video when needed.',
      },
      modular_site: {
        includes: 'SEO architecture and keyword mapping, responsive design, a content blocks library, blog or news, forms, analytics and Search Console set-up, training, 30 days of post-launch support.',
      },
      custom_site: {
        includes: 'UX and design from scratch, custom components and templates, integrations, performance work, migration and launch, training.',
      },
      web_support: {
        includes: 'Hosting and domains, updates and backups, uptime monitoring, conversion and UX improvements, new pages and features as the business changes.',
      },
    },
  },
  3: {
    added: [],
    was: {
      seo: {
        includes: 'Month one of keyword research, content and technical audits and a strategy; then a monthly technical audit, OKR tasks planned each quarter or half-year, link building on the higher tiers, and monthly reporting you can actually read.',
      },
      local: {
        includes: 'Google Business Profile set up and kept current, a reviews plan, local citations, location pages, regular posts and photos.',
      },
      geo: {
        includes: 'An AI visibility audit, content structured for AI answers, entity and schema work, authority signals, and tracking of where you are cited.',
      },
      google_ads: {
        includes: 'Search campaigns, Performance Max where it fits, Shopping for online stores, remarketing, conversion tracking, ad copy and landing page advice, a quarterly goal and the numbers against it.',
      },
      paid_social: {
        includes: 'A campaign plan by funnel stage, audiences, creative and testing, a minimum number of new creatives each quarter, remarketing, conversion tracking, a quarterly goal.',
      },
      programmatic: {
        includes: 'Audience strategy, display and video placements, brand safety settings, creative sizes, reporting.',
      },
      spotify: {
        includes: 'Audience targeting, creative production or your supplied assets, flighting, reporting.',
      },
      chatgpt_ads: {
        includes: 'A fit check first, then set-up, campaign management and reporting.',
      },
      brand_strategy: {
        what: 'A briefing or a workshop that pins down who you are for, what makes you different and how you talk about it, starting with a design continuum you fill in so your preferences are captured rather than guessed at.',
        includes: 'Challenges and opportunities, target audience, competitor landscape, purpose, values, personality, tone of voice, point of difference, a proposition statement and six key brand messages.',
      },
      brand_identity: {
        includes: 'Two or three logo concepts with up to three rounds of refinement, a colour palette and font suite, photography style, master logo files in every format.',
      },
      brand_theming: {
        includes: 'Graphic and typographic devices that extend the logo into a visual language, applied to mockups of three kinds of collateral suited to your industry, some made specifically for you.',
      },
      brand_book: {
        includes: 'Logos, colours, typography, imagery, icons and illustrations, graphic elements, photographic style, print and digital applications, templates for business cards, social, web, ads, signage and email signatures, with do’s and don’ts.',
      },
      photo_video: {
        includes: 'Shoot planning and art direction, photography and video shoots, a photography style that matches the brand, edited assets ready for web, social and ads.',
      },
      modular_site: {
        includes: 'SEO Foundations (keyword research, sitemap and information architecture, a migration plan with mapped redirects), responsive design, a content blocks library, blog or news, forms, analytics and Search Console set-up, CMS training, a 30-day warranty.',
      },
      custom_site: {
        includes: 'SEO Foundations before design starts, UX and design from scratch, custom components and templates, an animation allowance, integrations, performance work, migration and launch, CMS training, a 30-day warranty.',
      },
      ecommerce: {
        includes: 'Platform choice, product structure and filtering, checkout and payments, shipping and tax set-up, tracking, launch.',
      },
      web_support: {
        includes: 'Hosting sized to your site, WordPress maintenance (Essentials or Advanced), updates and backups, a block of support hours for improvements and new pages as the business changes.',
      },
      app_dev: {
        includes: 'Scoping, UX, build, integrations, testing, launch and support.',
      },
      organic_social: {
        includes: 'Strategy and content pillars, channel goals, posts and reels, photo and video shoots, community management, a review every six months.',
      },
      email: {
        includes: 'Platform set-up, templates, welcome and follow-up flows, monthly campaigns, segmentation, list growth, reporting.',
      },
      content: {
        what: 'A content engine that feeds search, social and email at once: articles, guides, video and photography with a plan behind them.',
        includes: 'Content strategy, an editorial calendar, articles and guides, video and photography, repurposing across channels.',
      },
    },
  },
  4: {
    added: ['leading_site', 'showcase_site', 'physical_brand'],
    was: {
      local: { title: 'Own your local map' },
      geo: { title: 'Be the answer in AI search' },
      paid_social: { title: 'Reach the right people before they search' },
      programmatic: { title: 'Be seen at scale across the web' },
      spotify: { title: 'Be heard where people listen' },
      brand_theming: {
        title: 'A visual world that carries across everything',
        why: 'A logo on its own is not a brand. Theming is what makes a website, a sign and a social post recognisably the same business.',
      },
      brand_book: { title: 'One guide everyone works from' },
      modular_site: { title: 'A website that wins the enquiry' },
      custom_site: {
        why: 'When a modular site would hold you back, a custom build gives you the experience and performance to lead your category.',
      },
      web_support: {
        title: 'A site that keeps getting better',
        what: 'Hosting, care and a standing block of hours to keep improving the site after launch.',
        why: 'A website is never finished. Small monthly improvements, backed by data, keep it converting and secure.',
      },
      app_dev: {
        title: 'A tool or app where your service needs one',
        what: 'A custom web or mobile app, portal or tool for the parts of your service a website alone cannot deliver.',
      },
      organic_social: { title: 'Show up consistently where your audience already is' },
      content: { title: 'Content people come back for' },
    },
  },
}

export const LIBRARY_KEYS = LIBRARY.map(e => e.key)
export const libraryByKey = key => LIBRARY.find(e => e.key === key) || null

/**
 * Starting points: a likely selection for an industry, in board order, with
 * the status we would usually expect on day one (everything grey, nothing
 * flagged, until the team has looked). Always tailored afterwards.
 */
export const STARTING_POINTS = [
  {
    key: 'builder',
    name: 'Builder / construction',
    description: 'Custom home builders, trades and construction businesses.',
    elements: ['seo', 'local', 'google_ads', 'paid_social', 'brand_strategy', 'brand_identity', 'physical_brand', 'showcase_site', 'web_support', 'organic_social', 'content', 'email'],
  },
  {
    key: 'professional_services',
    name: 'Law firm / professional services',
    description: 'Law firms, accountants, consultants and other considered-purchase services.',
    elements: ['seo', 'local', 'geo', 'google_ads', 'brand_strategy', 'brand_identity', 'leading_site', 'web_support', 'content', 'email'],
  },
  {
    key: 'hospitality',
    name: 'Hospitality / venue',
    description: 'Restaurants, cafes, bars, venues and attractions.',
    elements: ['local', 'seo', 'paid_social', 'brand_strategy', 'brand_identity', 'brand_theming', 'showcase_site', 'organic_social', 'content', 'email'],
  },
  {
    key: 'ecommerce',
    name: 'Ecommerce / online retail',
    description: 'Online stores and product brands.',
    elements: ['seo', 'geo', 'google_ads', 'paid_social', 'brand_identity', 'ecommerce', 'web_support', 'organic_social', 'content', 'email'],
  },
]

/** What scripts/export-blueprint-seed.mjs writes to build/blueprint-library.json. */
export function blueprintSeed() {
  return {
    version: SEED_VERSION,
    changes: SEED_CHANGES,
    domains: DOMAINS.map(d => ({ id: d.id, name: d.name, line: d.line })),
    elements: LIBRARY.map(e => ({ ...e, tags: e.tags || [] })),
    templates: STARTING_POINTS.map(t => ({
      key: t.key,
      name: t.name,
      description: t.description,
      elements: t.elements.map(ref => (typeof ref === 'string' ? { key: ref, status: 'grey', next_up: false } : { status: 'grey', next_up: false, ...ref })),
    })),
  }
}
