import {
  Comment,
  createCommentVNode,
  createVNode,
  defineComponent,
  Fragment,
  h,
  type VNode,
} from 'vue'
import { describe, expect, it } from 'vitest'
import { isBooleanOn as appBridgeIsBooleanOn } from '../app-bridge/SaveBar'
import { splitModalChildren } from '../app-bridge/splitModalChildren'
import { isBooleanOn as wrapperIsBooleanOn } from '../runtime/createWrapper'

// Unit tests for App Bridge helpers that the behaviour spec reaches only through a
// mounted component.

describe('isBooleanOn copy in SaveBar.ts', () => {
  // The copy exists so the app-bridge entry shares no module with the main entry
  // (scripts/check-dist-isolation.mjs). This keeps the two from drifting apart.
  it.each([
    [''],
    ['false'],
    ['true'],
    ['x'],
    [0],
    [1],
    [-1],
    [Number.NaN],
    [null],
    [undefined],
    [true],
    [false],
    [{}],
    [[]],
  ])('agrees with runtime/createWrapper.ts for %o', (value) => {
    expect(appBridgeIsBooleanOn(value)).toBe(wrapperIsBooleanOn(value))
  })
})

describe('splitModalChildren', () => {
  const TitleBarType = defineComponent({ name: 'title-bar-stand-in', render: () => null })
  const SaveBarType = defineComponent({ name: 'save-bar-stand-in', render: () => null })
  const split = (nodes: VNode[]) =>
    splitModalChildren(
      nodes,
      (type) => type === TitleBarType,
      (type) => type === SaveBarType,
    )

  it('flattens nested fragments and drops comment placeholders, keeping order', () => {
    const a = h('p', 'a')
    const b = h('p', 'b')
    const c = h('p', 'c')
    const d = h('p', 'd')
    const { titleBar, saveBar, content } = split([
      a,
      createCommentVNode('v-if'),
      h(Fragment, null, [b, h(Fragment, null, [c, createCommentVNode('v-if')])]),
      d,
    ])
    expect(content).toEqual([a, b, c, d])
    expect(content.some((node) => node.type === Comment || node.type === Fragment)).toBe(false)
    expect(titleBar).toBeUndefined()
    expect(saveBar).toBeUndefined()
  })

  it('finds title and save bars inside fragments, by component or by tag, keeping the last', () => {
    const firstTitle = h(TitleBarType)
    const lastTitle = h('ui-title-bar')
    const firstSave = h('ui-save-bar')
    const lastSave = h(SaveBarType)
    const body = h('p', 'body')
    const result = split([
      firstTitle,
      h(Fragment, null, [firstSave, body, h(Fragment, null, [lastTitle])]),
      lastSave,
    ])
    expect(result.titleBar).toBe(lastTitle)
    expect(result.saveBar).toBe(lastSave)
    expect(result.content).toEqual([body])
  })

  it('keeps a fragment whose children are not an array (a text fragment) as content', () => {
    const textFragment = createVNode(Fragment, null, 'text')
    expect(split([textFragment]).content).toEqual([textFragment])
  })
})
