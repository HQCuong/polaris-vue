#!/usr/bin/env node
// Small helpers around CHANGELOG.md (Keep a Changelog format), used by the release and
// polaris-types sync workflows.
//
// Usage:
//   node scripts/changelog.mjs notes <version>
//     Print the body of the `## [<version>]` section (for GitHub Release notes). Exits
//     non-zero if the section is missing or empty, so a release can't ship undocumented.
//
//   node scripts/changelog.mjs add <Added|Changed|Deprecated|Removed|Fixed|Security> <entry>
//     Append `- <entry>` under `### <kind>` in the `## [Unreleased]` section, creating the
//     subsection if needed. Idempotent: an identical entry is not added twice.
//     (Put `--` before an entry that starts with a dash.)

import { readFileSync } from 'node:fs'

import { addEntry, changelogPath, releaseNotes } from './lib/changelog.mjs'
import { fail, parseOptions, runIfMain } from './lib/cli.mjs'

/** @param {string[]} argv */
export function main(argv) {
  const [command, ...args] = parseOptions(argv, {}, { positionals: true }).positionals
  if (command === 'notes') {
    if (!args[0]) fail('usage: notes <version>')
    process.stdout.write(`${releaseNotes(readFileSync(changelogPath, 'utf8'), args[0])}\n`)
  } else if (command === 'add') {
    addEntry(args[0], args.slice(1).join(' '))
  } else {
    fail('usage: changelog.mjs notes <version> | add <kind> <entry>')
  }
}

await runIfMain(import.meta.url, main)
