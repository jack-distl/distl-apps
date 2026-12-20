// Pip's help docs on the server (docs/pip/*.md), for api/assistant/docs.js
// and Claude's search_help tool. vercel.json bundles the folder with both
// functions (includeFiles), so the files are read from disk here and never
// go out to anyone who isn't signed in.

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseHelpDoc } from '../../../src/lib/assistant/helpDocs.js'

const DIR = join(process.cwd(), 'docs', 'pip')
let cache = null

/** Every doc as { key, text }. */
export function loadHelpFiles() {
  if (!cache) {
    cache = readdirSync(DIR)
      .filter(f => f.endsWith('.md') && f !== 'README.md')
      .sort()
      .map(f => ({ key: f.replace(/\.md$/, ''), text: readFileSync(join(DIR, f), 'utf8') }))
  }
  return cache
}

/** The docs this person may read: a doc tied to a switch only when that switch is on. */
export function helpFilesFor(access) {
  return loadHelpFiles().filter(f => {
    const feature = parseHelpDoc(f.key, f.text).feature
    return !feature || access.can(feature)
  })
}
