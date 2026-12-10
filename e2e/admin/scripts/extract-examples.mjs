// Copies the code of the "## Examples" sections of docs/app-bridge/*.md into
// e2e/admin/src/examples/, so that the admin E2E suite type-checks and runs the code the
// docs show, not a hand copy.
//
//   node scripts/extract-examples.mjs          # write the files
//   node scripts/extract-examples.mjs --check  # fail if the files differ from the docs
//
// One directory per example: src/examples/<page>/<anchor>/, where <anchor> is the
// `{#example-...}` id of the example's `###` heading. A block with a file label
// (```vue [RatesTable.vue]) keeps that name; an unlabelled block is DocsExample.vue or
// example.ts. The code is written as it stands in the docs, after one header line that
// names its source. src/examples/index.ts lists every example with a lazy import of each of
// its files, and src/examples/manifest.json lists the files this script owns. Other files in
// those directories are hand-written support files (pages that an example imports but the
// docs do not show); this script leaves them alone.

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { createLog, fail, parseOptions, repoRoot, runIfMain } from '../../../scripts/lib/cli.mjs'

/** The docs pages with examples, in the order of the docs sidebar. */
export const PAGES = ['modal', 'save-bar', 'title-bar', 'app-window', 'nav-menu', 'use-app-bridge']

/** The directory the files are written to, relative to the repository root. */
export const OUT_DIR = 'e2e/admin/src/examples'

const INDEX_FILE = 'index.ts'
const MANIFEST_FILE = 'manifest.json'
const COMMAND = 'npm run examples'

/**
 * A JavaScript string literal for generated code. JSON.stringify alone leaves `<`, `>`
 * and the U+2028/U+2029 line separators as they are; escaping them keeps the literal
 * safe wherever the generated module ends up (CodeQL js/bad-code-sanitization).
 *
 * @param {string} value
 */
export function jsString(value) {
  return JSON.stringify(value).replace(
    /[<>\u2028\u2029]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`,
  )
}

/**
 * @typedef {{ name: string, lang: 'vue' | 'ts', code: string }} ExampleFile
 * @typedef {{ page: string, anchor: string, title: string, files: ExampleFile[] }} Example
 */

/**
 * The examples of one docs page: every `###` heading with an `{#example-...}` id under
 * `## Examples`, with its `vue` and `ts` code blocks. An example without code (prose only)
 * has no files.
 *
 * @param {string} page the page name, such as `modal`
 * @param {string} markdown
 * @returns {Example[]}
 */
export function parseExamples(page, markdown) {
  const lines = markdown.split('\n')
  const where = (index) => `docs/app-bridge/${page}.md:${index + 1}`
  /** @type {Example[]} */
  const examples = []
  let inExamples = false
  /** @type {Example | null} */
  let current = null

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (line.startsWith('## ')) {
      inExamples = /^## Examples\b/.test(line)
      current = null
      continue
    }
    if (!inExamples) continue

    const heading = /^### (.+?) \{#([\w-]+)\}\s*$/.exec(line)
    if (heading) {
      current = { page, anchor: heading[2], title: heading[1], files: [] }
      examples.push(current)
      continue
    }
    if (line.startsWith('### ')) fail(`${where(i)}: an example heading needs an {#example-...} id`)

    if (!line.startsWith('```')) continue
    // Only the fences this script reads: a block it skipped (```js, ```vue{2},
    // ```vue:line-numbers, ````) would be docs code that the suite never runs.
    const fence = /^```(vue|ts)(?: \[([^\]]+)\])?\s*$/.exec(line)
    if (!fence) {
      fail(
        `${where(i)}: under "## Examples", a code block must open with \`\`\`vue or \`\`\`ts, ` +
          `optionally followed by a [File.vue] label; got ${JSON.stringify(line)}`,
      )
    }
    const end = lines.findIndex((next, index) => index > i && /^```\s*$/.test(next))
    if (end === -1) fail(`${where(i)}: this code block is not closed`)
    const [, lang, label] = fence
    if (!current) fail(`${where(i)}: a code block under "## Examples" before any ### heading`)
    const name = label ?? (lang === 'vue' ? 'DocsExample.vue' : 'example.ts')
    if (!/^[\w-]+\.(vue|ts)$/.test(name)) fail(`${where(i)}: unexpected file label "${name}"`)
    if (current.files.some((file) => file.name === name)) {
      fail(`${where(i)}: two blocks of #${current.anchor} would both be ${name}; label them`)
    }
    current.files.push({ name, lang, code: lines.slice(i + 1, end).join('\n') + '\n' })
    i = end
  }
  return examples
}

/** Every example of every page, read from docs/app-bridge/. */
export function readExamples(root = repoRoot) {
  return PAGES.flatMap((page) =>
    parseExamples(page, readFileSync(path.join(root, 'docs/app-bridge', `${page}.md`), 'utf8')),
  )
}

/** @param {Example} example @param {ExampleFile} file */
function header(example, file) {
  const text =
    `GENERATED from docs/app-bridge/${example.page}.md#${example.anchor} by ` +
    `e2e/admin/scripts/extract-examples.mjs. Do not edit: change the docs, then \`${COMMAND}\`.`
  return file.lang === 'vue' ? `<!-- ${text} -->\n` : `// ${text}\n`
}

/** @param {Example[]} examples */
function renderIndex(examples) {
  const entries = examples
    .filter((example) => example.files.length > 0)
    .map((example) => {
      const dir = `./${example.page}/${example.anchor}`
      const files = example.files
        .map((file) => {
          // TypeScript resolves a .ts module without its extension, a .vue module with it.
          const specifier = `${dir}/${file.name.replace(/\.ts$/, '')}`
          return `      ${jsString(file.name)}: () => import(${jsString(specifier)}),`
        })
        .join('\n')
      return (
        `  ${jsString(`${example.page}/${example.anchor}`)}: {\n` +
        `    page: ${jsString(example.page)},\n` +
        `    anchor: ${jsString(example.anchor)},\n` +
        `    title: ${jsString(example.title)},\n` +
        `    files: {\n${files}\n    },\n` +
        `  },`
      )
    })
    .join('\n')
  const withoutCode = examples
    .filter((example) => example.files.length === 0)
    .map((example) => `  ${jsString(`${example.page}/${example.anchor}`)},`)
    .join('\n')
  return (
    `// GENERATED from the "## Examples" sections of docs/app-bridge/*.md by\n` +
    `// e2e/admin/scripts/extract-examples.mjs. Do not edit: change the docs, then \`${COMMAND}\`.\n\n` +
    `/** Every docs example with code, by "<page>/<anchor>", with a lazy import of each file. */\n` +
    `export const examples = {\n${entries}\n} as const\n\n` +
    `/** Docs examples that are prose only: nothing to run. */\n` +
    `export const examplesWithoutCode = [\n${withoutCode}\n] as const\n`
  )
}

/**
 * The files this script owns, by path relative to OUT_DIR, with their content.
 *
 * @param {Example[]} [examples]
 * @returns {Record<string, string>}
 */
export function renderExampleFiles(examples = readExamples()) {
  /** @type {Record<string, string>} */
  const files = {}
  for (const example of examples) {
    for (const file of example.files) {
      files[`${example.page}/${example.anchor}/${file.name}`] = header(example, file) + file.code
    }
  }
  files[INDEX_FILE] = renderIndex(examples)
  files[MANIFEST_FILE] =
    JSON.stringify({ generated: [...Object.keys(files), MANIFEST_FILE].toSorted() }, null, 2) + '\n'
  return files
}

/** The files the last run wrote, from the manifest on disk. */
function previousFiles(outDir) {
  const manifest = path.join(outDir, MANIFEST_FILE)
  if (!existsSync(manifest)) return []
  return /** @type {{ generated: string[] }} */ (JSON.parse(readFileSync(manifest, 'utf8')))
    .generated
}

/**
 * How the files on disk differ from the docs: one line per file, empty when up to date.
 *
 * @param {string} [root]
 * @returns {string[]}
 */
export function staleExampleFiles(root = repoRoot) {
  const outDir = path.join(root, OUT_DIR)
  const expected = renderExampleFiles(readExamples(root))
  const problems = []
  for (const [file, content] of Object.entries(expected)) {
    const target = path.join(outDir, file)
    if (!existsSync(target)) problems.push(`${file}: missing`)
    else if (readFileSync(target, 'utf8') !== content)
      problems.push(`${file}: differs from the docs`)
  }
  for (const file of previousFiles(outDir)) {
    if (!(file in expected)) problems.push(`${file}: no longer in the docs`)
  }
  return problems
}

/** Writes the files and removes those of an earlier run that the docs no longer have. */
export function writeExampleFiles(root = repoRoot) {
  const outDir = path.join(root, OUT_DIR)
  const files = renderExampleFiles(readExamples(root))
  for (const file of previousFiles(outDir)) {
    if (!(file in files)) rmSync(path.join(outDir, file), { force: true })
  }
  for (const [file, content] of Object.entries(files)) {
    const target = path.join(outDir, file)
    mkdirSync(path.dirname(target), { recursive: true })
    writeFileSync(target, content)
  }
  return Object.keys(files)
}

/** @param {string[]} argv */
export function main(argv) {
  const { values } = parseOptions(argv, { check: { type: 'boolean' } })
  const log = createLog(import.meta.url)
  if (values.check) {
    const problems = staleExampleFiles()
    if (problems.length > 0) {
      fail(
        `${OUT_DIR} is out of date with docs/app-bridge (run \`${COMMAND}\` in e2e/admin):\n  ` +
          problems.join('\n  '),
      )
    }
    log.info(`${OUT_DIR} matches docs/app-bridge`)
    return
  }
  const written = writeExampleFiles()
  log.info(`wrote ${written.length} files to ${OUT_DIR}`)
}

await runIfMain(import.meta.url, main)
