// Tests for Retainers and processes (src/lib/processLibrary.js), the little
// Markdown reader they're written in (src/lib/miniMarkdown.js) and the
// onboarding checklists built from them (src/lib/checklists.js).
//
//   node scripts/processes.test.mjs

const lib = await import('../src/lib/processLibrary.js')
const md = await import('../src/lib/miniMarkdown.js')
const cl = await import('../src/lib/checklists.js')

let failures = 0
const check = (c, msg) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${msg}`); if (!c) failures++ }

console.log('Library')
check(lib.PROCESS_KEYS[0] === 'general', 'General is the first page')
check(new Set(lib.PROCESS_KEYS).size === lib.PROCESS_KEYS.length, 'page keys are unique')
for (const p of lib.PROCESS_PAGES) {
  const ids = p.sections.map(s => s.id)
  check(new Set(ids).size === ids.length, `${p.key}: section ids are unique`)
  check(p.sections.every(s => s.title && s.body?.trim()), `${p.key}: every section has a title and text`)
  check(p.sections.filter(s => s.email).every(s => s.subject), `${p.key}: every email has a subject`)
  check(p.sections.every(s => !/\[(Client name|Your Name)\]/.test(s.body)), `${p.key}: placeholders use the shared names`)
}
for (const s of cl.CHECKLIST_SERVICES) {
  const key = lib.processKeyForService(s.id)
  check(!!key, `${s.label} has a process page`)
  check(!!lib.getProcessPage(key)?.sections.find(x => x.id === 'setup'), `${s.label} page has Set-up steps`)
}
check(lib.processKeyForService('web') === null, 'no page for a service we left out')

check(!JSON.stringify(lib.PROCESS_PAGES).includes('monday.com'), 'no links out to Monday on the process pages')

console.log('Emails')
const filled = lib.fillEmail('Hi [Contact name], about [Business name]. Your [Month] report. [Signature]', { client: { name: 'Swan River' } })
check(filled === 'Hi [Contact name], about Swan River. Your [Month] report. [Signature]', 'fills the business name, leaves [Month], [Signature] and the rest')
check(lib.fillEmail('[Business name]', {}) === '[Business name]', 'leaves a field it does not know')
const emails = lib.PROCESS_PAGES.flatMap(p => p.sections.filter(x => x.email).flatMap(x => (x.variants?.length ? x.variants : [x])))
check(emails.every(e => e.body.trim().endsWith('[Signature]')), 'every email ends on [Signature]')
check(emails.every(e => !/\[Your name\]|Kind regards/.test(e.body)), 'no name or sign-off in the emails')

for (const p of lib.PROCESS_PAGES) {
  const ids = p.sections.map(x => x.id)
  check(ids.includes('email-monthly') && ids.includes('email-quarterly'), `${p.key}: has the monthly and quarterly reporting emails`)
  check(ids.includes('hours'), `${p.key}: says how the hours are worked out`)
  check(ids.indexOf('email-checkin') > ids.indexOf('email-monthly') && ids.indexOf('email-checkin') < ids.indexOf('email-quarterly'), `${p.key}: has the quarter check-in email before the quarterly one`)
  const q = p.sections.find(x => x.id === 'email-quarterly')
  check(q.variants?.map(v => v.label).join('|') === 'Sending it on its own|After meeting up', `${p.key}: quarterly email has the sent alone and after meeting versions`)
  check(q.variants.every(v => v.subject && v.note), `${p.key}: each quarterly version has a subject and a note`)
}
const hoursText = k => lib.getProcessPage(k).sections.find(x => x.id === 'hours').body
check(/60% to the specialist and 40% to the AM/.test(hoursText('seo')), 'SEO is 60 / 40')
for (const k of ['google_ads', 'paid_social', 'organic_social']) check(/70% to the specialist and 30% to the AM/.test(hoursText(k)), `${k} is 70 / 30`)
check(/all of them go to the AM/.test(hoursText('email')), 'Email is all AM')
const wfm = lib.getProcessPage('general').sections.find(x => x.id === 'wfm-check')
check(!!wfm && /internal reporting tracks/.test(wfm.body) && /at any time/.test(wfm.body), 'internal reporting tracks the rolling average and the AM can raise it any time')
const href = lib.mailtoHref({ subject: 'Hello & welcome', body: 'Line one\nLine two' })
check(href.startsWith('mailto:?subject=Hello%20%26%20welcome&body='), 'mailto encodes the subject')
check(href.includes('Line%20one%0D%0ALine%20two') || href.includes('Line%20one%0ALine%20two'), 'mailto keeps line breaks')

console.log('Markdown')
const blocks = md.parseBlocks('## Head\n\nSome **bold** text.\n\n- one\n- two\n\n1. first\n2. second\n\n| a | b |\n| - | - |\n| 1 | 2 |')
check(blocks.map(b => b.type).join(',') === 'h2,p,ul,ol,table', 'reads headings, paragraphs, lists and tables')
check(md.parseInline('a **b** [c](https://x.y)').some(t => t.type === 'link' || t.href), 'reads links')
check(md.plainText('**Bold** and [a link](https://x.y)') .includes('Bold') && !md.plainText('**Bold**').includes('**'), 'plain text drops the marks')
const steps = md.stepsOf('### First\n1. Do a\n2. Do b\n\n### Second\n1. Do c')
check(steps.length === 2 && steps[0].items.length === 2 && steps[1].title === 'Second', 'steps group under their headings')
check(steps[0].items[0].id === md.slugify('Do a'), 'step ids come from their text')

console.log('Checklists')
const pages = lib.PROCESS_PAGES
const empty = cl.buildChecklistGroups('onboarding', [], pages)
check(empty.length > 0 && empty.every(g => g.items.length), 'a new client with no services still gets the general steps')
for (const s of cl.CHECKLIST_SERVICES) {
  const groups = cl.buildChecklistGroups('service', [s.id], pages)
  check(groups.some(g => g.title.startsWith(s.label)), `adding ${s.label} gives its set-up steps`)
  const ids = groups.flatMap(g => g.items.map(i => i.id))
  check(new Set(ids).size === ids.length, `adding ${s.label}: item ids are unique`)
}
const both = cl.buildChecklistGroups('onboarding', ['seo', 'google_ads'], pages)
check(both.some(g => g.title.startsWith('SEO')) && both.some(g => g.title.startsWith('Google Ads')), 'two services, both sets of steps')
const row = cl.newChecklistRow({ id: 'x', clientId: 'c', kind: 'service', services: ['email'], pages, actor: { name: 'Jack' } })
const total = cl.checklistProgress(row).total
check(total > 0 && cl.checklistProgress(row).done === 0, 'a new checklist starts with nothing ticked')
const allTicked = { ...row, ticks: Object.fromEntries(row.groups.flatMap(g => g.items.map(i => [i.id, { by: 'Jack' }]))) }
check(cl.checklistProgress(allTicked).complete, 'all ticked is complete')
check(cl.checklistTitle({ kind: 'onboarding', services: ['seo'] }) === 'New client onboarding: SEO', 'onboarding title names the services')

console.log('Edits')
const edited = lib.mergeProcessPage(lib.getProcessPage('email'), { sections: [{ id: 'setup', title: 'Set-up', body: '1. Only step' }], updated_by_name: 'Jack', updated_at: '2026-12-19' })
check(edited.edited && edited.updatedBy === 'Jack' && edited.sections.length === 1, 'a saved edit lays over the shipped page')
const g = cl.buildChecklistGroups('service', ['email'], [lib.getProcessPage('general'), edited])
check(g.some(x => x.items.some(i => i.text === 'Only step')), 'an edited page flows into new checklists')

console.log('\nOnboarding timeline')
{
  const groups = cl.buildChecklistGroups('onboarding', ['seo', 'google_ads'], lib.PROCESS_PAGES)
  const first = groups.find(g => g.title === 'SEO: Brief')?.items[0].id
  const lines = cl.checklistLines({ kind: 'onboarding', groups, ticks: { [first]: { by: 'Jack' } } })
  const seo = lines.find(l => l.key === 'seo')
  check(lines.map(l => l.label).join() === 'Getting started,SEO,Google Ads', 'one line per service, getting started first')
  check(seo.stages.map(s => s.title).join() === 'Brief,Strategy,Underway', 'SEO set-up splits into its stages')
  check(seo.done === 1 && seo.current === 0 && seo.next.stage === 'Brief', 'a line knows its stage and next step')
  for (const s of cl.CHECKLIST_SERVICES) {
    const g = cl.buildChecklistGroups('service', [s.id], lib.PROCESS_PAGES).filter(x => x.items[0].id.startsWith(s.id + ':'))
    check(g.length > 1, `${s.label}: set-up has stages`)
  }
  for (const s of cl.CHECKLIST_SERVICES) {
    const lines = cl.checklistLines({ kind: 'service', groups: cl.buildChecklistGroups('service', [s.id], lib.PROCESS_PAGES), ticks: {} })
    const missing = lines.flatMap(l => l.stages.filter(st => !cl.CLIENT_STAGES[l.key]?.[st.title]).map(st => `${l.key}: ${st.title}`))
    check(!missing.length, `${s.label}: every stage has client wording${missing.length ? ' (missing ' + missing.join(', ') + ')' : ''}`)
  }
  {
    const lines = cl.checklistLines({ kind: 'onboarding', groups: cl.buildChecklistGroups('onboarding', [], lib.PROCESS_PAGES), ticks: {} })
    check(lines[0].stages.every(st => cl.CLIENT_STAGES.general[st.title]), 'getting started stages have client wording')
  }
}

console.log(failures ? `\n${failures} failed` : '\nAll passed')
process.exit(failures ? 1 : 0)

