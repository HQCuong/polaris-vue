#!/usr/bin/env node
// Compares the generated wrapper API with the one at a git revision: components, props
// (and their types), events, slots and element members. Used by the polaris-types sync
// workflow after `npm run generate`, so the CHANGELOG and the PR body list what changed,
// not only which components came and went.
//
// Both sides are src/lib/generated/api.json, which scripts/generate.mjs writes next to
// the generated TypeScript (scripts/lib/api.mjs).
//
// Usage:
//   node scripts/api-diff.mjs [--base <rev> | --base-file <file>] [--changelog] [--summary <file>]
//     --base       revision to compare with (default HEAD)
//     --base-file  compare with this copy of api.json instead of a revision
//     --changelog  add the changes to `## [Unreleased]` in CHANGELOG.md
//     --summary    write a Markdown summary (for the PR body)
//   Prints the entries either way. Removals are marked **Breaking:**.

import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { API_FILE, diffApi, parseApiJson } from './lib/api.mjs'
import { addEntry } from './lib/changelog.mjs'
import { createLog, fail, parseOptions, repoRoot, runIfMain } from './lib/cli.mjs'

const log = createLog(import.meta.url)

/** The text of api.json at a git revision. */
function showAtRevision(revision) {
  try {
    return execFileSync('git', ['show', `${revision}:${API_FILE}`], {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
  } catch (error) {
    fail(
      `could not read ${API_FILE} at "${revision}": ${String(error.stderr || error.message).trim()}`,
    )
  }
}

function readText(file) {
  try {
    return readFileSync(file, 'utf8')
  } catch (error) {
    fail(`could not read ${file}: ${error.message}`)
  }
}

/** @param {string[]} argv */
export function main(argv) {
  const { values } = parseOptions(argv, {
    base: { type: 'string', default: 'HEAD' },
    'base-file': { type: 'string' },
    changelog: { type: 'boolean', default: false },
    summary: { type: 'string' },
  })

  const baseFile = values['base-file']
  const before = baseFile
    ? parseApiJson(readText(baseFile), baseFile)
    : parseApiJson(showAtRevision(values.base), `${values.base}:${API_FILE}`)
  const after = parseApiJson(readText(path.join(repoRoot, API_FILE)), API_FILE)
  const entries = diffApi(before, after)

  for (const entry of entries) process.stdout.write(`${entry.kind}: ${entry.text}\n`)
  if (entries.length === 0) log.info('no API changes')

  if (values.changelog) {
    for (const entry of entries) addEntry(entry.kind, entry.text)
  }
  if (values.summary) {
    const lines =
      entries.length === 0
        ? ['No wrapper API changes.']
        : entries.map((e) => `- ${e.kind}: ${e.text}`)
    writeFileSync(values.summary, `${lines.join('\n')}\n`)
  }
}

await runIfMain(import.meta.url, main)
