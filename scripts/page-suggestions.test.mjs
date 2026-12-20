// pnpm test:suggest: suggested sitemap pages for an SEO objective's scope box
import assert from 'node:assert/strict'
import { suggestPages, splitPhrases } from '../src/lib/pageSuggestions.js'

const pages = [
  { id: 'home', name: 'Home', url: '/', keywords: [{ keyword: 'acme builders perth', is_primary: true }] },
  { id: 'prod', name: 'Products', url: '/products/', keywords: [] },
  { id: 'tap', name: 'Kitchen Taps', url: '/products/kitchen-taps/', keywords: [{ keyword: 'mixer taps', is_primary: true }] },
  { id: 'bath', name: 'Bathroom Renovations', url: '/services/bathroom-renovations/', is_priority: true, keywords: [{ keyword: 'bathroom renos perth', is_primary: true }] },
  { id: 'svc', name: 'Services', url: '/services/', keywords: [] },
  { id: 'about', name: 'About Us', url: '/about/', keywords: [] },
  { id: 'team', name: 'Jane Smith', url: '/team/jane-smith/', keywords: [] },
]
const ids = list => list.map(p => p.id)

assert.deepEqual(splitPhrases('homepage, product pages'), [['homepage'], ['product']])
assert.deepEqual(splitPhrases('e.g. branded keywords...'), [['branded']])

// Home by name, products by stem, hub first
assert.deepEqual(ids(suggestPages(pages, 'homepage')), ['home'])
assert.deepEqual(ids(suggestPages(pages, 'product pages')).slice(0, 2), ['prod', 'tap'])
// Commas and "and" split into phrases
assert.deepEqual(new Set(ids(suggestPages(pages, 'homepage and about'))), new Set(['home', 'about']))
// Keyword cluster counts: "renos" is only in the keyword, "mixer" only in a keyword
assert.deepEqual(ids(suggestPages(pages, 'bathroom renos')), ['bath'])
assert.deepEqual(ids(suggestPages(pages, 'mixer')), ['tap'])
// Every word of a phrase has to match
assert.deepEqual(ids(suggestPages(pages, 'kitchen renovations')), [])
// Suggests while typing (three letters in)
assert.ok(ids(suggestPages(pages, 'bat')).includes('bath'))
assert.deepEqual(ids(suggestPages(pages, 'ba')), [])
// Already linked pages drop out; stop words alone suggest nothing
assert.deepEqual(ids(suggestPages(pages, 'homepage', { exclude: ['home'] })), [])
assert.deepEqual(suggestPages(pages, 'all the pages'), [])
assert.deepEqual(suggestPages(null, 'home'), [])
// Limit holds
assert.equal(suggestPages(pages, 'services', { limit: 1 }).length, 1)

console.log('Page suggestions: all good')
