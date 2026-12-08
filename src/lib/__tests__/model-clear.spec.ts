import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { SCheckbox, SChoiceList, STextField, SUrlField } from '../generated/components'

// Clearing a bound value must clear the element, and an array changed in place must reach
// it. Checked in a real browser with polaris-2.js as well (text fields, checkbox, select,
// choice list); these stand-ins pin the wrapper's side.

/**
 * A stand-in that keeps what it is given, as the Polaris elements do, and logs writes.
 * `undefined` restores its default, as on the real elements.
 */
function recordingElement(prop: string, initial: unknown) {
  return class extends HTMLElement {
    stored: unknown = initial
    writes: unknown[] = []
    constructor() {
      super()
      Object.defineProperty(this, prop, {
        get: () => this.stored,
        set: (v: unknown) => {
          // Like `<s-choice-list>`, which throws on an undefined `values`.
          if (Array.isArray(initial) && v === undefined) throw new TypeError('values')
          this.writes.push(v)
          this.stored = v === undefined ? initial : v
        },
      })
    }
  }
}

interface RecordingElement extends HTMLElement {
  stored: unknown
  writes: unknown[]
}

customElements.define('s-text-field', recordingElement('value', ''))
customElements.define('s-choice-list', recordingElement('values', []))
customElements.define('s-checkbox', recordingElement('checked', false))
// Defined only inside the late-definition test.
const lateTag = 's-url-field'

afterEach(() => {
  document.body.innerHTML = ''
})

function mountWith<T>(component: unknown, initial: T, bind: (value: T) => object) {
  const model = ref(initial) as { value: T }
  const tick = ref(0)
  const Parent = defineComponent({
    setup: () => () =>
      h('div', [
        h(component as never, { label: `Field ${tick.value}`, ...bind(model.value) }),
        h('span', tick.value),
      ]),
  })
  const wrapper = mount(Parent, { attachTo: document.body })
  const el = wrapper.element.firstElementChild as RecordingElement
  return { el, model, tick }
}

const vModel = (model: { value: unknown }) => (value: unknown) => ({
  modelValue: value,
  'onUpdate:modelValue': (v: unknown) => (model.value = v),
})

describe('clearing a bound value clears the element', () => {
  it('v-model on a text field set to undefined resets the value', async () => {
    const model = ref<string | undefined>('abc')
    const { el } = mountWith(STextField, undefined, () => vModel(model)(model.value))
    expect(el.stored).toBe('abc')
    model.value = undefined
    await nextTick()
    expect(el.writes).toEqual(['abc', undefined])
  })

  it(':value set to undefined resets the value', async () => {
    const { el, model } = mountWith<string | undefined>(STextField, 'xyz', (value) => ({ value }))
    model.value = undefined
    await nextTick()
    expect(el.writes).toEqual(['xyz', undefined])
  })

  it('a cleared checkbox is unticked', async () => {
    const model = ref<boolean | undefined>(true)
    const { el } = mountWith(SCheckbox, undefined, () => vModel(model)(model.value))
    model.value = undefined
    await nextTick()
    expect(el.writes).toEqual([true, undefined])
    expect(el.stored).toBe(false)
  })

  it('a cleared choice list gets an empty array, not undefined', async () => {
    const model = ref<string[] | undefined>(['a'])
    const { el } = mountWith(SChoiceList, undefined, () => vModel(model)(model.value))
    model.value = undefined
    await nextTick()
    expect(el.stored).toEqual([])
  })

  it('null clears like undefined, and a choice list gets an empty array', async () => {
    const text = ref<string | null>('abc')
    const field = mountWith(STextField, undefined, () => vModel(text)(text.value))
    text.value = null
    await nextTick()
    expect(field.el.writes).toEqual(['abc', undefined])

    const picked = ref<string[] | null>(['a'])
    const list = mountWith(SChoiceList, undefined, () => vModel(picked)(picked.value))
    picked.value = null
    await nextTick()
    expect(list.el.writes).toEqual([['a'], []])
  })

  it('a null bound from the start is not written', async () => {
    const { el } = mountWith<string[] | null>(SChoiceList, null, (values) => ({ values }))
    expect(el.writes).toEqual([])
  })

  it('does not reset a property that was never set, nor reset twice', async () => {
    const { el, model, tick } = mountWith<string | undefined>(STextField, undefined, (value) => ({
      value,
    }))
    tick.value++
    await nextTick()
    expect(el.writes).toEqual([])
    model.value = 'a'
    await nextTick()
    model.value = undefined
    await nextTick()
    tick.value++
    await nextTick()
    expect(el.writes).toEqual(['a', undefined])
  })

  it('clears a value set before the runtime defined the tag', async () => {
    const { el, model } = mountWith<string | undefined>(SUrlField, 'abc', (value) => ({ value }))
    model.value = undefined
    await nextTick()
    customElements.define(lateTag, recordingElement('value', ''))
    await Promise.resolve()
    await Promise.resolve()
    expect(el.stored).toBe('')
    expect(el.writes).toEqual([undefined])
  })
})

describe('an array changed in place reaches the element', () => {
  it('push on the v-model array updates the choice list', async () => {
    const model = ref(['a'])
    const { el } = mountWith(SChoiceList, undefined, () => vModel(model)(model.value))
    model.value.push('b')
    await nextTick()
    expect(el.writes.at(-1)).toEqual(['a', 'b'])
    expect(el.stored).toEqual(['a', 'b'])
    // The element holds its own copy, never the caller's array.
    expect(el.stored).not.toBe(model.value)
  })

  it('push after the user changed the selection updates the choice list', async () => {
    const model = ref<string[]>([])
    const { el } = mountWith(SChoiceList, undefined, () => vModel(model)(model.value))
    // The user ticks "b": the element sets its own array and fires `change`.
    el.stored = ['b']
    el.dispatchEvent(new Event('change'))
    await nextTick()
    expect(model.value).toEqual(['b'])
    model.value.push('a')
    await nextTick()
    // Written through the setter: the element's own array was not changed behind its back.
    expect(el.writes.at(-1)).toEqual(['b', 'a'])
    expect(el.stored).toEqual(['b', 'a'])
  })

  it('an unrelated re-render does not write the same array again', async () => {
    const { el, tick } = mountWith(SChoiceList, ['a'], (values) => ({ values }))
    tick.value++
    await nextTick()
    expect(el.writes).toEqual([['a']])
  })

  it('push after :values + @change took the element array updates it', async () => {
    const selected = ref<string[]>(['a'])
    const { el } = mountWith(SChoiceList, undefined, () => ({
      values: selected.value,
      onChange: (event: Event) =>
        (selected.value = (event.currentTarget as unknown as { values: string[] }).values),
    }))
    // The user ticks "b": the ref now wraps the element's own array.
    el.stored = ['a', 'b']
    el.dispatchEvent(new Event('change'))
    await nextTick()
    selected.value.push('c')
    await nextTick()
    expect(el.writes.at(-1)).toEqual(['a', 'b', 'c'])
  })
})

describe('a cleared v-model still leaves the text being typed alone', () => {
  function mountFocused(
    model: { value: string | undefined },
    modifiers: object,
    map = (v: string) => v as string | undefined,
  ) {
    const Parent = defineComponent({
      setup: () => () =>
        h(STextField as never, {
          modelValue: model.value,
          modelModifiers: modifiers,
          'onUpdate:modelValue': (v: string) => (model.value = map(v)),
          tabindex: '0',
        }),
    })
    const el = mount(Parent, { attachTo: document.body }).element as RecordingElement
    el.focus()
    return el
  }

  it('.trim with a model that maps an empty field to undefined keeps a typed space', async () => {
    const model = ref<string | undefined>('a')
    const el = mountFocused(model, { trim: true }, (v) => (v === '' ? undefined : v))
    el.stored = ' '
    el.dispatchEvent(new Event('input'))
    await nextTick()
    expect(model.value).toBeUndefined()
    expect(el.stored).toBe(' ')
  })

  it('.lazy takes the value back after a clear', async () => {
    const model = ref<string | undefined>('abc')
    const el = mountFocused(model, { lazy: true })
    model.value = undefined
    await nextTick()
    expect(el.stored).toBe('')
    model.value = 'abc'
    await nextTick()
    expect(el.stored).toBe('abc')
  })
})
