import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { createPropertyTypeChecker } from '../polaris-prop-types.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const check = createPropertyTypeChecker(root)

describe('polaris-prop-types', () => {
  it('keeps string for string-shaped Polaris types', () => {
    expect(
      check('s-box', 'padding', 'MaybeResponsive<MaybeAllValuesShorthandProperty<PaddingKeyword>>'),
    ).toBe('string')
    expect(check('s-image', 'aspectRatio', '`${number}` | `${number}/${number}`')).toBe('string')
  })

  it('keeps string for an any that the manifest also says (label, details, error)', () => {
    expect(check('s-text-field', 'label', 'any')).toBe('string')
  })

  it('does not narrow a non-string type to string', () => {
    expect(check('s-choice-list', 'values', 'string[]')).toEqual({
      unknown: 'its type is string[]',
    })
  })

  it('reports an any the manifest does not say, and a missing property or tag', () => {
    expect(check('s-text-field', 'label', 'SomeAlias')).toEqual({
      unknown: 'its type resolved to any',
    })
    expect(check('s-text-field', 'nope', 'Alias')).toEqual({
      unknown: '<s-text-field> has no property "nope"',
    })
    expect(check('s-nope', 'x', 'Alias')).toEqual({
      unknown: '<s-nope> is not in HTMLElementTagNameMap',
    })
  })
})
