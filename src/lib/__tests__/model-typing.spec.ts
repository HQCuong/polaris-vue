import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { SEmailField, SNumberField, SSearchField, SUrlField } from '../generated/components'

// While the user types, a v-model with `.number`, `.trim` or `.lazy` makes the parent hold
// a value that differs from the field's text ("1." is held as 1). The wrapper must not
// write that value back over the text, or the "." or the trailing space disappears, the
// way Vue's own `vModelText` leaves an <input> alone. Checked in a real browser with
// polaris-2.js as well; these stand-ins pin the wrapper's side.

// A defined stand-in element whose `value` the "user" edits directly (as typing does),
// while the wrapper's writes go through the setter and are recorded.
function typedElement() {
  return class extends HTMLElement {
    text = ''
    writes: string[] = []
    get value(): string {
      return this.text
    }
    set value(v: string) {
      this.writes.push(v)
      this.text = v
    }
  }
}

interface TypedElement extends HTMLElement {
  text: string
  writes: string[]
}

customElements.define('s-number-field', typedElement())
customElements.define('s-search-field', typedElement())
customElements.define('s-url-field', typedElement())
// Defined only inside the late-definition test, after the wrapper has mounted.
const lateTag = 's-email-field'

afterEach(() => {
  document.body.innerHTML = ''
})

/**
 * Mounts `component` with `v-model.<modifiers>`. `tick` re-renders the parent; `error`
 * re-renders the field itself (a validation message changing while the user types).
 */
function mountModel(component: unknown, modifiers: Record<string, boolean>) {
  const model = ref<number | string>('')
  const tick = ref(0)
  const error = ref('')
  const Parent = defineComponent({
    setup: () => () =>
      h('div', [
        h(component as never, {
          modelValue: model.value,
          modelModifiers: modifiers,
          'onUpdate:modelValue': (v: number | string) => (model.value = v),
          label: 'Field',
          error: error.value,
          tabindex: '0',
        }),
        h('span', tick.value),
      ]),
  })
  const wrapper = mount(Parent, { attachTo: document.body })
  const el = wrapper.element.firstElementChild as TypedElement
  return { el, model, tick, error }
}

async function type(el: TypedElement, text: string, event = 'input'): Promise<void> {
  el.text = text
  el.dispatchEvent(new Event(event))
  await nextTick()
}

/**
 * Types each text in turn, as successive keystrokes, and checks after each one (and after
 * `between`, when given) that the field still shows exactly what was typed.
 */
async function typeEach(
  el: TypedElement,
  texts: string[],
  between?: () => Promise<void>,
): Promise<void> {
  for (const text of texts) {
    // Keystrokes are sequential: each one depends on the re-render of the one before.
    // oxlint-disable-next-line no-await-in-loop
    await type(el, text)
    // oxlint-disable-next-line no-await-in-loop
    if (between) await between()
    expect(el.text).toBe(text)
  }
}

describe('v-model does not rewrite what the user is typing', () => {
  it('.number keeps "-", "-0", "1." and "1.50" as typed', async () => {
    const { el, model, tick } = mountModel(SNumberField, { number: true })
    await typeEach(el, ['-', '-0', '-0.', '-0.5'], async () => {
      tick.value++
      await nextTick()
    })
    expect(model.value).toBe(-0.5)
    await typeEach(el, ['1', '1.', '1.5', '1.50'])
    expect(model.value).toBe(1.5)
  })

  it('.number still writes a value set from code', async () => {
    const { el, model } = mountModel(SNumberField, { number: true })
    await type(el, '1.5')
    model.value = 42
    await nextTick()
    expect(el.text).toBe('42')
  })

  it('.trim keeps a trailing space while the field has focus', async () => {
    const { el, model } = mountModel(SSearchField, { trim: true })
    el.focus()
    await type(el, 'hello ')
    await type(el, 'hello w')
    expect(el.text).toBe('hello w')
    expect(model.value).toBe('hello w')
    await type(el, 'hello ')
    expect(el.text).toBe('hello ')
    expect(model.value).toBe('hello')
  })

  it('.lazy keeps the text typed so far when the field re-renders', async () => {
    const { el, model, error } = mountModel(SUrlField, { lazy: true })
    el.focus()
    await type(el, 'abc')
    error.value = 'Enter a URL'
    await nextTick()
    expect(el.text).toBe('abc')
    expect(model.value).toBe('')
    await type(el, 'abc', 'change')
    expect(model.value).toBe('abc')
  })

  it('.lazy keeps the typed text when the runtime defined the tag after mount', async () => {
    const { el, model, error } = mountModel(SEmailField, { lazy: true })
    customElements.define(lateTag, typedElement())
    await Promise.resolve()
    await Promise.resolve()
    const upgraded = el
    upgraded.focus()
    await type(upgraded, 'abc')
    error.value = 'Enter an email'
    await nextTick()
    expect(upgraded.text).toBe('abc')
    expect(model.value).toBe('')
  })

  it('writes the model as Vue does when the text does not match it', async () => {
    // "007" parses to 7 but is excluded from the number check (Vue's `^0\d` rule).
    const number = mountModel(SNumberField, { number: true })
    await type(number.el, '007')
    expect(number.el.text).toBe('7')

    // `.trim` only keeps the untrimmed text while the field has focus.
    const trim = mountModel(SSearchField, { trim: true })
    await type(trim.el, 'hello ')
    expect(trim.el.text).toBe('hello')

    // `.lazy` with focus still takes a value set from code.
    const lazy = mountModel(SUrlField, { lazy: true })
    lazy.el.focus()
    await type(lazy.el, 'abc')
    lazy.model.value = 'https://example.com'
    await nextTick()
    expect(lazy.el.text).toBe('https://example.com')
  })
})
