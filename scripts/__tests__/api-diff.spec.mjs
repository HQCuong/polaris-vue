import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { diffApi, parseApi } from '../api-diff.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const read = (file) => readFileSync(path.join(root, 'src/lib/generated', file), 'utf8')

/** Generated-file text for one component, in the shape scripts/generate.mjs writes. */
function files({ name = 'Button', tag = 's-button', props = {}, events = [], slots = [''] }) {
  const metadata = `export const S${name}Meta: ComponentMeta = {
  tagName: "${tag}",
  props: [
${Object.keys(props)
  .map((prop) => `    { name: "${prop}", attribute: "${prop}", kind: "attribute" },`)
  .join('\n')}
  ],
  events: ${JSON.stringify(events)},
  slots: ${JSON.stringify(slots)},
}
`
  const types = `export interface ${name}Props {
${Object.entries(props)
  .map(([prop, type]) => `  /** original manifest type: x */\n  ${prop}?: ${type}`)
  .join('\n')}
}
`
  return [metadata, types]
}

const diff = (before, after) => diffApi(parseApi(...files(before)), parseApi(...files(after)))

describe('api-diff', () => {
  it('reads every generated component, with its props, events and slots', () => {
    const api = parseApi(read('metadata.ts'), read('types.ts'))
    expect(api.size).toBe(62)
    const modal = api.get('SModal')
    expect(modal.tag).toBe('s-modal')
    expect(modal.props.get('heading')).toBe('string')
    expect([...modal.events.keys()]).toContain('aftershow')
    expect(modal.methods).toContain('showOverlay()')
    expect(modal.slots).toContain('primary-action')
    expect(diffApi(api, api)).toEqual([])
  })

  it('lists added and removed props, events and slots', () => {
    const before = { props: { a: 'string', gone: 'string' }, events: ['click'], slots: ['', 'old'] }
    const after = { props: { a: 'string', b: 'boolean' }, events: ['focus'], slots: ['', 'new'] }
    expect(diff(before, after)).toEqual([
      { kind: 'Added', text: '`SButton`: prop `b`.' },
      { kind: 'Added', text: '`SButton`: event `focus`.' },
      { kind: 'Added', text: '`SButton`: slot `new`.' },
      { kind: 'Removed', text: '**Breaking:** `SButton`: prop `gone` removed.' },
      { kind: 'Removed', text: '**Breaking:** `SButton`: event `click` removed.' },
      { kind: 'Removed', text: '**Breaking:** `SButton`: slot `old` removed.' },
    ])
  })

  it('lists values added to and removed from a union, and other type changes', () => {
    const before = { props: { tone: '"auto" | "critical"', size: 'string' } }
    const after = { props: { tone: '"auto" | "success"', size: 'number' } }
    expect(diff(before, after)).toEqual([
      { kind: 'Added', text: '`SButton` `tone`: `"success"`.' },
      { kind: 'Removed', text: '**Breaking:** `SButton` `tone`: `"critical"` removed.' },
      { kind: 'Changed', text: '`SButton` `size`: type `string` is now `number`.' },
    ])
  })

  it('lists added and removed components', () => {
    const before = parseApi(...files({ name: 'Old', tag: 's-old' }))
    const after = parseApi(...files({ name: 'New', tag: 's-new' }))
    expect(diffApi(before, after)).toEqual([
      { kind: 'Added', text: '`SNew` wrapper for `<s-new>`.' },
      { kind: 'Removed', text: '**Breaking:** `SOld` wrapper — `<s-old>` was removed.' },
    ])
  })

  it('shortens a long list of new union values', () => {
    const values = Array.from({ length: 20 }, (_, i) => `"v${i}"`)
    const [entry] = diff(
      { props: { icon: values.slice(0, 1).join(' | ') } },
      { props: { icon: values.join(' | ') } },
    )
    expect(entry.text).toMatch(/and 7 more\.$/)
  })

  it('keeps a change to a huge union short', () => {
    const icons = Array.from({ length: 500 }, (_, i) => `"icon-${i}"`).join(' | ')
    const entries = diff(
      { props: { icon: icons } },
      { props: { icon: `${icons} | (string & {})` } },
    )
    expect(entries).toHaveLength(1)
    expect(entries[0].text.length).toBeLessThan(600)
  })

  it('lists literal changes and the other members of a mixed union apart', () => {
    expect(
      diff({ props: { size: '"a" | "b"' } }, { props: { size: '"a" | "c" | number' } }),
    ).toEqual([
      { kind: 'Added', text: '`SButton` `size`: `"c"`.' },
      { kind: 'Removed', text: '**Breaking:** `SButton` `size`: `"b"` removed.' },
      { kind: 'Changed', text: '`SButton` `size`: also takes `number` (was `none`).' },
    ])
  })

  it('uses a longer code span for a type with a backtick', () => {
    const [entry] = diff({ props: { w: 'string' } }, { props: { w: '`${number}px`' } })
    expect(entry.text).toBe('`SButton` `w`: type `string` is now `` `${number}px` ``.')
  })

  it('reports element members and event types', () => {
    const element = (members) =>
      `export interface ButtonElement extends Omit<HTMLElement, keyof ButtonProps>, Required<ButtonProps> {\n${members}\n}\n`
    const events = (type) => `export interface ButtonEvents {\n  click: ${type}\n}\n`
    const [metaBefore, typesBefore] = files({ events: ['click'] })
    const [metaAfter, typesAfter] = files({ events: ['click'] })
    const before = parseApi(
      metaBefore,
      typesBefore + events('MouseEvent') + element('  showOverlay(): void'),
    )
    const after = parseApi(
      metaAfter,
      typesAfter + events('PointerEvent') + element('  readonly files: readonly File[]'),
    )
    expect(diffApi(before, after)).toEqual([
      { kind: 'Added', text: '`SButton`: element member `files`.' },
      { kind: 'Removed', text: '**Breaking:** `SButton`: element member `showOverlay()` removed.' },
      {
        kind: 'Changed',
        text: '`SButton` `click` event: type `MouseEvent` is now `PointerEvent`.',
      },
    ])
  })

  it('throws on a generated format it does not understand', () => {
    const [metadata, types] = files({ props: { a: 'string' } })
    expect(() => parseApi(metadata, types.replace('a?: string', 'a?:\n    string'))).toThrow(
      /unexpected generated format/,
    )
    expect(() => parseApi(metadata.replace('events: [],', 'events: [\n  ],'), types)).toThrow(
      /one-line events/,
    )
  })
})
