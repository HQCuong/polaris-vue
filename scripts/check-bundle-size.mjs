#!/usr/bin/env node
// Checks that the main `polaris-vue-elements` entry tree-shakes.
// Run after `npm run build:lib` (CI and the release workflow do).
//
// Bundles `import { SButton } from '<dist>'` with Vite (Rolldown), `vue` external and
// minified, and fails when the result is over LIMIT bytes: an app that imports one wrapper
// must not pay for all of them. Also prints the size of the whole entry for comparison.
// The bundle resolves `dist/index.js` through this repo's package.json, so its
// `sideEffects` field is part of what is checked.

import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distEntry = path.join(root, 'dist', 'index.js')
const tmpDir = path.join(root, 'node_modules', '.tmp', 'check-bundle-size')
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

rmSync(tmpDir, { recursive: true, force: true })
mkdirSync(tmpDir, { recursive: true })
try {
  const single = await bundleSize(
    'single',
    `export { SButton } from ${JSON.stringify(distEntry)}\n`,
  )
  const full = await bundleSize('full', `export * from ${JSON.stringify(distEntry)}\n`)
  process.stdout.write(
    `[check-bundle-size] { SButton }: ${kb(single)} minified (limit ${kb(LIMIT)}); full entry: ${kb(full)} minified\n`,
  )
  if (single > LIMIT) {
    console.error(
      `[check-bundle-size] importing only SButton bundles ${kb(single)}, over the ${kb(LIMIT)} limit: the main entry no longer tree-shakes.`,
    )
    process.exitCode = 1
  }
} finally {
  rmSync(tmpDir, { recursive: true, force: true })
}
