// Retainers and processes: how Distl prices and runs each retainer service,
// how the account manager takes a client through it, and the standard
// client emails that go with it. One page per service plus a General page
// for what goes across every service.
//
// This file is the shipped content. It was brought across from Monday in
// December 2026: the "<Service> - Retainer Pricing & Workflow" docs and
// Andy's client roadmap and off-boarding boards (Marketing workspace).
// Admins can edit any section in the app; an edited page is saved whole in
// process_pages (migration 029) and laid over the shipped one by its key,
// so a Reset brings this text back.
//
// Emails can say [Business name]: the app fills it from the client
// (fillEmail). They end on [Signature], and opens the email as a
// draft (mailtoHref) or copies it.
//
// Section bodies are a small Markdown subset (lib/miniMarkdown.js):
// ## and ### headings, paragraphs, - bullets, 1. steps, **bold**,
// [links](https://…) and | pipe | tables |. A section with `email: true` is
// a client email: it shows with a Copy button.
//
// The SEO numbers come from lib/constants.js, the same ones the SEO plan's
// hours maths uses, so the two can't drift apart.

import {
  HOURLY_RATE, DEFAULT_ADHOC_PERCENT, DEFAULT_OFFSITE_ALLOWANCE, DEFAULT_ACCOUNT_MANAGEMENT_PERCENT,
} from './constants.js'

const MONDAY = 'https://distl.monday.com'
export const SOURCES = {
  seoPricing: `${MONDAY}/docs/7311281525`,
  googleAdsPricing: `${MONDAY}/docs/7329797308`,
  paidSocialPricing: `${MONDAY}/docs/6685226884`,
  organicSocialPricing: `${MONDAY}/docs/7312242837`,
  emailPricing: `${MONDAY}/docs/18392816724`,
  seoRoadmap: `${MONDAY}/boards/9229757498`,
  googleAdsRoadmap: `${MONDAY}/boards/9229621589`,
  paidSocialRoadmap: `${MONDAY}/boards/9229746089`,
  offboarding: `${MONDAY}/boards/8883654592`,
  newClientRoadmap: `${MONDAY}/docs/8581275575`,
  healthCheck: `${MONDAY}/boards/208440216`,
  campaignPlanCanva: 'https://www.canva.com/design/DAGgFgwoCOE/vIXGTRjFuhmB2ZkO5qlYzw/view?mode=preview',
  paidMediaBoardTemplate: `${MONDAY}/template_center/template/11335249`,
  edmClientsBoard: `${MONDAY}/boards/9692672105`,
}

// Steps every new retainer client goes through before the service's own set-up.
const ONBOARDING_STEPS = `### Before the inception meeting
1. Dave sends the client and service details to the AM, with a handover meeting if needed.
2. Dave sends the welcome email introducing the AM.
3. AM calls the client to introduce themselves and says the inception meeting email is on its way.
4. AM tailors the inception meeting document to the client, adding or removing questions.
5. AM sends the inception meeting email with the document attached.
6. If the client has paid or organic media too, attach that briefing template as well.
7. AM catches up with Andy beforehand to run through the meeting format.

### At the inception meeting
1. The AM runs it.
2. Go through the pre-filled document, opening up the conversation so the client answers each question.
3. Take notes on anything extra the client shares.
4. Set expectations and outline how Distl works.

### After the inception meeting
1. Finalise the inception document with the notes from the meeting.
2. Send the client the finalised document and next steps (the email for their service is on its page).

### Setting the client up internally
1. Set the client up in WFM with a recurring job.
2. Tell Karen a new client has started so retainer invoicing gets set up (email below).
3. Let the client know invoices go out on the 1st of each month and confirm where to send them.
4. Set up the client's folders on the server from _FOLDER TEMPLATES.
5. Add the client to your [DM Client Health Check](${SOURCES.healthCheck}) board.
6. Then follow the set-up on the service's own page.`

const COMMUNICATION = `Stay personable, present and proactive.

- Warm, regular communication that shows we're paying attention.
- Monthly check-in calls at a minimum.
- A quarterly meeting at a minimum, in person or on Teams depending on the client. Push for in person where you can, and offer to go to them. It's a small gesture that shows we're invested.
- Informal "just checking in" emails with something useful: an algorithm update, industry news, or a recent Distl blog that fits the services they're on.
- Emails celebrating small wins, like a ranking win, a better cost per conversion or more leads. It shows we're invested in their success.`

const OFFBOARDING = `### Notification and assessment (AM)
1. Get the formal notice from the client, by email, call or meeting.
2. Meet the client to talk through why they're leaving, get feedback and agree next steps.
3. Confirm the off-boarding timeline. Some clients have a 30 day notice period, check with Ryan or Dave.
4. Write down the reasons for leaving and any specific feedback.
5. Tell Ryan which retainer or service is cancelling and set up a meeting to discuss.
6. Tell the specialists about the decision and the timeline.
7. Set expectations for final deliverables, what keeps running during the notice period and the handover.
8. Give the client a timeline for account access transfer, content handover and any reporting still to come.

### Handover, paid media
1. Confirm whether campaigns are pausing or just our work on them, and from what date.
2. AM, with the specialist, moves all ad account access (Google Ads, Meta and so on) to the client.
3. AM gives a short campaign overview: what's running, the objective, the targeting and the current spend.
4. Specialist or AM prepares any last monthly or quarterly report.

### Handover, SEO
1. AM, with the specialist, moves GA4 access to the client.
2. Wrap up or hand over any SEO tasks in progress, including keyword performance, rankings and site audits.
3. Specialist or AM prepares any last monthly or quarterly report.

### Account access
1. Make sure every account is transferred or the client has access: Google Ads, Meta, GA4.
2. Check the client has every login or admin access they need.
3. Remove our access to anything only the Distl team used.

### Invoicing
1. Tell Karen the client has cancelled and from what date to stop retainer invoices.
2. Make sure the final month's retainer is invoiced.
3. Make sure every invoice issued so far is paid.
4. Update the DM Client Health Check board.

### Remove the client from our tools
1. Delete the recurring WFM job.
2. Move the client from active to cancelled on the specialist Monday boards.
3. Remove them from AgencyAnalytics, SE Ranking or Rank Tracker, and Vista Social where they're set up.`

// Steps for a client who's already with us and starts another service.
const ADDING_SERVICE = `1. Confirm the new service, its tier and start date with the client in writing.
2. Add the retainer in Edit client so the hours and the Overview are right.
3. Tell Karen the retainer is changing and from when.
4. Update the recurring WFM job.
5. Update the client on the DM Client Health Check board.
6. Send the client the briefing template for the service, or book an inception meeting for it.
7. Brief the specialist, then follow the set-up on the service's page.`

// How every retainer turns into hours, and how we check them (Jack, December 2026).
const HOURS_GENERAL = `We turn every monthly retainer into hours at $${HOURLY_RATE} an hour. The hours are an estimated plan for the month, so the team knows roughly how much time the client has. They are not a limit where work stops.

### SEO
The SEO retainer is turned straight into hours, and the hours are split **60% to the specialist and 40% to the AM**.

[split] Specialist 60 | AM 40

For example, a $1,800 SEO retainer is 10 hours: 6 hours for the specialist and 4 hours for the AM.

The SEO plan then works back from those hours to plan the quarter's tasks, after holding back the buffers below.

### Google Ads, paid social and organic social
The management fee is the retainer plus 10% of the planned media spend (Google Ads and paid social only, organic social has no media spend). The hours are split **70% to the specialist and 30% to the AM**.

[split] Specialist 70 | AM 30

For example, a Google Ads client on a $1,500 retainer with $3,000 of planned media spend pays $1,500 plus $300, so a $1,800 management fee. That's 10 hours: 7 hours for the specialist and 3 hours for the AM.

### Email
All of the email retainer's hours go to the AM, because the AM plans, builds and sends the campaigns.

[split] AM 100`

const WFM_CHECK = `WorkflowMax is the source of truth for whether a client's retainer is right. The hours above are the plan, and the time logged in WorkflowMax is what actually happened.

1. Our internal reporting tracks each client's planned hours against the hours logged in WorkflowMax, as a rolling average over the last three months. One busy month on its own doesn't mean anything.
2. If a client is significantly over on that rolling average, the marketing team lead talks to the AM about it.
3. The AM can raise it with the marketing team lead at any time, whenever they feel the retainer is wrong or something needs changing. They don't need to bring numbers or wait for the internal reporting.`

// The SEO plan's buffers: a starting point, not a rule.
const BUFFERS = `### SEO buffers are a baseline
Before the SEO plan's tasks are planned, the SEO plan holds some of the retainer back. Every plan starts on the defaults (offsite ${DEFAULT_OFFSITE_ALLOWANCE}% of the dollars, ad hoc ${DEFAULT_ADHOC_PERCENT}% of the hours and account management ${DEFAULT_ACCOUNT_MANAGEMENT_PERCENT}% of the hours), then the AM pushes them up or down as the client needs:

- **Ad hoc goes up** when the client keeps going over their hours with extra requests.
- **Offsite goes up** when the client has signed off on spending more on backlinks or PR.
- **Account management goes up** when the account takes more of the AM's time that isn't tied to a task, for example a client who needs more managing, or a lot of extra admin.
- Bring them back down when things settle. The internal reporting on WorkflowMax hours, below, is how you know.`

// The monthly and quarterly reporting emails, written from the shape of
// Jack's own reporting emails (December 2026), with every client detail
// taken out. `tracking` and `next` are the prompts for one service.
function monthlyEmail({ service, tracking, did, next }) {
  return `Hi [Contact name],

Attached is your [Month] reporting. [One or two sentences on how the month went against the goal, with the number and what it's compared to. If it's off target, say what that means for the quarter, because we're judged on the quarter rather than a single month.]

The only thing I need from you this month is [the one thing we need, or say there's nothing].

**How it's tracking${service ? `: ${service}` : ''}**
${tracking.map(t => `- ${t}`).join('\n')}

**What we did**
${did.map(t => `- ${t}`).join('\n')}

**What's next**
${next.map(t => `- ${t}`).join('\n')}

**What I need from you**
[The decision, approval or information we need from them, and by when.]

Happy to run you through any of it on a quick call if that's easier.

[Signature]`
}

function quarterlyEmail({ service, did, tracking, next }) {
  return `Hi [Contact name],

Attached is your report for [Months covered], which wraps up our quarter together. Full figures are in the report, so here's the short version.

[Two or three sentences: did we hit the quarter's goal, the biggest win, and the one thing that held us back and what we're doing about it.]

**${service || '[Service, for example SEO]'}**

What we did this quarter:
${did.map(t => `- ${t}`).join('\n')}

How it's tracking:
${tracking.map(t => `- ${t}`).join('\n')}

Next quarter:
${next.map(t => `- ${t}`).join('\n')}
${service ? '' : '\n[Repeat the three parts above for each service they are on.]\n'}
**What I need from you**
[The sign-offs, reviews or decisions that would hold up next quarter, and by when.]

Happy to run you through any of it on a quick call if that's easier.

[Signature]`
}

// After we've met to run through the quarter: a summary of where we landed
// and what we agreed, not everything we did (the report has that).
function quarterlyFollowUpEmail({ service, next }) {
  return `Hi [Contact name],

Thanks for your time [today / on Day]. Attached is the report for [Months covered] that we ran through, so you've got it on hand.

**Where we landed**
[Two or three sentences on the quarter as we talked it through: the result against the goal, and what you thought of it.]

**What we agreed for next quarter${service ? `: ${service}` : ''}**
${next.map(t => `- ${t}`).join('\n')}
${service ? '' : '- [One line per service they are on.]\n'}
**What I need from you**
[What came out of the meeting for them to do, and by when. Or say there's nothing.]

[Signature]`
}

// About two weeks before the quarter ends: a check-in before we plan the next one.
const CHECKIN_EMAIL = `Hi [Contact name],

We're about two weeks out from the end of our quarter together, so it's a good time to check in.

How's everything going on your end? Has anything changed in the business, like new products or services, a busy or quiet patch coming up, or something you'd like us to focus on next quarter?

[One or two lines on how the quarter is tracking so far, so they have some context.]

I'd love to catch up before we plan next quarter. Are you free on [Day and date] or [Day and date]? Happy to come to you, or jump on a call if that's easier.

[Signature]`

const MONTHLY_NOTE = 'Send with the AgencyAnalytics report attached. Lead with the outcome, keep to the few things that matter, and put every number next to what it is compared to (the target, or last month). A client on several services gets one email with a heading per service.'
const CHECKIN_NOTE = 'Send about two weeks before the end of the quarter, to see how they are going and book the quarterly catch-up before next quarter is planned.'
const QUARTERLY_ALONE_NOTE = 'Send with the quarterly report attached when you are not meeting up to go through it (for example Tier 1). It covers what we did against the quarter\'s objectives and sets up next quarter. A client on several services gets one email covering all of them.'
const QUARTERLY_MET_NOTE = 'Send after the quarterly meeting, with the report attached. You have already been through the detail together, so keep it to the overarching picture: where the quarter landed and what you agreed for next quarter.'

/** A service's reporting emails: monthly, the check-in before the quarter ends, and the quarterly report (sent on its own, or after a meeting). */
function reportEmails(service, m, q) {
  const quarterSubject = '[Business name] - [Months covered] Digital Marketing Report'
  const alone = { label: 'Sending it on its own', subject: quarterSubject, note: QUARTERLY_ALONE_NOTE, body: quarterlyEmail({ service, ...q }) }
  return [
    s('email-monthly', 'Monthly reporting email', monthlyEmail({ service, ...m }), { email: true, subject: '[Business name] - [Month] Digital Marketing Report', note: MONTHLY_NOTE }),
    s('email-checkin', 'Quarter check-in email', CHECKIN_EMAIL, { email: true, subject: '[Business name] - quarterly check-in', note: CHECKIN_NOTE }),
    s('email-quarterly', 'Quarterly reporting email', alone.body, {
      email: true, subject: alone.subject, note: alone.note,
      variants: [alone, { label: 'After meeting up', subject: quarterSubject, note: QUARTERLY_MET_NOTE, body: quarterlyFollowUpEmail({ service, ...q }) }],
    }),
  ]
}

/** One section. `email` marks a client email (Copy and Open as a draft), with its `subject` and a `note` for the sender that isn't copied. */
const s = (id, title, body, extra = {}) => ({ id, title, body, ...extra })

export const PROCESS_PAGES = [
  {
    key: 'general',
    title: 'Every client',
    summary: 'How a retainer client starts, how we keep in touch, and how they leave.',
    sources: [
      ['New Client Roadmap', SOURCES.newClientRoadmap],
      ['Client Off-Boarding Process', SOURCES.offboarding],
    ],
    sections: [
      s('rate', 'The basics', `- We work out every retainer at **$${HOURLY_RATE} an hour**. This rate is for our own planning and never goes to the client.
- Every service has three tiers. A tier gives the starting direction for the hours, how often we report and how we report. It's where the plan starts, and the plan is adjusted to suit the client.
- Each tier sets what's expected of the specialist for reporting, for example their comments on a monthly KPI report, and that stays the same however big the client is. The AM can do more or less reporting around it to suit the client, for example a meeting instead of an emailed report for a client on several services with a large total retainer.`),
      s('quarterly', 'Working in quarters', `All of our retainers and processes are designed around quarters. Each quarter we set the objectives or targets, do the work, report on how it went and plan the next quarter. Strategy normally changes at the end of a quarter, not part way through.

You can change this when a different rhythm suits the client better, for example a six month SEO block, or changing course mid-quarter when the client's focus changes in a big way.`),
      s('hours', 'How the hours are worked out', `${HOURS_GENERAL}

${BUFFERS}`),
      s('wfm-check', 'Checking the hours in WorkflowMax', WFM_CHECK),
      s('onboarding', 'New client onboarding', ONBOARDING_STEPS),
      s('inception-email', 'Inception meeting email', `Hi [Contact name],

It's great to e-meet you!

We're excited about the opportunity to work with you and your team. Are you available on [Day and date] or [Day and date] for our first inception meeting?

During this meeting, we'll take the time to understand [Business name] better. We'll ask a few questions that will help us learn what makes your business unique, as well as the market you operate in. To help guide our conversation, I've attached a document that outlines the topics we'll cover. It would be great if you could review the document and complete any sections where applicable, then send it back to us before the meeting.

The document also includes a list of items we'll need access to, such as logins to your website, Google Analytics, Google Tag Manager, etc. For any Google properties, please ensure that our email address, digital@distl.com.au, is granted access. If you're unsure about any of the items listed, feel free to reach out, and we can walk you through it during the meeting.

I'm looking forward to our meeting. If you have any questions in the meantime, don't hesitate to give me a call.

[Signature]`, { email: true, subject: 'Inception meeting with Distl' }),
      s('karen-email', 'New client email to Karen', `Hi Karen,

I have started on a new client this month: [Business name].

Can you please invoice them for their digital marketing retainer from [1st of the month].

The invoice number is INV-[number].

The contact details are:

Name:
Email:

Thank you.

[Signature]`, { email: true, subject: 'New retainer client: [Business name]', note: "When a client starts on a monthly retainer, Karen sets them up to be invoiced in Xero. Once the recurring job is set up in WFM, move the first month's invoice to Xero: click New final client invoice, approve it and note the invoice number." }),
      s('adding-service', 'Adding a service to a client', ADDING_SERVICE),
      s('communication', 'Keeping in touch', COMMUNICATION),
      s('offboarding', 'When a client leaves', OFFBOARDING),
    ...reportEmails(null,
      { tracking: ['[The result that matters most, with the number and what it is compared to.]', '[The next result, and why it moved.]', '[Anything that looks odd in the report, explained before they ask.]'],
        did: ['[The work finished this month, and what it changed.]'],
        next: ['[What we are doing next month, and why.]'] },
      { did: ['[The objectives or tasks finished, and what each one changed.]'],
        tracking: ['[The headline result against the quarter\'s target, compared with last quarter.]', '[What did the heavy lifting: the pages, campaigns or posts.]'],
        next: ['[The objectives for next quarter, and when each will land.]'] }),
    ],
  },
  {
    key: 'seo',
    title: 'SEO',
    summary: 'The SEO retainer: tiers, hours, the quarterly OKR rhythm and reporting.',
    services: ['seo'],
    sources: [
      ['SEO - Retainer Pricing & Workflow', SOURCES.seoPricing],
      ['New SEO Client Roadmap', SOURCES.seoRoadmap],
    ],
    sections: [
      s('tiers', 'Tiers', `| | Tier 1 | Tier 2 | Tier 3 |
| --- | --- | --- | --- |
| Retainer | From $2,000 a month | From $4,000 a month | From $8,000 a month |
| Specialist hours | About 6 to 8 a month | About 12 to 16 a month | About 24 to 32 a month |
| AM hours | About 4 a month | About 8 a month | About 16 a month |
| Keyword clusters | 1 | 2 | 3 or more |
| Backlink allowance | No | Yes | Yes |
| Keyword research and strategy | Annually | Annually | As requested, at least annually |
| OKR tasks set | Twice a year | Quarterly | Quarterly |
| Automated tech audit | Monthly | Monthly | Monthly |
| Monthly reporting | Automated KPI report | Automated KPI report with specialist recommendations | In person meeting with specialist recommendations |
| Quarterly reporting | Automated KPI report with AM recommendations | In person meeting with specialist recommendations | In person meeting with specialist recommendations |`),
      s('hours', 'How the hours are worked out', `We turn the SEO retainer into hours at $${HOURLY_RATE} an hour, and split them **60% to the specialist and 40% to the AM**.

[split] Specialist 60 | AM 40

For example, a $1,800 retainer is 10 hours: 6 for the specialist and 4 for the AM. The hours are an estimated plan, not a limit where work stops.

The SEO plan does this maths for each period:

- **Offsite ${DEFAULT_OFFSITE_ALLOWANCE}%** comes off the dollars first, for offsite work like link building.
- The rest is turned into hours.
- **Ad hoc ${DEFAULT_ADHOC_PERCENT}%** of the hours is held back for requests nobody planned for.
- **Account management ${DEFAULT_ACCOUNT_MANAGEMENT_PERCENT}%** of the hours is set aside for running the account.
- The hours left are planned as the quarter's tasks.
- A period can use a different retainer from the client's usual one.

${BUFFERS}

WorkflowMax is the source of truth, and our internal reporting tracks the rolling three-month average of logged hours against the plan. The full check is on Every client.`),
      s('who-for', 'Who each tier suits', `**Tier 1.** Brands that want to hold their rankings and aren't in a competitive industry. Short customer decision windows. A single range of products or services.

**Tier 2.** Brands that want to lead their industry on website UX and content, or aim for top rankings, outside a competitive industry.

**Tier 3.** The same, in a competitive industry. Not a fit for brands without a marketing manager who can check website copy, or without an SEO capable CMS.`),
      s('setup', 'Set-up', `Month one is keyword research, a content audit, a tech audit and the strategy presentation: the current and ideal sitemap, the content audit, and the tech audit findings with an action plan.

1. Inception meeting, then email the client the finalised inception document and next steps (below).
2. Brief the SEO specialist on the client, going through the inception document.
3. AM and specialist build the first OKR strategy from the SEO Foundations framework.
4. Set the plan up in the SEO plan here.
5. Email the OKR strategy to the client with what OKRs are (below).
6. Offer a meeting to present the OKRs and talk through the tasks. Not every client wants one, but always ask.
7. Once the OKRs are approved, push the tasks to the SEO board and schedule them with yourself and the specialist.
8. Send the keyword research email with the keyword research.
9. Send the tech audit email with the tech audit attached.`),
      s('ongoing', 'Every quarter', `1. Update the client as foundation tasks are finished through the quarter. A short wrap-up as each OKR task is done works well.
2. Monthly SEO report on organic traffic and keyword movement.
3. Near the end of the quarter, meet the specialist to confirm every OKR task is done and set next quarter's OKRs.
4. Quarterly reporting meeting: the OKR tasks completed, organic performance, and the OKRs for next quarter.`),
      s('reporting', 'What goes in the reports', `**Monthly.** Ranking changes for the current keyword focus. Search performance for the current OKR focus, branded and non-branded. Organic traffic. On-site metrics for the current OKR focus.

**Annually, as well.** Updated keyword research, and any strategy changes to match the client's objectives.`),
      s('email-after-inception', 'After the inception meeting', `Hi [Contact name],

Thanks again for your time on [Meeting date]. It was great to meet you and get things underway!

Please find attached the finalised inception meeting document, with added notes from our discussion.

Next, we'll be drafting your SEO OKR strategy for our first quarter together [Dates]. As mentioned, we use the OKR (Objectives and Key Results) framework to guide our approach. This involves setting clear, measurable goals aligned with your broader business objectives. Each quarter, we focus on delivering specific outcomes, report on progress, and use insights to shape the strategy for the next quarter.

In the first quarter, we'll focus on foundational tasks to support long-term growth. While we typically start with three core objectives, the strategy remains flexible and may evolve based on findings from keyword research, competitor reviews, and the technical audit.

We'll have your first OKR strategy ready for review by [Date]. In the meantime, feel free to reach out with any questions.

[Signature]`, { email: true, subject: '[Business name]: inception meeting notes and next steps' }),
      s('email-okrs', 'What are OKRs (with the first strategy)', `Hi [Contact name],

Please find your first OKR strategy below for review.

At Distl, we follow the OKR (Objective and Key Results) framework to guide our strategy. This approach starts with setting clear objectives based on an overarching business goal, which we break down into specific, measurable key results. Over the course of each quarter, we focus on achieving these key results in order to meet the overall objective. At the end of each quarter, I'll report on our progress, and using the insights gained, we'll plan for the next quarter.

We establish a range of tasks at the beginning to lay a strong foundation for future growth. While we start with three core objectives, our strategies are flexible and adaptable. As we progress, additional tasks often emerge based on insights from keyword research, competitor analysis and the technical on-site audit. I'll keep you informed of any updates or changes as we move forward.

[Signature]`, { email: true, subject: '[Business name]: your first quarter of SEO' }),
      s('email-kwr', 'Keyword research', `Hi [Contact name],

When it comes to keyword research, we follow a detailed and strategic process to ensure we're targeting terms that will bring in high-intent, relevant traffic. Our approach involves:

- Competitor analysis: we review what keywords your competitors are ranking for to identify opportunities and gaps.
- Current keyword performance: we evaluate how your existing keywords are performing, and where we can make optimisations.
- Search intent alignment: we prioritise keywords that demonstrate clear user intent, meaning users are more likely to take meaningful action (e.g. enquire, purchase, engage).

You may have noticed that some of the keywords we're currently targeting also include geographic modifiers like "WA" or "Perth." This is an intentional strategy to improve targeting and align with users who are more likely to convert because they are searching for local products or services.

Please review the attached keyword research and let us know if there are any terms you feel aren't relevant to your business or goals, or if there are specific keywords you'd particularly like to focus on ranking for.

If there are any additional terms you'd like us to explore, we're happy to run search volume checks and assess their potential. Just send them through!

Thank you.

[Signature]`, { email: true, subject: '[Business name]: keyword research', note: 'Send when the keyword research is ready. Tailor it to the client and what the research found.' }),
    ...reportEmails('SEO',
      { tracking: ['[Organic clicks or traffic this month, against last month and the same month last year.]', '[The rankings that moved for this quarter\'s keyword focus, and where they sit now.]', '[The page or section doing the heavy lifting.]'],
        did: ['[The OKR tasks finished this month, and what each one changed.]'],
        next: ['[The OKR tasks coming up next month.]'] },
      { did: ['[The OKR tasks finished this quarter, against the objectives we set.]'],
        tracking: ['[Organic clicks and impressions for the quarter, against last quarter.]', '[The pages and keywords that moved most, with their positions.]'],
        next: ['[Next quarter\'s OKRs, and when each will land.]'] }),
    ],
  },
  {
    key: 'google_ads',
    title: 'Google Ads',
    summary: 'The Google Ads retainer: tiers, set-up, weekly optimisation and reporting.',
    services: ['google_ads'],
    sources: [
      ['Google Ads - Retainer Pricing & Workflow', SOURCES.googleAdsPricing],
      ['New Google Ads Client Roadmap', SOURCES.googleAdsRoadmap],
    ],
    sections: [
      s('tiers', 'Tiers', `Month one is charged without media spend and treated as strategy and set-up.

| | Tier 1 | Tier 2 | Tier 3 |
| --- | --- | --- | --- |
| Retainer | From $1,000 a month plus 10% of media spend | From $2,500 a month plus 10% of media spend | From $4,000 a month plus 10% of media spend ($10k cap) |
| Specialist hours | 4 a month | 8 to 10 a month | 12 or more a month |
| AM hours | 2 a month | 2 to 4 a month | 4 to 8 a month |
| Recommended ad spend | $2,000 to $10,000 a month | $5,000 to $50,000 a month | $10,000 to $50,000+ a month |
| Inclusions | Up to 4 of the list below | Everything on the list below | Everything, every add-on included |
| Set-up add-ons | Charged as needed | All account set-ups included | Everything included |
| Conversion goal set | Quarterly | Quarterly | Monthly |

**Inclusions:** A/B split testing (keywords, assets, bids, landing pages), conversion rate optimisation, extra responsive ads and assets, extra reporting, click fraud prevention, Google beta products, display banners, YouTube ad scripts, videography.

**Set-up add-ons:** complex tracking, GA4, Tag Manager, Merchant Centre, YouTube, DV360, CM360 and Microsoft Advertising accounts, product feed management, CRM or Zapier linking.`),
      s('hours', 'How the hours are worked out', `The management fee is the retainer plus 10% of the planned media spend. We turn it into hours at $${HOURLY_RATE} an hour and split them **70% to the specialist and 30% to the AM**.

[split] Specialist 70 | AM 30

For example, a $1,500 retainer with $3,000 of planned media spend is a $1,800 management fee, so 10 hours: 7 for the specialist and 3 for the AM.

The hours are an estimated plan, not a limit where work stops. The plan holds back ad hoc ${DEFAULT_ADHOC_PERCENT}% and account management ${DEFAULT_ACCOUNT_MANAGEMENT_PERCENT}% as a baseline the AM can push up or down. WorkflowMax is the source of truth, and our internal reporting tracks the rolling three-month average of logged hours against the plan. The full check is on Every client.`),
      s('who-for', 'Who each tier suits', `**Tier 1.** Local targeting only. One objective or campaign type. Short decision windows. One range of products or services. Not a fit for monthly one-off promotions (ads get switched on and off before they've learned), products that each need their own messaging, or targeting interstate or overseas.

**Tier 2.** Several objectives or campaign types, several regions interstate, long decision windows, or several product types.

**Tier 3.** Big accounts that take more time to manage, interstate or overseas targeting, products that each need their own messaging and creative, and a steady flow of media to nurture customers.`),
      s('setup', 'Set-up', `Month one is keyword research and strategy, forecasting, campaign structure and writing the ads. The client gives us a cost per conversion or ROAS target. If they haven't got one, or it isn't based on data, the first three months live are our benchmark. Tier 1 clients with several objectives, and brand new accounts, get a staggered start: four weeks on click based bidding, then conversion based bidding once there's enough data.

1. Inception meeting, then email the client the finalised Google Ads brief and next steps (below).
2. Put the notes and finalised brief into Monday under "upcoming clients awaiting start".
3. Check the tasks have populated under the client and are assigned to the specialist.
4. Catch up with the specialist once the brief is in.
5. Specialist completes the campaign plan, landing page inclusions and creative brief.
6. AM builds the campaign plan from the [Canva template](${SOURCES.campaignPlanCanva}) and the client approves it.
7. For display and video, the specialist tells the AM what assets to ask the client for, and the AM sends asset previews for approval.
8. Specialist builds the keyword and ad plan and the campaigns. AM sends the keyword research for approval.
9. Launch!
10. AM builds the AgencyAnalytics dashboard and report from the right template.
11. Check in with the client two weeks in, report at the four week mark, and catch up at three months to set benchmarks and goals.`),
      s('ongoing', 'Ongoing optimisation', `- Weekly health checks, daily for big accounts: spend, impression share, cost per lead or sale, ROAS and ROI.
- Search terms exported and audited. Poor keywords paused, irrelevant terms excluded, strong new terms added.
- Bids and strategies adjusted, allowing for each campaign's learning phase.
- Distl advises on how many new ads and assets are needed and briefs in creative when it's needed.
- Distl makes every change and controls timing. Only Distl campaigns run in the account.
- The specialist notes actions and insights each week in the client's Health Check subitem on Monday.
- The AM adds any extra tasks in Monday, and checks with the specialist before giving the client a deadline.
- A weekly performance summary for the client (spend, conversions, average cost per lead) keeps them close.`),
      s('reporting', 'Reporting', `The specialist answers these in the Reporting subitem on Monday. The AM writes the comments that go with the AgencyAnalytics report.

**Monthly, Tiers 1 and 2.** AgencyAnalytics KPI report with specialist comments. Are we on track for the conversion goal? If not, how do we get there with the current structure? If so, what else could lift performance? What did we do and what did it change?

**Monthly, Tier 3.** A meeting. Did we hit the goal? If not, why, and what would we change in structure or creative? What did we do and what did it change? What we recommend for next month. Mid-month, check we're on track and whether budget should go up to hold the cost per conversion.

**Quarterly.** A meeting with the specialist's comments: did we hit the goal, what we did and what it changed, and what we'd improve next quarter. Where it helps, also the offer, brand and creative consistency, competitors and landing page conversion. Tier 3 adds annual planning.`),
      s('email-after-inception', 'After the inception meeting', `Hi [Contact name],

Thanks again for your time on [Meeting date]. It was great to meet you, and we're looking forward to working together.

Please find attached the finalised Google Ads briefing document, which includes additional notes from our discussion.

As the next step, we'll be preparing a campaign plan for your review. This will outline high-level recommendations, including:

- Campaign structure
- Audience targeting
- Media spend allocation
- Landing page inclusions (if needed)
- Assets needed for display campaigns (if applicable)

You can expect this plan by [Date] for your review and approval.

If you have any questions in the meantime, please don't hesitate to reach out.

[Signature]`, { email: true, subject: '[Business name]: briefing notes and next steps' }),
    ...reportEmails('Google Ads',
      { tracking: ['[Cost per conversion or ROAS this month, against the target and last month.]', '[Conversions, and which campaigns drove them.]', '[Spend against the budget, and why if it is under or over.]'],
        did: ['[The changes made this month (keywords, bids, ads, landing pages), and what they changed.]'],
        next: ['[The tests or changes planned for next month, and why.]'] },
      { did: ['[The changes made this quarter, against the quarter\'s plan.]'],
        tracking: ['[Cost per conversion or ROAS for the quarter, against the target and last quarter.]', '[The campaigns that did best and worst.]'],
        next: ['[The plan for next quarter: structure, budget and tests.]'] }),
    ],
  },
  {
    key: 'paid_social',
    title: 'Paid social',
    summary: 'The paid social retainer: tiers, set-up, ad rotation and reporting.',
    services: ['paid_social'],
    sources: [
      ['Paid Social Media - Retainer Pricing & Workflow', SOURCES.paidSocialPricing],
      ['New Paid Social Media Client Roadmap', SOURCES.paidSocialRoadmap],
    ],
    sections: [
      s('tiers', 'Tiers', `Month one is charged without media spend and treated as strategy and set-up. Media spend tops up the retainer and covers extra ad hoc work.

| | Tier 1 | Tier 2 | Tier 3 |
| --- | --- | --- | --- |
| Retainer | From $1,800 a month plus 10% of media spend | From $3,000 a month plus 10% of media spend | From $4,500 a month plus 10% of media spend ($10k cap) |
| Specialist hours | 8 a month | 12 to 16 a month | 20 to 24 a month |
| AM hours | 2 a month | 4 a month | 8 a month |
| Recommended ad spend | $2,000 to $10,000 a month | $5,000 to $50,000 a month | $5,000 to $50,000+ a month |
| Minimum new creative | 10 a quarter | 20 a quarter | 30 a quarter |
| Conversion goal set | Quarterly | Quarterly | Monthly |
| Add-ons | Photography, video, extra reporting, web support | Photography, video, extra reporting, web support | Photography, video, web support |

A one-off **paid media strategy** is $2,450: an account audit, platform and audience overview, a full funnel campaign plan, audiences, a testing framework, creative best practice, KPIs, budget options and an implementation timeline.`),
      s('hours', 'How the hours are worked out', `The management fee is the retainer plus 10% of the planned media spend. We turn it into hours at $${HOURLY_RATE} an hour and split them **70% to the specialist and 30% to the AM**.

[split] Specialist 70 | AM 30

For example, a $1,500 retainer with $3,000 of planned media spend is a $1,800 management fee, so 10 hours: 7 for the specialist and 3 for the AM.

The hours are an estimated plan, not a limit where work stops. The plan holds back ad hoc ${DEFAULT_ADHOC_PERCENT}% and account management ${DEFAULT_ACCOUNT_MANAGEMENT_PERCENT}% as a baseline the AM can push up or down. WorkflowMax is the source of truth, and our internal reporting tracks the rolling three-month average of logged hours against the plan. The full check is on Every client.`),
      s('who-for', 'Who each tier suits', `**Tier 1.** One objective. Short decision windows. One range of products. Not a fit for monthly one-off promotions, eCommerce (it needs fast ad turnover), or products that each need their own messaging.

**Tier 2.** Several objectives or product types, long decision windows, or one range that needs several touchpoints. The client can supply new media at least quarterly.

**Tier 3.** Detailed audience breakdowns with their own creative and reporting, several products each needing several touchpoints and their own messaging, and a steady flow of media.`),
      s('setup', 'Set-up', `Month one is the strategy and the creative brief and ads. Four week turnaround from access and the inception meeting. Tier 1 clients with several objectives get a staggered start: four weeks of awareness or traffic, then conversions.

1. Inception meeting, then email the client the finalised paid media brief and next steps (below).
2. Put the notes and brief into the paid social request board on Monday.
3. Check the tasks have populated and are assigned to the specialist, then catch up with them on the brief: the campaign recommendation, and the creative. Has the client got usable images and video? Will they make assets, or do we, with the brand team or in Canva? If there's nothing to use, quote a photoshoot.
4. Specialist completes the campaign plan, landing page inclusions and creative brief.
5. AM builds the campaign plan from the [Canva template](${SOURCES.campaignPlanCanva}) and the client approves it.
6. AM sets up the client's Monday board from the [template](${SOURCES.paidMediaBoardTemplate}), in a new folder under Individual Client Boards.
7. Specialist builds the campaigns. Creative goes to the specialist, who drafts the launch ads in Monday.
8. AM sends the client preview links for each ad and they give feedback in Monday. Specialist builds the ads.
9. Launch!
10. AM builds the AgencyAnalytics dashboard and report from the right template.
11. Check in two weeks in, report at four weeks, and catch up at three months to set benchmarks and goals.`),
      s('ongoing', 'Ongoing optimisation', `- Poor ads are rotated out at the right time, allowing for each ad set's learning phase.
- Accounts need a steady flow of new creative. Distl advises how much and briefs it in or designs it when needed.
- The client tells us about seasonality, promotions and priorities.
- Distl makes every change and controls timing. Only Distl campaigns run in Ads Manager.
- The specialist notes actions and insights each week in the client's Health Check subitem. Ad and campaign changes are tracked on the client's paid media board.
- The AM or client uploads new ads to the board and lets the specialist know. The AM checks with the specialist before giving the client a deadline.
- A weekly Meta performance update for the client (spend, conversions, average cost per lead) keeps them close.`),
      s('reporting', 'Reporting', `The specialist answers these in the Reporting and Quarterly Reporting subitems. The AM writes the comments that go with the AgencyAnalytics report.

**Monthly, Tiers 1 and 2.** KPI report with specialist comments. On track for the conversion goal? If not, how? If so, what else would help? What we did and what it changed. Which campaigns need fresh creative?

**Monthly, Tier 3.** A meeting. Did we hit the goal, why or why not, what we did, and what we'd change in structure or creative next month. A mid-month check that we're on track.

**Quarterly.** A meeting: did we hit the goal, what we did and what it changed, and what to improve next quarter. Where it helps, the offer, brand and creative consistency, competitors, landing page conversion and the creative template. Tier 3 adds annual planning.`),
      s('email-after-inception', 'After the inception meeting', `Hi [Contact name],

Thanks again for your time on [Meeting date]. It was great to meet you, and we're looking forward to working together.

Please find attached the finalised Paid Media briefing document, which includes additional notes from our discussion.

As the next step, we'll be preparing a campaign plan for your review. This will outline high-level recommendations, including:

- Campaign structure
- Audience targeting
- Media spend allocation
- A creative brief to guide asset development

You can expect this plan by [Date] for your review and approval.

If you have any questions in the meantime, please don't hesitate to reach out.

[Signature]`, { email: true, subject: '[Business name]: briefing notes and next steps' }),
    ...reportEmails('Paid social',
      { tracking: ['[Cost per result this month, against the target and last month.]', '[Results, and which campaigns and ads drove them.]', '[Spend against the budget.]'],
        did: ['[The ads rotated in and out, and the audience or campaign changes made.]'],
        next: ['[Next month\'s creative needs and any tests, and why.]'] },
      { did: ['[The campaigns and creative run this quarter, against the quarter\'s plan.]'],
        tracking: ['[Cost per result for the quarter, against the target and last quarter.]', '[The best and worst ads and audiences.]'],
        next: ['[The plan for next quarter: campaigns, audiences, creative and budget.]'] }),
    ],
  },
  {
    key: 'organic_social',
    title: 'Organic social',
    summary: 'The organic social retainer: workshop, strategy, shoots, posting and reporting.',
    services: ['organic_social'],
    sources: [['Organic Social Media - Retainer Pricing & Workflow', SOURCES.organicSocialPricing]],
    sections: [
      s('tiers', 'Tiers', `Every tier includes a freelancer allowance.

| | Tier 1 | Tier 2 | Tier 3 |
| --- | --- | --- | --- |
| Retainer | From $2,000 a month | From $4,000 a month | From $6,000 a month |
| Monthly hours | 6 to 8 specialist, 2 AM | 10 to 12 specialist, 4 AM | 12 to 16 specialist, 6 AM |
| Shoot hours | Twice a year: 8 specialist, 4 AM | Quarterly: 10 specialist, 4 AM | Quarterly: 14 specialist, 8 AM |
| Posts a month | 6 to 8 | 10 to 12 | 12 to 16 |
| Shoots | Photos twice a year (40 to 60 frames) by a freelancer, 4 to 6 videos by the specialist | Quarterly photos (40 to 60 frames) and 8 to 12 videos by freelancers | Quarterly photos (40 to 60 frames) and 14 to 18 videos by freelancers |
| Channel goals set | Annually | Twice a year | Twice a year |
| Revisions | 1 a post | 1 a post | 1 a post |
| Monthly report | Automated KPI report | KPI report with specialist recommendations | Custom report deck with specialist recommendations |
| Quarterly report | KPI report with specialist recommendations | In person meeting | In person meeting |
| Extra platform | $300 a month | $400 a month | $500 a month |

**One-off fees.** Workshop $2,000. Strategy deck $1,800. Set-up $1,000 for one platform or $1,500 for two (Vista Social and client access, profile optimisation, Canva Pro).`),
      s('hours', 'How the hours are worked out', `The management fee is the retainer (there's no media spend). We turn it into hours at $${HOURLY_RATE} an hour and split them **70% to the specialist and 30% to the AM**.

[split] Specialist 70 | AM 30

For example, a $1,800 retainer is 10 hours: 7 for the specialist and 3 for the AM.

The hours are an estimated plan, not a limit where work stops. The plan holds back ad hoc ${DEFAULT_ADHOC_PERCENT}% and account management ${DEFAULT_ACCOUNT_MANAGEMENT_PERCENT}% as a baseline the AM can push up or down. WorkflowMax is the source of truth, and our internal reporting tracks the rolling three-month average of logged hours against the plan. The full check is on Every client.`),
      s('who-for', 'Who each tier suits', `**Tier 1.** Local or small businesses who need help with their pages and content for their site. Not a fit for monthly promotions (we only shoot every six months), eCommerce, or niche industries needing research and specific copy.

**Tier 2.** Small to mid-sized businesses needing regular professional photos and video, with more than one product or service to show.

**Tier 3.** Mid to large businesses with a diverse range, or a niche audience across several platforms.`),
      s('setup', 'Set-up', `Month one is account set-up, at no extra cost.

1. Inception meeting. The AM goes through the inception document with the client for the workshop.
2. Workshop with the AM and client.
3. Organic social strategy.
4. Specialist sets up the pages, bios and visuals, then Canva and Vista Social.
5. AM onboards the client on Vista Social and the approval process.
6. AM sets up the client's AgencyAnalytics folder and a report built on their goals.`),
      s('ongoing', 'Every month', `1. **Content brief.** A shoot planned from the strategy, the content pillars and current trends. One round of revisions.
2. **Shoot.** Half a day, four hours, with the AM and specialist there.
3. **Content review.** The AM reviews and notes edits, the client adds theirs, and the freelancer makes them.
4. **Schedule.** The specialist creates and schedules next month's posts. The AM edits copy and notes design changes, the specialist makes them, then the client does the same round.`),
      s('reporting', 'Reporting', `**Monthly, per platform.** Follower growth, organic reach, organic engagement, best posts and recommendations. Are we on track for the channel goals, and if not, how do we get there?

**Quarterly, as well.** Platform trends, an industry and competitor look, and a contest if needed. Tiers 2 and 3 meet in person: year on year and quarter on quarter, what worked and what didn't, and quick wins.`),
    ...reportEmails('Organic social',
      { tracking: ['[Reach and engagement this month, per platform, against last month.]', '[Follower growth.]', '[The best post, and why it worked.]'],
        did: ['[The posts published and any shoot this month.]'],
        next: ['[Next month\'s content plan and shoot.]'] },
      { did: ['[The content and shoots this quarter, against the quarter\'s plan.]'],
        tracking: ['[Reach, engagement and followers for the quarter, against last quarter and last year.]', '[What worked and what didn\'t.]'],
        next: ['[The content pillars, shoots and quick wins for next quarter.]'] }),
    ],
  },
  {
    key: 'email',
    title: 'Email',
    summary: 'The EDM retainer: set-up in Stripo, monthly campaigns, reporting and pricing.',
    services: ['email'],
    sources: [['EDMs - Retainer Pricing & Workflow', SOURCES.emailPricing]],
    sections: [
      s('tiers', 'Tiers', `| | Tier 1 | Tier 2 | Tier 3 |
| --- | --- | --- | --- |
| B2C retainer | From $1,300 a month, 6 to 8 AM hours | From $2,400 a month, 12 to 14 AM hours | From $4,600 a month, about 24 AM hours |
| B2C set-up | $2,000 | $3,000 | $4,000 |
| B2B retainer | From $1,000 a month, 5 to 6 AM hours | From $2,000 a month, 10 to 12 AM hours | From $3,000 a month, about 16 AM hours |
| B2B set-up | $1,800 | $2,400 | $3,000 |
| Templates | 1 custom modular | 2 custom modular | 3 custom modular |
| Campaigns | 1 a month, up to 2 flows | 2 a month, up to 4 flows | 3 a month, up to 6 flows |
| Included | Template set-up, monthly reporting, list segmentation | Plus A/B testing | Plus A/B testing |

**One-off emails.** Starter template from $600, growth from $900, enterprise from $1,200, double for templates editable in the ESP.

**Add-ons.** Extra campaign from $300, new template component from $600, copy review $150 an hour, copywriting $180 an hour, custom graphics from $180.`),
      s('hours', 'How the hours are worked out', `We turn the email retainer into hours at $${HOURLY_RATE} an hour, and **all of them go to the AM**, who plans, builds and sends the campaigns.

[split] AM 100

For example, a $1,800 retainer is 10 AM hours.

The hours are an estimated plan, not a limit where work stops. WorkflowMax is the source of truth, and our internal reporting tracks the rolling three-month average of logged hours against the plan. The full check is on Every client.`),
      s('setup', 'Set-up', `1. **Onboard.** Get the ESP login and store it in Keeper. No ESP? Add an hour of dev time and have the client create one: Mailchimp for lead generation, Klaviyo for eCommerce. Set up their Stripo workspace, add them to the [EDM clients board](${SOURCES.edmClientsBoard}) and gather brand guidelines, or use their website.
2. **Design brief.** Client and industry, brand guidelines, the templates their tier includes, the modules needed (header, hero, content blocks, product grids, CTAs, footer), anything special like dark mode, and whether to lean mobile (most B2C) or desktop (most B2B). Submit it through Brand Support Requests and get the client's approval on the designs.
3. **Templates in Stripo.** Designers build the masters as saved modules, named ClientName_ModuleType_Version, with image sizes in brackets and key content centred. Set up merge tags, test on desktop, mobile and tablet, and export to the ESP for testing and approval.
4. **Automations.** Map the triggers the tier includes, build the flows, set timing and conditions, and test with dummy data before switching on.`),
      s('ongoing', 'Every month', `1. **Plan.** Confirm upcoming sends with the client: purpose, segments, offers and imagery. Review their copy, or write it and get approval.
2. **Build.** Duplicate the Stripo template, add copy and images (under 200kb), CTAs with UTM links, preheader and subject line. QA links, devices, personalisation and alt text, then send the client a test.
3. **Send.** Export to the ESP, confirm the segment and send time, set up any A/B test, schedule, and watch the first four hours for delivery problems.`),
      s('reporting', 'Reporting', `**Monthly.** Sends and delivery, open and click rates, conversions where tracked, and unsubscribes, in a snapshot in AgencyAnalytics. Flag anything worrying with the client straight away.

**Quarterly.** Three months of trends: campaign comparison, best content, engagement patterns, list growth and health. What we learned about content, send times, subject lines and segments. Then plan the next quarter with the client (key dates, launches, seasonal campaigns, events) and update the calendar.`),
    ...reportEmails('Email',
      { tracking: ['[Open and click rates this month, against last month.]', '[Conversions or revenue from email, where tracked.]', '[List growth and unsubscribes.]'],
        did: ['[The campaigns sent and any flows built or changed.]'],
        next: ['[Next month\'s sends and why.]'] },
      { did: ['[The campaigns and flows this quarter, against the quarter\'s plan.]'],
        tracking: ['[Engagement trends for the quarter: best campaign, subject lines and send times.]', '[List growth and health.]'],
        next: ['[Next quarter\'s calendar: key dates, launches and campaigns.]'] }),
    ],
  },
]

// Fields in the emails that the platform can fill: [Business name], from the
// client the page was opened from. The rest ([Contact name], [Month], dates,
// [Signature]) stay in brackets for whoever sends it.
export function fillEmail(text = '', { client } = {}) {
  let out = String(text)
  if (client?.name) out = out.replaceAll('[Business name]', client.name)
  return out
}

/** A mailto: link that opens the email as a draft in the mail app (Outlook). */
export function mailtoHref({ subject = '', body = '' }) {
  const q = [subject && `subject=${encodeURIComponent(subject)}`, body && `body=${encodeURIComponent(body)}`].filter(Boolean).join('&')
  return `mailto:?${q}`
}

/** Pages in sidebar order. */
export const PROCESS_KEYS = PROCESS_PAGES.map(p => p.key)

export const getProcessPage = key => PROCESS_PAGES.find(p => p.key === key) || null

/** The process page for a service (seo, google_ads, paid_social, organic_social, email), or null. */
export function processKeyForService(serviceId) {
  const page = PROCESS_PAGES.find(p => (p.services || []).includes(serviceId))
  return page ? page.key : null
}

/** A shipped page with a saved edit laid over it. Only sections and title can be edited. */
export function mergeProcessPage(base, saved) {
  if (!saved) return base
  const sections = Array.isArray(saved.sections) && saved.sections.length ? saved.sections : base.sections
  return { ...base, title: saved.title || base.title, sections, edited: true, updatedAt: saved.updated_at || null, updatedBy: saved.updated_by_name || null }
}
