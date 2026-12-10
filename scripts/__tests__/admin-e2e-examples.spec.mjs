import { describe, expect, it } from 'vitest'
import {
  PAGES,
  parseExamples,
  readExamples,
  staleExampleFiles,
  jsString,
} from '../../e2e/admin/scripts/extract-examples.mjs'

// The admin E2E harness runs the code of the "## Examples" sections of docs/app-bridge/*.md
// from e2e/admin/src/examples/, which e2e/admin/scripts/extract-examples.mjs writes.

describe('admin E2E copies of the App Bridge docs examples', () => {
  it('are up to date with docs/app-bridge (run `npm run examples` in e2e/admin)', () => {
    expect(staleExampleFiles()).toEqual([])
  })

  it('cover every page, and every example has a unique anchor', () => {
    const examples = readExamples()
    expect(new Set(examples.map((example) => example.page))).toEqual(new Set(PAGES))
    const ids = examples.map((example) => `${example.page}/${example.anchor}`)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.every((id) => /\/example-[\w-]+$/.test(id))).toBe(true)
  })

  it('reads labelled and unlabelled blocks, and only those under "## Examples"', () => {
    const markdown = [
      '## Usage',
      '```vue',
      '<template>not an example</template>',
      '```',
      '## Examples {#examples}',
      '### One file {#example-one}',
      '```vue',
      '<template>one</template>',
      '```',
      '### A group {#example-group}',
      '::: code-group',
      '```ts [useThing.ts]',
      'export const thing = 1',
      '```',
      '```vue [Thing.vue]',
      '<template>thing</template>',
      '```',
      ':::',
      '### Prose only {#example-prose}',
      'Only text.',
      '## Props',
      '```ts',
      'not an example',
      '```',
    ].join('\n')
    expect(parseExamples('page', markdown)).toEqual([
      {
        page: 'page',
        anchor: 'example-one',
        title: 'One file',
        files: [{ name: 'DocsExample.vue', lang: 'vue', code: '<template>one</template>\n' }],
      },
      {
        page: 'page',
        anchor: 'example-group',
        title: 'A group',
        files: [
          { name: 'useThing.ts', lang: 'ts', code: 'export const thing = 1\n' },
          { name: 'Thing.vue', lang: 'vue', code: '<template>thing</template>\n' },
        ],
      },
      { page: 'page', anchor: 'example-prose', title: 'Prose only', files: [] },
    ])
  })

  it('rejects an example heading without an id', () => {
    expect(() => parseExamples('page', '## Examples\n### No id\n')).toThrow(/needs an \{#example/)
  })

  // A block the extractor skipped would be docs code that the suite never runs.
  it.each([
    ['a highlight', '```vue{2}'],
    ['line numbers', '```vue:line-numbers'],
    ['another language', '```js'],
    ['html', '```html'],
    ['no language', '```'],
    ['four backticks', '````vue'],
    ['a label without a space', '```vue[App.vue]'],
  ])('rejects an opening fence with %s', (_name, fence) => {
    const markdown = ['## Examples', '### One {#example-one}', fence, 'code', '```'].join('\n')
    expect(() => parseExamples('page', markdown)).toThrow(/must open with ```vue or ```ts/)
  })

  it('closes a block at a bare fence (trailing spaces allowed), not at a ``` line with more text', () => {
    const markdown = [
      '## Examples',
      '### One {#example-one}',
      '```ts',
      'const md = `',
      '```js`',
      '```  ',
      'after',
    ].join('\n')
    expect(parseExamples('page', markdown)[0]?.files[0]?.code).toBe('const md = `\n```js`\n')
  })

  it('rejects a block that is not closed', () => {
    const markdown = ['## Examples', '### One {#example-one}', '```vue', '<template />'].join('\n')
    expect(() => parseExamples('page', markdown)).toThrow(/is not closed/)
  })

  it('still ignores other code blocks outside "## Examples"', () => {
    const markdown = ['## Usage', '```sh', 'npm i', '```', '## Examples', 'Text.'].join('\n')
    expect(parseExamples('page', markdown)).toEqual([])
  })
})

describe('jsString', () => {
  it('is a JSON string literal with <, > and U+2028/U+2029 escaped', () => {
    expect(jsString('modal/example-confirm-delete')).toBe('"modal/example-confirm-delete"')
    const literal = jsString('a</script>\u2028b\u2029"c')
    expect(literal).not.toMatch(/[<>\u2028\u2029]/)
    expect(JSON.parse(literal)).toBe('a</script>\u2028b\u2029"c')
  })
})
