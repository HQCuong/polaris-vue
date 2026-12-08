import { mount } from '@vue/test-utils'
import { Comment, Fragment, Text, createVNode, h, nextTick, reactive, type Component } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { SButton, SChoice, SModal, STextField } from '../generated/components'

// The runtime forwards any slot name, also one the manifest does not list; several tests
// use a made-up `x`, which the wrapper's types reject (they list the manifest's slots).
const AnySlotModal = SModal as unknown as Component

const slotted = (el: Element, name: string) => el.querySelectorAll(`[slot="${name}"]`)

describe('named slots', () => {
  it('assigns every element of a v-for Fragment to the slot', () => {
    const wrapper = mount(SModal, {
      slots: {
        'secondary-actions': () =>
          createVNode(Fragment, null, [
            h(SButton, { key: 'a' }, () => 'A'),
            h(SButton, { key: 'b' }, () => 'B'),
          ]),
      },
    })
    const found = slotted(wrapper.element, 'secondary-actions')
    expect(found).toHaveLength(2)
    expect(wrapper.element.querySelectorAll('s-button:not([slot])')).toHaveLength(0)
  })

  it('flattens nested multi-root fragments', () => {
    const wrapper = mount(AnySlotModal, {
      slots: {
        x: () => [
          createVNode(Fragment, null, [
            h('s-button', 'A'),
            createVNode(Fragment, null, [h('s-button', 'B')]),
          ]),
        ],
      },
    })
    expect(slotted(wrapper.element, 'x')).toHaveLength(2)
  })

  it('drops comment placeholders (v-if false)', () => {
    const wrapper = mount(AnySlotModal, {
      slots: { x: () => [createVNode(Comment, null, 'v-if'), h('s-button', 'A')] },
    })
    expect(wrapper.element.querySelectorAll('*')).toHaveLength(1)
    expect(slotted(wrapper.element, 'x')).toHaveLength(1)
  })

  it('renders nothing for a slot that is only a v-if=false placeholder', () => {
    const wrapper = mount(AnySlotModal, {
      slots: { x: () => [createVNode(Fragment, null, [createVNode(Comment, null, 'v-if')])] },
    })
    expect(wrapper.element.querySelectorAll('*')).toHaveLength(0)
  })

  it('wraps text-only slot content in a span with the slot attribute', () => {
    const wrapper = mount(SChoice, {
      props: { value: 'x' },
      slots: { default: () => 'Opt', details: () => createVNode(Text, null, 'Details text') },
    })
    const span = wrapper.element.querySelector('span[slot="details"]')
    expect(span?.textContent).toBe('Details text')
    expect(wrapper.element.textContent).toContain('Opt')
    expect(wrapper.element.innerHTML).not.toContain('OptDetails')
  })

  it('handles mixed text and element content', () => {
    const wrapper = mount(AnySlotModal, {
      slots: { x: () => [createVNode(Text, null, 'hi'), h('s-button', 'A')] },
    })
    const found = slotted(wrapper.element, 'x')
    expect(found).toHaveLength(2)
    expect(found[0]?.tagName.toLowerCase()).toBe('span')
    expect(found[1]?.tagName.toLowerCase()).toBe('s-button')
  })

  it('drops whitespace-only text', () => {
    const wrapper = mount(AnySlotModal, {
      slots: { x: () => [createVNode(Text, null, '  \n '), h('s-button', 'A')] },
    })
    expect(slotted(wrapper.element, 'x')).toHaveLength(1)
    expect(wrapper.element.querySelector('span')).toBeNull()
  })

  it('leaves the default slot unchanged', () => {
    const wrapper = mount(SModal, {
      slots: { default: () => ['text', h('s-button', 'A')] },
    })
    expect(wrapper.element.querySelectorAll('[slot]')).toHaveLength(0)
    expect(wrapper.element.textContent).toBe('textA')
  })
})

describe('keyed v-for across slots', () => {
  it('keeps each named slot in its own key scope when the list is reordered', async () => {
    const acts = reactive(['A', 'B'])
    const list = (items: string[]) =>
      createVNode(
        Fragment,
        null,
        items.map((a) => h('s-button', { key: a }, a)),
      )
    const wrapper = mount(SModal, {
      slots: {
        'secondary-actions': () => list(acts),
        'primary-action': () => list(acts.slice(0, 1)),
      },
    })
    acts.splice(0, acts.length, 'B', 'A', 'E')
    await nextTick()
    const read = (name: string) =>
      Array.from(slotted(wrapper.element, name)).map((e) => e.textContent)
    expect(read('secondary-actions')).toEqual(['B', 'A', 'E'])
    expect(read('primary-action')).toEqual(['B'])
    expect(wrapper.element.querySelectorAll('s-button')).toHaveLength(4)
    expect(wrapper.element.querySelectorAll('s-button:not([slot])')).toHaveLength(0)
  })
})

describe('v-model with user listeners', () => {
  const fire = (el: Element, value: string) => {
    ;(el as unknown as { value: string }).value = value
    el.dispatchEvent(new CustomEvent('input'))
  }

  it('calls every merged listener once, in order, after emitting the model update', () => {
    const calls: string[] = []
    const a = vi.fn<(e: Event) => void>(() => calls.push('a'))
    const b = vi.fn<(e: Event) => void>(() => calls.push('b'))
    const wrapper = mount(STextField, {
      props: { modelValue: '', 'onUpdate:modelValue': (v: unknown) => calls.push(`model:${v}`) },
      attrs: { onInput: [a, b] },
    })
    fire(wrapper.element, 'new')
    expect(calls).toEqual(['model:new', 'a', 'b'])
    expect(a).toHaveBeenCalledTimes(1)
    expect(a.mock.calls[0]?.[0]).toBeInstanceOf(Event)
    expect(b.mock.calls[0]?.[0]).toBe(a.mock.calls[0]?.[0])
  })

  it('still works with a single function listener', () => {
    const a = vi.fn<(e: Event) => void>()
    const wrapper = mount(STextField, { attrs: { onInput: a } })
    fire(wrapper.element, 'v')
    expect(a).toHaveBeenCalledTimes(1)
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['v'])
  })

  it('still works with no user listener', () => {
    const wrapper = mount(STextField)
    fire(wrapper.element, 'v')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['v'])
  })

  it('emits the wrapper element value for an event bubbled from a nested element', () => {
    const wrapper = mount(STextField, { slots: { default: () => h('input') } })
    ;(wrapper.element as unknown as { value: string }).value = 'outer'
    const inner = wrapper.element.querySelector('input') as HTMLInputElement
    inner.value = 'inner'
    inner.dispatchEvent(new CustomEvent('input', { bubbles: true }))
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['outer'])
  })
})
