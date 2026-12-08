#!/usr/bin/env node
// Checks that the main `polaris-vue-elements` entry tree-shakes.
// Run after `npm run build:lib` (CI and the release workflow do).
//
// Usage: node scripts/check-bundle-size.mjs
//
// Bundles `import { SButton } from '<dist>'` with Vite (Rolldown), `vue` external and
// minified, and fails when the result is over LIMIT bytes: an app that imports one wrapper
// must not pay for all of them. Also prints the size of the whole entry for comparison.
// The bundle resolves `dist/index.js` through this repo's package.json, so its
// `sideEffects` field is part of what is checked.

import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { build } from 'vite'

import { createLog, fail, parseOptions, repoRoot, runIfMain } from './lib/cli.mjs'

const log = createLog(import.meta.url)

const distEntry = path.join(repoRoot, 'dist', 'index.js')
const tmpDir = path.join(repoRoot, 'node_modules', '.tmp', 'check-bundle-size')
const LIMIT = 12 * 1024

async function bundleSize(name, code) {
  const entry = path.join(tmpDir, `${name}.js`)
  writeFileSync(entry, code)
  const output = await build({
    configFile: false,
    logLevel: 'silent',
    publicDir: false,
    root: tmpDir,
    build: {
      write: false,
      minify: true,
      sourcemap: false,
      lib: { entry, formats: ['es'], fileName: name },
      rollupOptions: { external: ['vue'] },
    },
  })
  const outputs = Array.isArray(output) ? output : [output]
  let bytes = 0
  for (const result of outputs) {
    for (const chunk of result.output) {
      if (chunk.type === 'chunk') bytes += Buffer.byteLength(chunk.code)
    }
  }
  return bytes
}

const kb = (bytes) => `${(bytes / 1024).toFixed(2)} kB`

/** @param {string[]} argv */
export async function main(argv) {
  parseOptions(argv)
  rmSync(tmpDir, { recursive: true, force: true })
  mkdirSync(tmpDir, { recursive: true })
  try {
    const single = await bundleSize(
      'single',
      `export { SButton } from ${JSON.stringify(distEntry)}\n`,
    )
    const full = await bundleSize('full', `export * from ${JSON.stringify(distEntry)}\n`)
    log.info(
      `{ SButton }: ${kb(single)} minified (limit ${kb(LIMIT)}); full entry: ${kb(full)} minified`,
    )
    if (single > LIMIT) {
      fail(
        `importing only SButton bundles ${kb(single)}, over the ${kb(LIMIT)} limit: the main entry no longer tree-shakes.`,
      )
    }
  } finally {
    rmSync(tmpDir, { recursive: true, force: true })
  }
}

await runIfMain(import.meta.url, main)
