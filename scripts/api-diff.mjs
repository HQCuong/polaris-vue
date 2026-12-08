#!/usr/bin/env node
// Compares the generated wrapper API with the one at a git revision: components, props
// (and their types), events and slots. Used by the polaris-types sync workflow after
// `npm run generate`, so the CHANGELOG and the PR body list what changed, not only which
// components came and went.
//
// Usage:
//   node scripts/api-diff.mjs [--base <rev>] [--changelog] [--summary <file>]
//     --base       revision to compare with (default HEAD)
//     --changelog  add the changes to `## [Unreleased]` in CHANGELOG.md
//     --summary    write a Markdown summary (for the PR body)
//   Prints the entries either way. Removals are marked **Breaking:**.

import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const METADATA = 'src/lib/generated/metadata.ts'
const TYPES = 'src/lib/generated/types.ts'

/** At most this many union values are spelled out per entry. */
const MAX_VALUES = 12

function option(name) {
  const index = process.argv.indexOf(name)
  if (index === -1) return undefined
  const value = process.argv[index + 1]
  if (!value || value.startsWith('--')) throw new Error(`[api-diff] ${name} needs a value`)
  return value
}

/** Throws on generated text this parser does not understand, instead of misreporting it. */
function expectFormat(condition, message) {
  if (!condition) throw new Error(`[api-diff] unexpected generated format: ${message}`)
}

/** The `{ name: type }` members of `export interface <name> {` in the types file. */
function interfaceMembers(typesSource, name) {
  const block = new RegExp(
    `^export interface ${name}(?: extends [^{]*)? \\{\\n([\\s\\S]*?)^\\}`,
    'm',
  ).exec(typesSource)
  if (!block) return null
  const members = new Map()
  for (const line of block[1].split('\n')) {
    if (line.trim() === '' || line.trim().startsWith('/**') || line.trim().startsWith('*')) continue
    const member = /^ {2}(?:readonly )?(\w+)(\?)?(\(\))?: (.+)$/.exec(line)
    expectFormat(member, `${name}: "${line.trim()}"`)
    members.set(member[3] ? `${member[1]}()` : member[1], member[4].trim())
  }
  return members
}

/**
 * Parses the generated files into `exportName -> { tag, props, events, slots, methods }`:
 * props and events map their names to types, methods are the element's methods and
 * readonly members (`showOverlay()`, `files`).
 */
export function parseApi(metadataSource, typesSource) {
  const api = new Map()
  for (const [, exportName, body] of metadataSource.matchAll(
    /^export const (S\w+)Meta: ComponentMeta = \{\n([\s\S]*?)^\}/gm,
  )) {
    const name = exportName.slice(1)
    const tag = /tagName: "([^"]+)"/.exec(body)?.[1]
    expectFormat(tag, `${exportName}Meta has no tagName`)
    const list = (key) => {
      const line = new RegExp(`^ {2}${key}: (\\[.*\\]),$`, 'm').exec(body)
      expectFormat(line, `${exportName}Meta has no one-line ${key}`)
      return JSON.parse(line[1])
    }
    const propTypes = interfaceMembers(typesSource, `${name}Props`)
    expectFormat(propTypes, `no ${name}Props interface`)
    const props = new Map()
    for (const [, prop] of body.matchAll(/\{ name: "([^"]+)"/g)) {
      expectFormat(propTypes.has(prop), `${name}Props has no type for "${prop}"`)
      props.set(prop, propTypes.get(prop))
    }
    const eventTypes = interfaceMembers(typesSource, `${name}Events`) ?? new Map()
    const events = new Map(list('events').map((event) => [event, eventTypes.get(event) ?? '']))
    const element = interfaceMembers(typesSource, `${name}Element`) ?? new Map()
    const methods = [...element.keys()]
    api.set(exportName, { tag, props, events, slots: list('slots'), methods })
  }
  expectFormat(api.size > 0, 'no components found')
  return api
}

/** Splits a plain union into its string literals and the rest, or null when it is not plain. */
function unionParts(type) {
  if (/[<>(){}`[\]]/.test(type)) return null
  const parts = type.split(' | ').map((part) => part.trim())
  return {
    literals: parts.filter((part) => /^"[^"]*"$/.test(part)).map((part) => part.slice(1, -1)),
    rest: parts.filter((part) => !/^"[^"]*"$/.test(part)),
  }
}

function spell(values) {
  const shown = values.slice(0, MAX_VALUES).map((value) => `\`"${value}"\``)
  const more = values.length - shown.length
  return more > 0 ? `${shown.join(', ')} and ${more} more` : shown.join(', ')
}

/** A Markdown code span for any text (a longer fence when it holds a backtick), cut at 200. */
function inline(text) {
  const shown = text.length > 200 ? `${text.slice(0, 200)}…` : text
  return shown.includes('`') ? `\`\` ${shown} \`\`` : `\`${shown}\``
}

const code = (names) => names.map(inline).join(', ')
const slotName = (slot) => (slot === '' ? 'default' : slot)

/** Returns `{ kind, text }` entries for the CHANGELOG, in a stable order. */
export function diffApi(before, after) {
  const entries = []
  const add = (kind, text) => entries.push({ kind, text })

  for (const [name, next] of after) {
    const prev = before.get(name)
    if (!prev) {
      add('Added', `\`${name}\` wrapper for \`<${next.tag}>\`.`)
      continue
    }
    const gained = (a, b) => {
      const known = new Set(b)
      return [...a].filter((item) => !known.has(item))
    }
    const addedProps = gained(next.props.keys(), prev.props.keys())
    const removedProps = gained(prev.props.keys(), next.props.keys())
    const addedEvents = gained(next.events.keys(), prev.events.keys())
    const removedEvents = gained(prev.events.keys(), next.events.keys())
    const addedSlots = gained(next.slots, prev.slots).map(slotName)
    const removedSlots = gained(prev.slots, next.slots).map(slotName)
    const addedMethods = gained(next.methods, prev.methods)
    const removedMethods = gained(prev.methods, next.methods)

    if (addedProps.length > 0) add('Added', `\`${name}\`: prop ${code(addedProps)}.`)
    if (addedEvents.length > 0) add('Added', `\`${name}\`: event ${code(addedEvents)}.`)
    if (addedSlots.length > 0) add('Added', `\`${name}\`: slot ${code(addedSlots)}.`)
    if (addedMethods.length > 0) add('Added', `\`${name}\`: element member ${code(addedMethods)}.`)
    if (removedProps.length > 0)
      add('Removed', `**Breaking:** \`${name}\`: prop ${code(removedProps)} removed.`)
    if (removedEvents.length > 0)
      add('Removed', `**Breaking:** \`${name}\`: event ${code(removedEvents)} removed.`)
    if (removedSlots.length > 0)
      add('Removed', `**Breaking:** \`${name}\`: slot ${code(removedSlots)} removed.`)
    if (removedMethods.length > 0)
      add('Removed', `**Breaking:** \`${name}\`: element member ${code(removedMethods)} removed.`)

    for (const [prop, type] of next.props) {
      const old = prev.props.get(prop)
      if (old === undefined || old === type) continue
      const oldParts = unionParts(old)
      const newParts = unionParts(type)
      if (oldParts && newParts && (oldParts.literals.length > 0 || newParts.literals.length > 0)) {
        const gainedValues = gained(newParts.literals, oldParts.literals)
        const lostValues = gained(oldParts.literals, newParts.literals)
        if (gainedValues.length > 0)
          add('Added', `\`${name}\` \`${prop}\`: ${spell(gainedValues)}.`)
        if (lostValues.length > 0)
          add('Removed', `**Breaking:** \`${name}\` \`${prop}\`: ${spell(lostValues)} removed.`)
        const oldRest = oldParts.rest.join(' | ')
        const newRest = newParts.rest.join(' | ')
        if (oldRest !== newRest)
          add(
            'Changed',
            `\`${name}\` \`${prop}\`: also takes ${inline(newRest || 'no other type')} (was ${inline(oldRest || 'none')}).`,
          )
      } else {
        add('Changed', `\`${name}\` \`${prop}\`: type ${inline(old)} is now ${inline(type)}.`)
      }
    }
    for (const [event, type] of next.events) {
      const old = prev.events.get(event)
      if (old !== undefined && old !== type)
        add(
          'Changed',
          `\`${name}\` \`${event}\` event: type ${inline(old)} is now ${inline(type)}.`,
        )
    }
  }
  for (const [name, prev] of before) {
    if (!after.has(name)) {
      add('Removed', `**Breaking:** \`${name}\` wrapper — \`<${prev.tag}>\` was removed.`)
    }
  }
  return entries
}

const read = (file) => readFileSync(path.join(root, file), 'utf8')

function main() {
  const base = option('--base') ?? 'HEAD'
  const show = (file) =>
    execFileSync('git', ['show', `${base}:${file}`], { cwd: root, encoding: 'utf8' })
  const entries = diffApi(
    parseApi(show(METADATA), show(TYPES)),
    parseApi(read(METADATA), read(TYPES)),
  )

  for (const entry of entries) process.stdout.write(`${entry.kind}: ${entry.text}\n`)
  if (entries.length === 0) process.stdout.write('[api-diff] no API changes\n')

  if (process.argv.includes('--changelog')) {
    for (const entry of entries) {
      execFileSync(
        'node',
        [path.join(root, 'scripts/changelog.mjs'), 'add', entry.kind, entry.text],
        {
          cwd: root,
        },
      )
    }
  }
  const summary = option('--summary')
  if (summary) {
    const lines =
      entries.length === 0
        ? ['No wrapper API changes.']
        : entries.map((e) => `- ${e.kind}: ${e.text}`)
    writeFileSync(summary, `${lines.join('\n')}\n`)
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
