import { describe, expect, it } from 'vitest'
import { ScriptError } from '../lib/cli.mjs'
import {
  buildComponentModel,
  loadComponentModel,
  readManifest,
  toComponentName,
  toPascalCase,
} from '../lib/manifest.mjs'

const field = (name, text, extra = {}) => ({ kind: 'field', name, type: { text }, ...extra })

/** A manifest with the given component declarations. */
const manifest = (...declarations) => ({ modules: [{ declarations }] })

const textField = {
  tagName: 's-text-field',
  name: 'TextField',
  members: [
    field('value', 'string', { description: '  The value. See [docs](/docs/x).  ' }),
    field('defaultValue', 'string'),
    field('disabled', 'boolean'),
    field('details', 'string[]'),
    field('focus', '() => void', { description: 'Focuses it.' }),
    field('files', 'readonly File[]'),
    field('locked', 'string', { readonly: true }),
    field('children', 'any'),
    field('secret', 'string', { privacy: 'private' }),
    field('flag', 'boolean', { static: true }),
    field('[internals]', 'unknown'),
    { kind: 'method', name: 'ignored' },
  ],
  attributes: [
    { name: 'value', fieldName: 'value' },
    { name: 'value', fieldName: 'defaultValue' },
    { name: 'disabled', fieldName: 'disabled' },
  ],
  events: [{ name: 'input', type: { text: 'CustomEvent' } }, { name: 'custom' }],
  slots: [{ name: 'accessory', description: 'An accessory.' }, { description: 'Content.' }],
}
const options = {
  vModel: { 's-text-field': { prop: 'value', event: 'input' } },
  extraSlots: { 's-text-field': [{ name: 'extra', description: 'Extra.' }] },
}
const build = (declaration = textField, opts = options) =>
  buildComponentModel(manifest(declaration), opts)

describe('names', () => {
  it('derives export names from tags', () => {
    expect(toPascalCase('table-header-row')).toBe('TableHeaderRow')
    expect(toComponentName('s-button-group')).toBe('SButtonGroup')
    expect(() => toComponentName('ui-modal')).toThrow(ScriptError)
  })
})

describe('buildComponentModel', () => {
  const { components, droppedMembers } = build()
  const [component] = components

  it('names the component', () => {
    expect(component).toMatchObject({
      tagName: 's-text-field',
      exportName: 'STextField',
      typeName: 'TextField',
      vModel: { prop: 'value', event: 'input' },
    })
  })

  it('keeps public instance fields as props, sorted, with their attribute and kind', () => {
    expect(component.props).toEqual([
      {
        name: 'defaultValue',
        attribute: 'value',
        type: 'string',
        kind: 'attribute',
        description: '',
        forceAttribute: true,
      },
      { name: 'details', attribute: null, type: 'string[]', kind: 'property', description: '' },
      {
        name: 'disabled',
        attribute: 'disabled',
        type: 'boolean',
        kind: 'boolean',
        description: '',
      },
      {
        name: 'value',
        attribute: 'value',
        type: 'string',
        // The v-model prop is always delivered as a property.
        kind: 'property',
        description: 'The value. See [docs](/docs/x).',
      },
    ])
  })

  it('routes function-typed fields to methods and readonly ones out of the props', () => {
    expect(component.methods).toEqual([
      { name: 'focus', type: '() => void', description: 'Focuses it.' },
    ])
    expect(component.readonlyMembers).toEqual([
      { name: 'files', type: 'readonly File[]' },
      { name: 'locked', type: 'string' },
    ])
    expect(droppedMembers).toEqual([
      's-text-field files',
      's-text-field locked',
      's-text-field children',
    ])
  })

  it('types native DOM events and defaults a missing event type', () => {
    expect(component.events).toEqual([
      { name: 'custom', type: 'CustomEvent' },
      { name: 'input', type: 'Event' },
    ])
  })

  it('adds the extra slots, once, and sorts the default slot first', () => {
    expect(component.slots).toEqual([
      { name: '', description: 'Content.' },
      { name: 'accessory', description: 'An accessory.' },
      { name: 'extra', description: 'Extra.' },
    ])
    const again = build(textField, {
      ...options,
      extraSlots: { 's-text-field': [{ name: 'accessory', description: 'Ours.' }] },
    })
    expect(again.components[0].slots.map((s) => s.description)).toEqual([
      'Content.',
      'An accessory.',
    ])
  })

  it('sorts components by tag and skips declarations without a tag', () => {
    const model = buildComponentModel(
      manifest(
        { tagName: 's-b', name: 'B' },
        { name: 'NotAnElement' },
        { tagName: 's-a', name: 'A' },
      ),
      { vModel: {}, extraSlots: {} },
    )
    expect(model.components.map((c) => c.tagName)).toEqual(['s-a', 's-b'])
    expect(model.components[0]).toMatchObject({ props: [], events: [], slots: [], methods: [] })
  })

  it('fails on a manifest it does not understand', () => {
    const none = { vModel: {}, extraSlots: {} }
    expect(() => buildComponentModel({}, none)).toThrow(/modules is not an array/)
    expect(() => buildComponentModel(manifest({ name: 'X' }), none)).toThrow(/no components/)
    expect(() => buildComponentModel(manifest({ tagName: 's-x' }), none)).toThrow(
      /"s-x" is missing a name/,
    )
    expect(() => buildComponentModel(manifest({ tagName: 'x-y', name: 'Y' }), none)).toThrow(
      /does not start with "s-"/,
    )
    expect(() =>
      buildComponentModel(
        manifest({ tagName: 's-a-b', name: 'One' }, { tagName: 's-a--b', name: 'Two' }),
        none,
      ),
    ).toThrow(/duplicate export name "SAB"/)
    expect(() => build({ ...textField, events: [{}] })).toThrow(/event with no name/)
  })

  it('fails on a v-model override the manifest does not back', () => {
    expect(() =>
      build(textField, {
        ...options,
        vModel: { 's-text-field': { prop: 'nope', event: 'input' } },
      }),
    ).toThrow(/binds v-model of "s-text-field" to "nope"/)
    expect(() =>
      build(textField, { ...options, vModel: { 's-gone': { prop: 'value', event: 'input' } } }),
    ).toThrow(/unknown tag "s-gone"/)
  })

  it('fails when two props share an attribute and neither is the default of the other', () => {
    const clash = {
      ...textField,
      members: [field('a', 'string'), field('b', 'string')],
      attributes: [
        { name: 'x', fieldName: 'a' },
        { name: 'x', fieldName: 'b' },
      ],
    }
    expect(() => build(clash, { vModel: {}, extraSlots: {} })).toThrow(/share attribute "x"/)
  })
})

describe('the installed manifest', () => {
  it('loads as one model, with the manifest hash and version', () => {
    const model = loadComponentModel()
    const { hash, version } = readManifest()
    expect(model.hash).toBe(hash)
    expect(model.hash).toMatch(/^[0-9a-f]{64}$/)
    expect(model.version).toBe(version)
    expect(model.components).toHaveLength(62)
    const page = model.components.find((c) => c.tagName === 's-page')
    // From scripts/data/extra-slots.mjs.
    expect(page.slots.map((s) => s.name)).toContain('accessory')
    const choiceList = model.components.find((c) => c.tagName === 's-choice-list')
    expect(choiceList.vModel).toEqual({ prop: 'values', event: 'change' })
  })
})
