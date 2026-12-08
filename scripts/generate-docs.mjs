#!/usr/bin/env node
// Generates the docs that follow from the code: the component reference
// (docs/components/*.md, its translations and sidebars) from @shopify/polaris-types'
// Custom Elements Manifest, the same model `scripts/generate.mjs` renders the wrappers
// from; the App Bridge types reference; the token migration lists; and the generated
// blocks inside AGENTS.md and docs/css-variables/*.md.
//
// Usage: node scripts/generate-docs.mjs
//
// This script must be deterministic and idempotent: running it twice in a row must
// produce zero diff. It fails loudly (non-zero exit, clear message) if the manifest
// shape doesn't match what the generator assumes, so a Shopify update that changes the
// schema is caught immediately instead of silently producing bad docs.
//
// This file only orchestrates. The pieces: scripts/lib/manifest.mjs (the component
// model), scripts/data/ (categories, summaries), docs/locales/<code>/generator.mjs (the
// strings of each locale, English included), scripts/lib/docs/ (rendering).

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { CATEGORIES } from './data/categories.mjs'
import { SUMMARIES } from './data/summaries.mjs'
import { writeAppBridgeTypes } from './generate-app-bridge-types.mjs'
import { assert, createLog, fail, parseOptions, repoRoot, runIfMain } from './lib/cli.mjs'
import {
  agentsBlocks,
  cssVariablesBlocks,
  migrationBlocks,
  replaceGeneratedBlocks,
} from './lib/docs/blocks.mjs'
import { loadLocales } from './lib/docs/locales.mjs'
import { toDocsComponents, validateDocsData } from './lib/docs/model.mjs'
import {
  renderComponentPage,
  renderComponentsIndex,
  renderSidebar,
  validateRenderTags,
} from './lib/docs/render.mjs'
import { loadComponentModel } from './lib/manifest.mjs'
import { polarisTokensMigration } from './lib/polaris-tokens-migration.mjs'

const log = createLog(import.meta.url)

const relative = (file) => path.relative(repoRoot, file)

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch (error) {
    fail(`could not read ${file}: ${error.message}`)
  }
}

/** Step 1: the component pages, index and sidebar of every locale. */
function writeComponentPages(locales, site) {
  for (const loc of locales) {
    mkdirSync(loc.componentsDir, { recursive: true })
    for (const component of site.components) {
      writeFileSync(
        path.join(loc.componentsDir, `${component.tagName}.md`),
        renderComponentPage(component, loc, site),
      )
    }

    mkdirSync(path.dirname(loc.sidebarPath), { recursive: true })
    writeFileSync(loc.sidebarPath, renderSidebar(loc, site))

    const indexPath = path.join(loc.componentsDir, 'index.md')
    writeFileSync(indexPath, renderComponentsIndex(loc, site))

    const untranslated = loc.untranslated?.size
      ? ` (${loc.untranslated.size} Shopify descriptions not yet translated, shown in English)`
      : ''
    log.info(
      `${loc.code}: wrote ${site.components.length} component pages in ${site.categories.length} categories to ${relative(loc.componentsDir)}, plus ${relative(indexPath)} and ${relative(loc.sidebarPath)}${untranslated}`,
    )
  }
}

/** Step 3: docs/css-variables/migration.md's "Migrating from @shopify/polaris-tokens" lists. */
function writeTokensMigration() {
  const migrationPath = path.join(repoRoot, 'docs', '.vitepress', 'polaris-tokens-migration.json')
  const migration = polarisTokensMigration(repoRoot)
  writeFileSync(migrationPath, JSON.stringify(migration, null, 2) + '\n')
  log.info(
    `${relative(migrationPath)}: ${migration.shared} shared, ${migration.legacyOnly.length} only in ${migration.package} ${migration.version}, ${migration.runtimeOnly.length} new`,
  )
  return migration
}

/** Rewrites the generated blocks of one hand-written file, when they changed. */
function writeGeneratedBlocks(file, blocks) {
  const text = readFileSync(file, 'utf8')
  const next = replaceGeneratedBlocks(text, blocks, relative(file))
  if (next !== text) writeFileSync(file, next)
}

/** @param {string[]} argv */
export async function main(argv) {
  parseOptions(argv)

  const model = loadComponentModel()
  const packageName = readJson(path.join(repoRoot, 'package.json')).name
  assert(
    typeof packageName === 'string' && packageName.length > 0,
    'root package.json is missing a "name" field',
  )
  validateDocsData(model.components, { categories: CATEGORIES, summaries: SUMMARIES })
  validateRenderTags(model.components)

  const locales = await loadLocales({
    repoRoot,
    components: model.components,
    summaries: SUMMARIES,
  })
  const site = {
    components: toDocsComponents(model.components),
    categories: CATEGORIES,
    version: model.version,
    packageName,
  }

  writeComponentPages(locales, site)

  // Step 2: docs/app-bridge/types/ and its translations, plus the type -> page and
  // anchor map the docs' markdown-it plugin links inline code with.
  writeAppBridgeTypes({ packageName, locales })

  const migration = writeTokensMigration()

  // Step 4: generated blocks in hand-written files.
  writeGeneratedBlocks(
    path.join(repoRoot, 'AGENTS.md'),
    agentsBlocks({ components: model.components, categories: CATEGORIES, summaries: SUMMARIES }),
  )
  const cssDir = path.join(repoRoot, 'docs', 'css-variables')
  writeGeneratedBlocks(
    path.join(cssDir, 'reference.md'),
    cssVariablesBlocks(readJson(path.join(repoRoot, 'tokens', 'tokens.json'))),
  )
  const enTheme = readJson(path.join(repoRoot, 'docs', 'locales', 'en', 'theme.json'))
  writeGeneratedBlocks(
    path.join(cssDir, 'migration.md'),
    migrationBlocks(migration, enTheme.cssVariables),
  )
  log.info('AGENTS.md component list and the LLM-only lists in docs/css-variables/ are up to date')
}

await runIfMain(import.meta.url, main)
