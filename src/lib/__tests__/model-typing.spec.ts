import { defineComponent, h, nextTick, ref, watch } from 'vue'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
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

describe('v-model waits for an IME composition to finish', () => {
  async function compose(el: TypedElement, steps: string[], final: string, safariOrder = false) {
    el.dispatchEvent(new CompositionEvent('compositionstart'))
    for (const text of steps) {
      el.text = text
      el.dispatchEvent(new InputEvent('input', { isComposing: true }))
      // oxlint-disable-next-line no-await-in-loop
      await nextTick()
    }
    el.text = final
    if (safariOrder) {
      // Safari ends the composition first, then fires a plain `input`.
      el.dispatchEvent(new CompositionEvent('compositionend'))
      el.dispatchEvent(new InputEvent('input'))
    } else {
      el.dispatchEvent(new InputEvent('input', { isComposing: true }))
      el.dispatchEvent(new CompositionEvent('compositionend'))
    }
    await nextTick()
  }

  it('takes only the finished text ("việt", not "v", "vi", "việ")', async () => {
    const { el, model } = mountModel(SSearchField, {})
    const seen: unknown[] = []
    watch(model, (v) => seen.push(v), { flush: 'sync' })
    await compose(el, ['v', 'vi', 'việ'], 'việt')
    expect(seen).toEqual(['việt'])
    expect(el.text).toBe('việt')
  })

  it('also when the element fires a plain input event during the composition', async () => {
    // An element that re-dispatches `input` as a plain `Event` has no `isComposing`.
    const { el, model } = mountModel(SSearchField, {})
    el.dispatchEvent(new CompositionEvent('compositionstart'))
    el.text = 'vi'
    el.dispatchEvent(new Event('input'))
    await nextTick()
    expect(model.value).toBe('')
    el.text = 'việt'
    el.dispatchEvent(new CompositionEvent('compositionend'))
    await nextTick()
    expect(model.value).toBe('việt')
  })

  it('a re-render during the composition leaves the composed text alone', async () => {
    const { el, model, error } = mountModel(SSearchField, {})
    el.dispatchEvent(new CompositionEvent('compositionstart'))
    el.text = 'xin ch'
    el.dispatchEvent(new InputEvent('input', { isComposing: true }))
    // A validation message changes while the word is still being composed.
    error.value = 'Too short'
    await nextTick()
    expect(el.writes).toEqual([])
    expect(el.text).toBe('xin ch')
    el.text = 'xin chào'
    el.dispatchEvent(new CompositionEvent('compositionend'))
    await nextTick()
    expect(model.value).toBe('xin chào')
  })

  it('a missed compositionend does not freeze the model', async () => {
    const { el, model } = mountModel(SSearchField, {})
    el.dispatchEvent(new CompositionEvent('compositionstart'))
    el.text = 'abc'
    el.dispatchEvent(new InputEvent('input', { isComposing: false }))
    await nextTick()
    expect(model.value).toBe('abc')
  })

  it('a composition inside a light-DOM child is not the field’s', async () => {
    const { el, model } = mountModel(SSearchField, {})
    const child = document.createElement('span')
    el.append(child)
    child.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
    el.text = 'abc'
    el.dispatchEvent(new Event('input'))
    await nextTick()
    expect(model.value).toBe('abc')
  })

  it('also when the composition ends before the last input (Safari)', async () => {
    const { el, model } = mountModel(SSearchField, {})
    await compose(el, ['v', 'việ'], 'việt', true)
    expect(model.value).toBe('việt')
  })

  function mountCounting() {
    const updates: unknown[] = []
    const Parent = defineComponent({
      setup: () => () =>
        h(SSearchField as never, {
          modelValue: '',
          'onUpdate:modelValue': (v: string) => updates.push(v),
        }),
    })
    const el = mount(Parent, { attachTo: document.body }).element as TypedElement
    return { el, updates }
  }

  it('updates the model once when Safari fires an input after compositionend', async () => {
    const { el, updates } = mountCounting()
    await compose(el, ['v', 'việ'], 'việt', true)
    expect(updates).toEqual(['việt'])
  })

  it('the next keystroke after a composition still updates the model', async () => {
    const { el, updates } = mountCounting()
    await compose(el, ['v'], 'việt')
    el.text = 'việt '
    el.dispatchEvent(new InputEvent('input'))
    expect(updates).toEqual(['việt', 'việt '])
  })

  it('a trailing input with different text still updates the model', async () => {
    const { el, updates } = mountCounting()
    await compose(el, ['v'], 'việt', true)
    el.text = 'việt!'
    el.dispatchEvent(new InputEvent('input'))
    expect(updates).toEqual(['việt', 'việt!'])
  })

  it('a trailing plain Event with the same text is skipped too', async () => {
    const { el, updates } = mountCounting()
    el.dispatchEvent(new CompositionEvent('compositionstart'))
    el.text = 'việt'
    el.dispatchEvent(new CompositionEvent('compositionend'))
    el.dispatchEvent(new Event('input'))
    expect(updates).toEqual(['việt'])
  })

  it('with .lazy, a composition remembers nothing and updates nothing', async () => {
    const updates: unknown[] = []
    const Parent = defineComponent({
      setup: () => () =>
        h(SSearchField as never, {
          modelValue: '',
          modelModifiers: { lazy: true },
          'onUpdate:modelValue': (v: string) => updates.push(v),
        }),
    })
    const el = mount(Parent, { attachTo: document.body }).element as TypedElement
    await compose(el, ['v'], 'việt', true)
    expect(updates).toEqual([])
    el.dispatchEvent(new Event('change'))
    expect(updates).toEqual(['việt'])
  })

  it('forgets the composed value after the composition’s task', async () => {
    const { el, updates } = mountCounting()
    await compose(el, ['v'], 'việt')
    await new Promise((resolve) => setTimeout(resolve))
    // Same text again later (an element re-dispatching input): not the Safari duplicate.
    el.dispatchEvent(new InputEvent('input'))
    expect(updates).toEqual(['việt', 'việt'])
  })

  it('still calls the caller’s own @input listener during the composition', async () => {
    const onInput = vi.fn<(event: Event) => void>()
    const model = ref('')
    const Parent = defineComponent({
      setup: () => () =>
        h(SSearchField as never, {
          modelValue: model.value,
          'onUpdate:modelValue': (v: string) => (model.value = v),
          onInput,
        }),
    })
    const el = mount(Parent, { attachTo: document.body }).element as TypedElement
    await compose(el, ['v', 'vi'], 'việt')
    expect(onInput).toHaveBeenCalledTimes(3)
    expect(model.value).toBe('việt')
  })
})
