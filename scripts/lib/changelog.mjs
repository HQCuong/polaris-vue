// Reads and edits CHANGELOG.md (Keep a Changelog format), for scripts/changelog.mjs and
// scripts/api-diff.mjs. The text functions do no I/O; `addEntry` edits the file.

import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { fail, repoRoot } from './cli.mjs'

/** Keep a Changelog's subsection order. */
export const KINDS = ['Added', 'Changed', 'Deprecated', 'Removed', 'Fixed', 'Security']

/** Absolute path of the repo's CHANGELOG.md. */
export const changelogPath = path.join(repoRoot, 'CHANGELOG.md')

// Returns [start, end) line indexes of the body of `## [name]` (the lines after the
// heading, up to the next `## ` heading or the link reference definitions at the end).
function findSection(lines, name) {
  const heading = lines.findIndex((line) => line.startsWith(`## [${name}]`))
  if (heading === -1) return null
  let end = heading + 1
  while (end < lines.length && !lines[end].startsWith('## ') && !/^\[[^\]]+\]: /.test(lines[end])) {
    end++
  }
  return [heading + 1, end]
}

/**
 * The body of the `## [<version>]` section. Fails if the section is missing or empty, so
 * a release can't ship undocumented.
 *
 * @param {string} text the changelog
 * @param {string} version with or without a leading `v`
 */
export function releaseNotes(text, version) {
  const lines = text.split('\n')
  const section = findSection(lines, version.replace(/^v/, ''))
  if (!section) fail(`CHANGELOG.md has no "## [${version}]" section`)
  const body = lines
    .slice(...section)
    .join('\n')
    .trim()
  if (!body) fail(`CHANGELOG.md section "## [${version}]" is empty`)
  return body
}

/**
 * Returns the changelog with `- <entry>` under `### <kind>` in the `## [Unreleased]`
 * section, creating the subsection if needed. Idempotent: an identical entry is not added
 * twice.
 *
 * @param {string} text the changelog
 * @param {string} kind one of `KINDS`
 * @param {string} entry
 */
export function withEntry(text, kind, entry) {
  if (!KINDS.includes(kind)) fail(`kind must be one of ${KINDS.join(', ')}`)
  if (!entry) fail('usage: add <kind> <entry>')
  const lines = text.split('\n')
  const section = findSection(lines, 'Unreleased')
  if (!section) fail('CHANGELOG.md has no "## [Unreleased]" section')
  const [start, end] = section
  const bullet = `- ${entry}`
  if (lines.slice(start, end).includes(bullet)) return text

  const subheading = lines.findIndex((line, i) => i >= start && i < end && line === `### ${kind}`)
  if (subheading !== -1) {
    // Append after the subsection's last bullet (or its heading if it has none yet).
    let insertAt = subheading + 1
    while (insertAt < end && !lines[insertAt].startsWith('### ')) insertAt++
    while (insertAt > subheading + 1 && lines[insertAt - 1].trim() === '') insertAt--
    lines.splice(insertAt, 0, bullet)
  } else {
    // Insert a new subsection before the first existing subsection that sorts after it.
    const rank = KINDS.indexOf(kind)
    let insertAt = end
    for (let i = start; i < end; i++) {
      const match = /^### (\w+)$/.exec(lines[i])
      if (match && KINDS.indexOf(match[1]) > rank) {
        insertAt = i
        break
      }
    }
    while (insertAt > start && lines[insertAt - 1].trim() === '') insertAt--
    lines.splice(insertAt, 0, '', `### ${kind}`, '', bullet)
  }
  return lines.join('\n')
}

/**
 * Adds an entry to the `## [Unreleased]` section of a changelog file (see `withEntry`).
 *
 * @param {string} kind one of `KINDS`
 * @param {string} entry
 * @param {string} [file] defaults to the repo's CHANGELOG.md
 */
export function addEntry(kind, entry, file = changelogPath) {
  const text = readFileSync(file, 'utf8')
  const next = withEntry(text, kind, entry)
  if (next !== text) writeFileSync(file, next)
}
