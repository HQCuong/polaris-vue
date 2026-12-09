#!/usr/bin/env node
// Type-checks a small consumer app against the packed package, the way users install it.
// Run after `npm run build:lib` (CI does).
//
// Usage: node scripts/check-packed-types.mjs [--tarball <file>]
//   --tarball  check an existing tarball instead of packing the repo (for example a
//              published version)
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

import { createLog, fail, parseOptions, repoRoot, runIfMain } from './lib/cli.mjs'

const log = createLog(import.meta.url)

const dir = path.join(repoRoot, '.packed-check')
const pkgDir = path.join(dir, 'node_modules', 'polaris-vue-elements')

// The consumer app.
const CONSUMER_FILES = {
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
  <!-- app-bridge/elements adds App Bridge's rel="home" to the raw s-link -->
  <s-app-nav>
    <s-link href="/app" rel="home">Home</s-link>
  </s-app-nav>
</template>
`,

  // Checked on its own (see `soloChecks` below): an app that uses the App Bridge
  // components without the opt-in raw-tag types, whose augmentations would otherwise
  // leak in from entries.ts.
  'AppBridge.vue': `
<script setup lang="ts">
import { ref } from 'vue'
import { Modal, SaveBar, TitleBar } from 'polaris-vue-elements/app-bridge'

const open = ref(false)
function save(): void {}
</script>

<template>
  <SaveBar id="bar" v-model:open="open">
    <button variant="primary" :loading="false" @click="save">Save</button>
    <button>Discard</button>
  </SaveBar>
  <Modal id="m" v-model:open="open">
    <TitleBar title="Title">
      <a variant="breadcrumb" href="/">Back</a>
      <button variant="primary" tone="critical">Delete</button>
    </TitleBar>
  </Modal>
  <!-- @vue-expect-error variant takes App Bridge's values only -->
  <button variant="bogus">Bad</button>
</template>
`,

  // The main entry alone does not bring App Bridge's button attributes (or anything else
  // from App Bridge): checked on its own, like AppBridge.vue.
  'MainOnly.vue': `
<script setup lang="ts">
import { SButton } from 'polaris-vue-elements'
</script>

<template>
  <SButton variant="primary">Polaris</SButton>
  <!-- @vue-expect-error only polaris-vue-elements/app-bridge adds variant to <button> -->
  <button variant="primary">Native</button>
</template>
`,
}

// The consumer is type-checked once per resolution mode.
const MODES = [
  { module: 'nodenext', moduleResolution: 'nodenext' },
  { module: 'node16', moduleResolution: 'node16' },
  { module: 'esnext', moduleResolution: 'bundler' },
]

/** @param {string[]} argv */
export function main(argv) {
  const { values } = parseOptions(argv, { tarball: { type: 'string' } })

  rmSync(dir, { recursive: true, force: true })
  mkdirSync(pkgDir, { recursive: true })

  const tarball = values.tarball
    ? path.resolve(values.tarball)
    : path.join(
        dir,
        JSON.parse(
          execFileSync('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', dir], {
            cwd: repoRoot,
            encoding: 'utf8',
          }),
        )[0].filename,
      )
  if (!existsSync(tarball)) fail(`${tarball} does not exist`)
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
  // A relative import of a `.ts` file points at a source the package does not ship (the
  // declaration emit writes one when `allowImportingTsExtensions` is on).
  const sourceSpecifier =
    /(?:\bfrom\s*|\bimport\s*\(\s*)["'](\.{1,2}\/[^"'\s]*(?<!\.d)\.[cm]?ts)["']/g
  function walk(folder) {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const file = path.join(folder, entry.name)
      if (entry.isDirectory()) walk(file)
      else if (/\.(?:js|mjs|d\.ts)$/.test(entry.name)) {
        const text = readFileSync(file, 'utf8')
        for (const [, name] of text.matchAll(sourceSpecifier)) {
          problems.push(`${path.relative(pkgDir, file)} imports "${name}", a source file`)
        }
        for (const [, name] of text.matchAll(specifier)) {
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

  for (const [name, content] of Object.entries(CONSUMER_FILES)) {
    writeFileSync(path.join(dir, name), content)
  }

  const vueTsc = path.join(repoRoot, 'node_modules', '.bin', 'vue-tsc')
  const failed = []
  const soloChecks = [
    { name: 'app-bridge-only', include: ['AppBridge.vue'], mode: MODES[0] },
    { name: 'app-bridge-only-bundler', include: ['AppBridge.vue'], mode: MODES[2] },
    { name: 'main-only', include: ['MainOnly.vue'], mode: MODES[0] },
  ]
  const runs = [
    ...MODES.map((mode) => ({
      name: mode.moduleResolution,
      include: ['entries.ts', 'App.vue'],
      mode,
    })),
    ...soloChecks,
  ]
  for (const { name: runName, include, mode } of runs) {
    const config = `tsconfig.${runName}.json`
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
        include,
      }),
    )
    try {
      execFileSync(vueTsc, ['-p', config], { cwd: dir, encoding: 'utf8', stdio: 'pipe' })
      log.info(`${runName}: ok`)
    } catch (error) {
      failed.push(runName)
      log.warn(
        `${runName}: FAILED\n${String(error.stdout || '') + String(error.stderr || '') || error.message}`,
      )
    }
  }

  if (failed.length > 0 || problems.length > 0) {
    // `.packed-check` is kept for a look; it is ignored by git, eslint and oxlint.
    if (failed.length > 0) problems.push(`the packed package fails under: ${failed.join(', ')}`)
    fail(problems.join('\n'))
  }
  rmSync(dir, { recursive: true, force: true })
  log.info(`ok (${path.basename(tarball)}, ${MODES.length} resolution modes)`)
}

await runIfMain(import.meta.url, main)
