#!/usr/bin/env node
// Type-checks a small consumer app against the packed package, the way users install it.
// Run after `npm run build:lib` (CI does).
//
// The tests in src/ type-check the sources; this checks what `npm pack` ships: the
// `exports` map, the declaration files and the relative import paths inside them. A
// declaration that only resolves under one `moduleResolution` (0.8.1 failed under
// `nodenext`) or a template type that rejects valid code under `strictTemplates` shows
// up here.
//
// The tarball is unpacked into `.packed-check/node_modules/polaris-vue-elements`, inside
// the repo, so `vue`, `vue-tsc` and `@shopify/app-bridge-types` resolve from the repo's
// own node_modules: no network. The consumer is type-checked once per resolution mode.

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dir = path.join(root, '.packed-check')
const pkgDir = path.join(dir, 'node_modules', 'polaris-vue-elements')

rmSync(dir, { recursive: true, force: true })
mkdirSync(pkgDir, { recursive: true })

// `--tarball <file>` checks an existing tarball instead (for example a published version).
const given = process.argv.indexOf('--tarball')
const tarball =
  given === -1
    ? path.join(
        dir,
        JSON.parse(
          execFileSync('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', dir], {
            cwd: root,
            encoding: 'utf8',
          }),
        )[0].filename,
      )
    : path.resolve(process.argv[given + 1])
execFileSync('tar', ['-xzf', tarball, '-C', pkgDir, '--strip-components=1'])

const problems = []
const pkg = JSON.parse(readFileSync(path.join(pkgDir, 'package.json'), 'utf8'))

// Every `exports` target is in the package (runtime files and CSS too, which vue-tsc
// never opens).
for (const [entry, target] of Object.entries(pkg.exports)) {
  const targets = typeof target === 'string' ? [target] : Object.values(target)
  for (const file of new Set(targets)) {
    if (!existsSync(path.join(pkgDir, file)))
      problems.push(`exports["${entry}"]: ${file} is missing`)
  }
}

// Every bare import in the shipped code is a dependency or peer dependency. The consumer
// below resolves packages from the repo's node_modules, so it would not notice a dev-only
// one, which users do not have.
const allowed = new Set([
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.peerDependencies ?? {}),
])
const specifier =
  /(?:\bfrom\s*|\bimport\s+|\bimport\s*\(\s*|\brequire\s*\(\s*|reference\s+types=)["']([^"'\s./][^"'\s]*)["']/g
function walk(folder) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const file = path.join(folder, entry.name)
    if (entry.isDirectory()) walk(file)
    else if (/\.(?:js|mjs|d\.ts)$/.test(entry.name)) {
      for (const [, name] of readFileSync(file, 'utf8').matchAll(specifier)) {
        const bare = name.startsWith('@')
          ? name.split('/').slice(0, 2).join('/')
          : name.split('/')[0]
        if (!allowed.has(bare) && !bare.startsWith('node:')) {
          problems.push(`${path.relative(pkgDir, file)} imports "${name}", not a dependency`)
        }
      }
    }
  }
}
walk(path.join(pkgDir, 'dist'))

const files = {
  // An ESM app, as `moduleResolution: node16/nodenext` requires to import an ESM-only package.
  'package.json': JSON.stringify({ name: 'consumer', private: true, type: 'module' }),

  // Every entry resolves, with its exported types.
  'entries.ts': `
import { SButton, STextField, type ButtonProps, type ElementEvent } from 'polaris-vue-elements'
import type { TextFieldElement, ChoiceListElement } from 'polaris-vue-elements'
import { Modal, useAppBridge, type AppBridgeModalProps } from 'polaris-vue-elements/app-bridge'
import 'polaris-vue-elements/elements'
import 'polaris-vue-elements/app-bridge/elements'
import type { GlobalComponents } from 'vue'

export const components = [SButton, STextField, Modal, useAppBridge]
export type Used = [ButtonProps, AppBridgeModalProps, ElementEvent<Event, TextFieldElement>]

declare const field: TextFieldElement
declare const list: ChoiceListElement
// The raw-tag typings register the tags (fails with TS2339 if a declaration is lost).
export type RawTags = [GlobalComponents['s-text-field'], GlobalComponents['ui-modal']]

export const value: string = field.value
export const values: string[] = list.values
// Fails if the element types resolved to \`any\`.
// @ts-expect-error a string is not a choice list
export const wrong: ChoiceListElement = 'x'
`,

  // The template patterns the docs and AGENTS.md show, under strictTemplates.
  'App.vue': `
<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { SButton, SChoiceList, SChoice, SModal, SNumberField, STextField } from 'polaris-vue-elements'

const name = ref('')
const amount = ref<number | string>(0)
const picked = ref<string[]>([])
const modal = useTemplateRef<InstanceType<typeof SModal>>('modal')
</script>

<template>
  <STextField v-model="name" label="Name" />
  <STextField :value="name" @input="name = $event.currentTarget.value" label="Name" />
  <SNumberField v-model.number="amount" label="Amount" />
  <SChoiceList v-model="picked" label="Pick" multiple>
    <SChoice value="a">A</SChoice>
  </SChoiceList>
  <SButton class="x" aria-label="Open" data-test="open" @click="modal?.$el.showOverlay()">Open</SButton>
  <div v-for="i in 2" :key="i"><STextField :key="i" label="L" /></div>
  <SModal ref="modal" id="demo" heading="Demo" />
  <!-- @vue-expect-error maxLength is a number: fails if templates are not type-checked -->
  <STextField label="L" :maxLength="'3'" />
</template>
`,
}
for (const [name, content] of Object.entries(files)) writeFileSync(path.join(dir, name), content)

const modes = [
  { module: 'nodenext', moduleResolution: 'nodenext' },
  { module: 'node16', moduleResolution: 'node16' },
  { module: 'esnext', moduleResolution: 'bundler' },
]
const vueTsc = path.join(root, 'node_modules', '.bin', 'vue-tsc')
const failed = []
for (const mode of modes) {
  const config = `tsconfig.${mode.moduleResolution}.json`
  writeFileSync(
    path.join(dir, config),
    JSON.stringify({
      compilerOptions: {
        ...mode,
        target: 'es2022',
        strict: true,
        noEmit: true,
        skipLibCheck: false,
        types: [],
        lib: ['es2022', 'dom', 'dom.iterable'],
      },
      vueCompilerOptions: { strictTemplates: true },
      include: ['entries.ts', 'App.vue'],
    }),
  )
  try {
    execFileSync(vueTsc, ['-p', config], { cwd: dir, encoding: 'utf8', stdio: 'pipe' })
    process.stdout.write(`[check-packed-types] ${mode.moduleResolution}: ok\n`)
  } catch (error) {
    failed.push(mode.moduleResolution)
    console.error(`[check-packed-types] ${mode.moduleResolution}: FAILED`)
    console.error(String(error.stdout || '') + String(error.stderr || '') || error.message)
  }
}

for (const problem of problems) console.error(`[check-packed-types] ${problem}`)
if (failed.length > 0) {
  console.error(`[check-packed-types] the packed package fails under: ${failed.join(', ')}`)
}
if (failed.length > 0 || problems.length > 0) {
  // `.packed-check` is kept for a look; it is ignored by git, eslint and oxlint.
  process.exit(1)
}
rmSync(dir, { recursive: true, force: true })
process.stdout.write(
  `[check-packed-types] ok (${path.basename(tarball)}, ${modes.length} resolution modes)\n`,
)
