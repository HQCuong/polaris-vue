// Generated blocks inside hand-written files (AGENTS.md, docs/css-variables/*.md).
//
// Each block sits between `<!-- BEGIN GENERATED: <name> -->` and
// `<!-- END GENERATED: <name> -->`; only the lines in between are rewritten. No I/O:
// scripts/generate-docs.mjs reads and writes the files.

import { assert } from '../cli.mjs'
import { codeSpan, escapeTableCell } from '../markdown.mjs'
import { groupTokens } from '../token-groups.mjs'
import { categoryComponents } from './render.mjs'

/**
 * Returns `text` with the body of every generated block replaced. Fails when the file
 * and `blocks` do not name the same blocks, so neither can drift silently.
 *
 * @param {string} text the file's content
 * @param {Record<string, string>} blocks block name -> new body
 * @param {string} label the file's name, for error messages
 */
export function replaceGeneratedBlocks(text, blocks, label) {
  const names = [...text.matchAll(/<!-- BEGIN GENERATED: (.+?) -->/g)].map((m) => m[1])
  const missing = Object.keys(blocks).filter((name) => !names.includes(name))
  const unknown = names.filter((name) => !(name in blocks))
  assert(
    missing.length === 0,
    `${label} has no "<!-- BEGIN GENERATED: …" block for: ${missing.join(', ')}`,
  )
  assert(
    unknown.length === 0,
    `${label} has generated blocks nothing writes: ${unknown.join(', ')}. Remove them.`,
  )
  let next = text
  for (const [name, body] of Object.entries(blocks)) {
    const begin = `<!-- BEGIN GENERATED: ${name} -->`
    const end = `<!-- END GENERATED: ${name} -->`
    const start = next.indexOf(begin)
    const stop = next.indexOf(end, start)
    assert(
      start !== -1 && stop !== -1 && next.indexOf(begin, start + 1) === -1,
      `${label} must have exactly one "${begin}" … "${end}" pair`,
    )
    next = `${next.slice(0, start + begin.length)}\n\n${body.trim()}\n\n${next.slice(stop)}`
  }
  return next
}

// <llm-only> content is kept only in the Markdown copies the docs build writes for LLMs
// (vitepress-plugin-llms, English pages); the HTML pages never show it.
const llmOnly = (lines) => ['<llm-only>', '', ...lines, '', '</llm-only>'].join('\n')

/**
 * AGENTS.md (shipped in the npm package): every component with its tag, the same
 * one-line summary as its docs page, and its v-model binding, grouped by category.
 *
 * @param {object} data
 * @param {import('../manifest.mjs').Component[]} data.components
 * @param {import('./model.mjs').Category[]} data.categories
 * @param {Record<string, string>} data.summaries
 * @returns {Record<string, string>} block name -> body
 */
export function agentsBlocks({ components, categories, summaries }) {
  const lines = [
    `All ${components.length} wrappers, grouped the way Shopify's reference groups them. Reference for each: \`https://polaris-vue-elements.dev/components/<tag>.md\`.`,
    '',
  ]
  for (const category of categories) {
    lines.push(
      `### ${category.text}`,
      '',
      '| Component | Tag | v-model | What it is |',
      '| --- | --- | --- | --- |',
    )
    for (const c of categoryComponents(category, components)) {
      lines.push(
        `| \`${c.exportName}\` | \`<${c.tagName}>\` | ${c.vModel ? `\`${c.vModel.prop}\` / \`${c.vModel.event}\`` : ''} | ${escapeTableCell(summaries[c.tagName])} |`,
      )
    }
    lines.push('')
  }
  return { components: lines.join('\n') }
}

/**
 * docs/css-variables/reference.md renders its lists with Vue components, which the
 * Markdown copies for LLMs can't run, so each group's list is written out under the
 * component too.
 *
 * @param {{ tokens: Record<string, string>, themes?: Record<string, Record<string, string>> }} tokensDoc tokens/tokens.json
 * @returns {Record<string, string>} block name -> body
 */
export function cssVariablesBlocks(tokensDoc) {
  const adminNext = tokensDoc.themes?.['admin-next'] ?? {}
  return Object.fromEntries(
    groupTokens(tokensDoc.tokens).map(([group, entries]) => [
      `css-variables ${group}`,
      llmOnly(
        entries.map(([name, value]) => {
          const next = adminNext[name]
          return `- ${codeSpan(name)}: ${codeSpan(value)}${next !== undefined && next !== value ? ` (admin-next: ${codeSpan(next)})` : ''}`
        }),
      ),
    ]),
  )
}

// Fills the `{name}` placeholders of a theme.json string.
const fill = (template, values) => template.replace(/\{(\w+)\}/g, (_, key) => String(values[key]))

/**
 * docs/css-variables/migration.md: the lists its Vue component renders, for the Markdown
 * copy.
 *
 * @param {ReturnType<typeof import('../polaris-tokens-migration.mjs').polarisTokensMigration>} migration
 * @param {Record<string, string>} strings `cssVariables` of docs/locales/en/theme.json
 * @returns {Record<string, string>} block name -> body
 */
export function migrationBlocks(migration, strings) {
  const migrationValues = { package: migration.package, version: migration.version }
  return {
    'migration lists': llmOnly([
      fill(strings.migrationShared, { count: migration.shared }),
      '',
      `${fill(strings.migrationLegacyOnly, { ...migrationValues, count: migration.legacyOnly.length })}:`,
      '',
      ...migration.legacyOnly.map((name) => `- ${codeSpan(name)}`),
      '',
      `${fill(strings.migrationRuntimeOnly, { ...migrationValues, count: migration.runtimeOnly.length })}:`,
      '',
      ...migration.runtimeOnly.map((name) => `- ${codeSpan(name)}`),
    ]),
  }
}
