import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { SButton, SCheckbox, STextField } from '../generated/components'

describe('SButton', () => {
  it('renders an s-button element', () => {
    const wrapper = mount(SButton)
    expect(wrapper.element.tagName.toLowerCase()).toBe('s-button')
  })

  it('renders a non-boolean prop as an attribute', () => {
    const wrapper = mount(SButton, { props: { variant: 'primary' } })
    expect(wrapper.attributes('variant')).toBe('primary')
  })

  it('does not render a false boolean prop as an attribute', () => {
    const wrapper = mount(SButton, { props: { disabled: false } })
    expect(wrapper.attributes('disabled')).toBeUndefined()
  })

  it('renders a true boolean prop as an empty attribute', () => {
    const wrapper = mount(SButton, { props: { disabled: true } })
    expect(wrapper.attributes('disabled')).toBe('')
  })

  it('renders a bare boolean attribute (an empty string prop) as an empty attribute', () => {
    // `<SButton disabled />` reaches the prop as ''
    const wrapper = mount(SButton, { props: { disabled: '' as unknown as boolean } })
    expect(wrapper.attributes('disabled')).toBe('')
  })

  it('fires a click listener attached via @click', async () => {
    const onClick = vi.fn<() => void>()
    const wrapper = mount(SButton, { attrs: { onClick } })
    await wrapper.trigger('click')
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})

describe('SCheckbox v-model', () => {
  it('renders a checked modelValue as an empty attribute and omits an unchecked one', () => {
    expect(mount(SCheckbox, { props: { modelValue: true } }).attributes('checked')).toBe('')
    expect(mount(SCheckbox, { props: { modelValue: false } }).attributes('checked')).toBeUndefined()
  })
})

describe('STextField v-model', () => {
  it('renders modelValue as the value attribute', () => {
    const wrapper = mount(STextField, { props: { modelValue: 'hello' } })
    expect(wrapper.attributes('value')).toBe('hello')
  })

  it('emits update:modelValue from the mapped input event', async () => {
    const wrapper = mount(STextField, { props: { modelValue: 'hello' } })
    const el = wrapper.element as unknown as { value: string }
    el.value = 'world'
    wrapper.element.dispatchEvent(new CustomEvent('input'))
    await wrapper.vm.$nextTick()

    const emitted = wrapper.emitted('update:modelValue')
    expect(emitted).toBeTruthy()
    expect(emitted?.[0]).toEqual(['world'])
  })

  it("hands the user's listener an event whose currentTarget is the element", async () => {
    // ElementEvent types `currentTarget` as the element; with v-model the wrapper wraps the
    // user's @input listener, which must still run while the event is at the element.
    let seen: EventTarget | null = null
    const onInput = vi.fn<(event: Event) => void>((event) => {
      seen = event.currentTarget
    })
    const wrapper = mount(STextField, { props: { modelValue: '' }, attrs: { onInput } })
    const inner = document.createElement('span')
    wrapper.element.append(inner)
    inner.dispatchEvent(new Event('input', { bubbles: true }))
    await wrapper.vm.$nextTick()

    expect(onInput).toHaveBeenCalledTimes(1)
    expect(seen).toBe(wrapper.element)
  })
})
