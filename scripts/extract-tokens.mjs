#!/usr/bin/env node
// Extracts Polaris CSS variables (design tokens) from the Polaris web components runtime
// into tokens/tokens.json. `npm run generate` then renders tokens/tokens.css from it.
//
// Usage:
//   node scripts/extract-tokens.mjs [<url-or-file>] [--summary <file>]
//
//   <url-or-file>  polaris-N.js to read. Defaults to the CDN build whose major matches
//                  @shopify/polaris-types in package.json:
//                  https://cdn.shopify.com/shopifycloud/polaris-<major>.js
//                  A local file is recorded in tokens.json under the default CDN URL.
//   --summary      Also write the Markdown diff summary (for the sync PR body) to <file>.
//
// Network access is only needed here; generation from tokens.json is offline. Exits
// non-zero, without touching tokens.json, when the extraction looks broken (fewer than
// MIN_BASE_TOKENS base tokens, a >20% drop versus the committed file, or CSS that fails
// to parse) so a runtime format change can never silently wipe the tokens.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { createLog, fail, parseOptions, repoRoot, runIfMain } from './lib/cli.mjs'
import { groupTokens } from './lib/token-groups.mjs'
import { diffSummary, extractTokens, guardTokens } from './lib/tokens.mjs'

const log = createLog(import.meta.url)

const tokensJsonPath = path.join(repoRoot, 'tokens', 'tokens.json')

function defaultSourceUrl() {
  const pkg = JSON.parse(readFileSync(path.join(repoRoot, 'package.json'), 'utf8'))
  const range = pkg.devDependencies?.['@shopify/polaris-types']
  const major = /\d+/.exec(range ?? '')?.[0]
  if (!major) fail(`can't read the @shopify/polaris-types major from package.json ("${range}")`)
  return `https://cdn.shopify.com/shopifycloud/polaris-${major}.js`
}

const isUrl = (value) => /^https?:\/\//.test(value)

/** @param {string[]} argv */
export async function main(argv) {
  const { values, positionals } = parseOptions(
    argv,
    { summary: { type: 'string' } },
    { positionals: true },
  )
  if (positionals.length > 1) fail(`expected one <url-or-file>, got ${positionals.length}`)
  const [input] = positionals
  const source = input && isUrl(input) ? input : defaultSourceUrl()

  let js
  if (input && !isUrl(input)) {
    try {
      js = readFileSync(input, 'utf8')
    } catch (error) {
      fail(`could not read ${input}: ${error.message}`)
    }
  } else {
    const response = await fetch(source)
    if (!response.ok) fail(`GET ${source} failed: ${response.status} ${response.statusText}`)
    js = await response.text()
  }

  let extraction
  try {
    extraction = extractTokens(js)
  } catch (error) {
    fail(`could not parse ${source}: ${error.message}`)
  }
  if (extraction.parseErrors.length > 0) {
    fail(`CSS parse errors in ${source}:\n  ${extraction.parseErrors.join('\n  ')}`)
  }

  const previous = existsSync(tokensJsonPath)
    ? JSON.parse(readFileSync(tokensJsonPath, 'utf8'))
    : undefined

  guardTokens(extraction.tokens, previous?.tokens)

  const doc = { source, tokens: extraction.tokens, themes: extraction.themes }
  mkdirSync(path.dirname(tokensJsonPath), { recursive: true })
  writeFileSync(tokensJsonPath, `${JSON.stringify(doc, null, 2)}\n`)

  const { markdown } = diffSummary(previous, doc)
  if (values.summary) writeFileSync(values.summary, markdown)

  log.info(`${source} (build hash: ${extraction.hash ?? 'none'})`)
  log.info(`${Object.keys(doc.tokens).length} base tokens`)
  for (const [group, entries] of groupTokens(doc.tokens)) {
    process.stdout.write(`  ${group}: ${entries.length}\n`)
  }
  for (const [theme, decls] of Object.entries(doc.themes)) {
    const aliases = extraction.themeAliases[theme] ?? []
    log.info(
      `theme ${theme}${aliases.length ? ` (also ${aliases.join(', ')})` : ''}: ${Object.keys(decls).length} overrides`,
    )
  }
  log.info(
    `${extraction.conditional.length} declarations inside @media/@supports not merged (progressive enhancements such as P3 colors)`,
  )
  if (extraction.unresolved.length > 0) {
    log.info(`internal refs without fallback: ${extraction.unresolved.join(', ')}`)
  }
  process.stdout.write(`\n${markdown}`)
}

await runIfMain(import.meta.url, main)
