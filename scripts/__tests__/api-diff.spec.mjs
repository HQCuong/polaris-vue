import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { renderWrapperFiles } from '../generate.mjs'
import { API_FILE, buildApi, diffApi, parseApiJson, renderApiJson } from '../lib/api.mjs'
import { repoRoot } from '../lib/cli.mjs'

/** An API with one component, in the shape of src/lib/generated/api.json. */
function api({
  name = 'Button',
  tag = 's-button',
  props = {},
  events = {},
  slots = [''],
  methods = [],
}) {
  return { [`S${name}`]: { tag, props, events, slots, methods } }
}

const diff = (before, after) => diffApi(api(before), api(after))

describe('api.json', () => {
  const committed = readFileSync(path.join(repoRoot, API_FILE), 'utf8')

  it('lists every generated component, with its props, events, slots and members', () => {
    const current = parseApiJson(committed)
    expect(Object.keys(current)).toHaveLength(62)
    const modal = current.SModal
    expect(modal.tag).toBe('s-modal')
    expect(modal.props.heading).toBe('string')
    expect(Object.keys(modal.events)).toContain('aftershow')
    expect(modal.methods).toContain('showOverlay()')
    expect(modal.slots).toContain('primary-action')
    expect(current.SDropZone.methods).toContain('files')
    expect(diffApi(current, current)).toEqual([])
  })

  it('is up to date with the generator (run `npm run generate`)', () => {
    expect(committed).toBe(renderWrapperFiles().files[API_FILE])
  })

  it('agrees with the generated TypeScript', () => {
    const types = readFileSync(path.join(repoRoot, 'src/lib/generated/types.ts'), 'utf8')
    const metadata = readFileSync(path.join(repoRoot, 'src/lib/generated/metadata.ts'), 'utf8')
    for (const [name, component] of Object.entries(parseApiJson(committed))) {
      expect(metadata).toContain(
        `export const ${name}Meta: ComponentMeta = {\n  tagName: "${component.tag}",`,
      )
      for (const [prop, type] of Object.entries(component.props)) {
        expect(types).toContain(`  ${prop}?: ${type}\n`)
      }
    }
  })

  it('takes the written type of each member, and names methods with ()', () => {
    const typed = {
      tagName: 's-x',
      exportName: 'SX',
      props: [{ name: 'a', type: 'Alias', converted: { ts: 'unknown' } }],
      events: [{ name: 'click', type: 'CustomEvent', converted: { ts: 'MouseEvent' } }],
      slots: [{ name: '' }, { name: 'aside' }],
      methods: [{ name: 'show', converted: { ts: '(): void' } }],
      readonlyMembers: [{ name: 'files', converted: { ts: 'readonly File[]' } }],
    }
    const built = buildApi([typed])
    expect(built).toEqual({
      SX: {
        tag: 's-x',
        props: { a: 'unknown' },
        events: { click: 'MouseEvent' },
        slots: ['', 'aside'],
        methods: ['files', 'show()'],
      },
    })
    expect(parseApiJson(renderApiJson(built))).toEqual(built)
  })

  it('rejects text that is not an api.json', () => {
    expect(() => parseApiJson('export const x = 1', 'HEAD:api.json')).toThrow(
      /HEAD:api\.json is not valid JSON/,
    )
    expect(() => parseApiJson('{}')).toThrow(/has no "components"/)
    expect(() => parseApiJson('{"components":{"SX":{"tag":"s-x"}}}')).toThrow(/"SX" is not/)
  })
})

describe('diffApi', () => {
  it('lists added and removed props, events and slots', () => {
    const before = {
      props: { a: 'string', gone: 'string' },
      events: { click: 'MouseEvent' },
      slots: ['', 'old'],
    }
    const after = {
      props: { a: 'string', b: 'boolean' },
      events: { focus: 'FocusEvent' },
      slots: ['', 'new'],
    }
    expect(diff(before, after)).toEqual([
      { kind: 'Added', text: '`SButton`: prop `b`.' },
      { kind: 'Added', text: '`SButton`: event `focus`.' },
      { kind: 'Added', text: '`SButton`: slot `new`.' },
      { kind: 'Removed', text: '**Breaking:** `SButton`: prop `gone` removed.' },
      { kind: 'Removed', text: '**Breaking:** `SButton`: event `click` removed.' },
      { kind: 'Removed', text: '**Breaking:** `SButton`: slot `old` removed.' },
    ])
  })

  it('names the default slot', () => {
    expect(diff({ slots: [] }, { slots: [''] })).toEqual([
      { kind: 'Added', text: '`SButton`: slot `default`.' },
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
    const before = api({ name: 'Old', tag: 's-old' })
    const after = api({ name: 'New', tag: 's-new' })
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
    const before = { events: { click: 'MouseEvent' }, methods: ['showOverlay()'] }
    const after = { events: { click: 'PointerEvent' }, methods: ['files'] }
    expect(diff(before, after)).toEqual([
      { kind: 'Added', text: '`SButton`: element member `files`.' },
      { kind: 'Removed', text: '**Breaking:** `SButton`: element member `showOverlay()` removed.' },
      {
        kind: 'Changed',
        text: '`SButton` `click` event: type `MouseEvent` is now `PointerEvent`.',
      },
    ])
  })

  it('does not mistake an inherited object key for a component or prop', () => {
    expect(diff({ props: {} }, { props: { constructor: 'string', toString: 'string' } })).toEqual([
      { kind: 'Added', text: '`SButton`: prop `constructor`, `toString`.' },
    ])
  })
})
