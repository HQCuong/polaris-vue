#!/usr/bin/env node
// Generates src/lib/generated/* from @shopify/polaris-types' Custom Elements Manifest,
// and tokens/tokens.css from the committed tokens/tokens.json.
//
// Usage: node scripts/generate.mjs
//
// This script must be deterministic and idempotent: running it twice in a row must
// produce zero diff. It fails loudly (non-zero exit, clear message) if the manifest
// shape doesn't match what the generator assumes, so a Shopify update that changes the
// schema is caught immediately instead of silently producing bad output.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { API_FILE, buildApi, renderApiJson } from './lib/api.mjs'
import { assert, createLog, fail, parseOptions, repoRoot, runIfMain } from './lib/cli.mjs'
import { loadComponentModel } from './lib/manifest.mjs'
import { createPropertyTypeChecker } from './lib/polaris-prop-types.mjs'
import { renderTokensCss } from './lib/tokens.mjs'
import {
  renderComponents,
  renderElements,
  renderMetadata,
  renderTypes,
  resolveTypes,
} from './lib/wrappers.mjs'

const log = createLog(import.meta.url)

/**
 * The text of every generated wrapper file, keyed by its path relative to the repo root.
 * Reads the installed manifest and @shopify/polaris-types' declarations; writes nothing.
 *
 * @param {string} [root] repository root
 * @returns {{ files: Record<string, string>, components: number, droppedMembers: string[], unknownProps: string[] }}
 */
export function renderWrapperFiles(root = repoRoot) {
  const model = loadComponentModel(root)
  const { components, unknownProps } = resolveTypes(
    model.components,
    createPropertyTypeChecker(root),
  )
  const dir = 'src/lib/generated'
  return {
    files: {
      [`${dir}/metadata.ts`]: renderMetadata(components, model.version),
      [`${dir}/types.ts`]: renderTypes(components, model.version),
      [`${dir}/components.ts`]: renderComponents(components, model.version),
      [`${dir}/elements.ts`]: renderElements(components, model.version),
      [`${dir}/manifest-hash.json`]:
        JSON.stringify({ hash: model.hash, version: model.version }, null, 2) + '\n',
      // The same API as data, for scripts/api-diff.mjs (not part of the npm package).
      [API_FILE]: renderApiJson(buildApi(components)),
    },
    components: components.length,
    droppedMembers: model.droppedMembers,
    unknownProps,
  }
}

/** Step 1: src/lib/generated/*, from the manifest. */
function writeWrappers() {
  const { files, components, droppedMembers, unknownProps } = renderWrapperFiles()
  const outDir = path.join(repoRoot, 'src', 'lib', 'generated')
  mkdirSync(outDir, { recursive: true })
  for (const [file, text] of Object.entries(files)) writeFileSync(path.join(repoRoot, file), text)

  // The polaris-types sync workflow copies this warning into the PR body: it reads the
  // log from here up to the "wrote" line below.
  if (unknownProps.length > 0) {
    log.warn(
      `${unknownProps.length} prop(s) typed \`unknown\`: their manifest type has no embeddable form and is not a string type. Add a conversion in convertTypeText (scripts/lib/wrappers.mjs) for:\n  ${unknownProps.join('\n  ')}`,
    )
  }
  log.info(`wrote ${components} components to ${path.relative(repoRoot, outDir)}`)
  log.info(`left out of the props (readonly or children): ${droppedMembers.join(', ')}`)
}

/**
 * Step 2: tokens/tokens.css, from the committed tokens/tokens.json. Offline; extracting
 * tokens.json from the Polaris CDN is a separate script, `node scripts/extract-tokens.mjs`.
 */
function writeTokensCss() {
  const tokensDir = path.join(repoRoot, 'tokens')
  let tokensDoc
  try {
    tokensDoc = JSON.parse(readFileSync(path.join(tokensDir, 'tokens.json'), 'utf8'))
  } catch (error) {
    fail(`could not read tokens/tokens.json: ${error.message}. Run node scripts/extract-tokens.mjs`)
  }
  assert(
    typeof tokensDoc.source === 'string' &&
      tokensDoc.tokens &&
      typeof tokensDoc.tokens === 'object',
    'tokens/tokens.json must have "source" and "tokens"',
  )
  writeFileSync(path.join(tokensDir, 'tokens.css'), renderTokensCss(tokensDoc))
  log.info(`wrote ${Object.keys(tokensDoc.tokens).length} tokens to tokens/tokens.css`)
}

/** @param {string[]} argv */
export function main(argv) {
  parseOptions(argv)
  writeWrappers()
  writeTokensCss()
}

await runIfMain(import.meta.url, main)
