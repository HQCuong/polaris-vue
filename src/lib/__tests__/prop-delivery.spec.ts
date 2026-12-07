import { h, nextTick } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  SCheckbox,
  SChoiceList,
  SEmailField,
  SSwitch,
  STextArea,
  STextField,
} from '../generated/components'
import { createWrapper } from '../runtime/createWrapper'

// A stand-in for a Polaris form element: `value` is a property with its own storage, and
// `defaultValue` reflects the `value` attribute, the way the real elements behave.
// Every property write is recorded, so a test can tell what the wrapper assigned.
function fakeElement(...propertyNames: string[]) {
  return class extends HTMLElement {
    writes: Array<[string, unknown]> = []
    store: Record<string, unknown> = {}
    static {
      for (const name of propertyNames) {
        Object.defineProperty(this.prototype, name, {
          configurable: true,
          get(this: { store: Record<string, unknown> }) {
            return this.store[name]
          },
          set(this: { store: Record<string, unknown>; writes: Array<[string, unknown]> }, v) {
            this.writes.push([name, v])
            this.store[name] = v
          },
        })
      }
    }
    get defaultValue(): string {
      return this.getAttribute('value') ?? ''
    }
    set defaultValue(v: string) {
      this.setAttribute('value', v)
    }
  }
}

interface FakeElement extends HTMLElement {
  writes: Array<[string, unknown]>
  store: Record<string, unknown>
}

async function flushMicrotasks(): Promise<void> {
  await Promise.resolve()
  await Promise.resolve()
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('property props when the runtime loads after mount', () => {
  it('assigns the latest v-model value once s-text-field is defined, never a stale one', async () => {
    const wrapper = mount(STextField, {
      props: { modelValue: 'first' },
      attachTo: document.body,
    })
    await wrapper.setProps({ modelValue: 'latest' })
    expect(customElements.get('s-text-field')).toBeUndefined()

    customElements.define('s-text-field', fakeElement('value'))
    await customElements.whenDefined('s-text-field')
    await flushMicrotasks()

    const el = wrapper.element as FakeElement
    expect(el.writes).toEqual([['value', 'latest']])
    expect(el.store.value).toBe('latest')
    wrapper.unmount()
  })

  it('assigns an array v-model to s-choice-list as a property, with no attribute', async () => {
    const wrapper = mount(SChoiceList, {
      props: { modelValue: ['x'] },
      attachTo: document.body,
    })
    await wrapper.setProps({ modelValue: ['y'] })
    expect(wrapper.attributes('values')).toBeUndefined()

    customElements.define('s-choice-list', fakeElement('values'))
    await customElements.whenDefined('s-choice-list')
    await flushMicrotasks()

    const el = wrapper.element as FakeElement
    expect(el.writes).toEqual([['values', ['y']]])
    expect(wrapper.attributes('values')).toBeUndefined()
    wrapper.unmount()
  })

  it('assigns a plain :value prop as a property too', async () => {
    const wrapper = mount(STextArea, { props: { value: 'plain' }, attachTo: document.body })
    expect(wrapper.attributes('value')).toBe('plain')

    customElements.define('s-text-area', fakeElement('value'))
    await customElements.whenDefined('s-text-area')
    await flushMicrotasks()

    expect((wrapper.element as FakeElement).store.value).toBe('plain')
    wrapper.unmount()
  })
})

describe('property props when the runtime is already loaded', () => {
  it('assigns the property on mount and on update', async () => {
    customElements.define('s-switch', fakeElement('checked'))
    const wrapper = mount(SSwitch, { props: { modelValue: true } })
    const el = wrapper.element as FakeElement
    expect(el.store.checked).toBe(true)
    expect(wrapper.attributes('checked')).toBe('')

    await wrapper.setProps({ modelValue: false })
    expect(el.store.checked).toBe(false)
    expect(wrapper.attributes('checked')).toBeUndefined()
  })

  it('treats a bare boolean attribute (empty string) as on', () => {
    customElements.define('s-checkbox', fakeElement('checked'))
    const wrapper = mount(SCheckbox, { props: { checked: '' as unknown as boolean } })
    expect((wrapper.element as FakeElement).store.checked).toBe(true)
  })

  it('writes defaultValue to the value attribute only, never to the value property', () => {
    customElements.define('s-email-field', fakeElement('value'))
    const wrapper = mount(SEmailField, { props: { defaultValue: 'initial' } })
    const el = wrapper.element as FakeElement
    expect(wrapper.attributes('value')).toBe('initial')
    expect(el.writes).toEqual([])
    expect((el as unknown as { defaultValue: string }).defaultValue).toBe('initial')
  })

  it('lets the controlled value win the attribute it shares with defaultValue', () => {
    const wrapper = mount(SEmailField, { props: { defaultValue: 'initial', modelValue: 'now' } })
    expect(wrapper.attributes('value')).toBe('now')
    expect((wrapper.element as FakeElement).store.value).toBe('now')
  })
})

describe('server-side rendering', () => {
  it('renders a string v-model as the value attribute', async () => {
    const html = await renderToString(h(STextField, { modelValue: 'hello', label: 'Name' }))
    expect(html).toContain('value="hello"')
    expect(html).toContain('label="Name"')
  })

  it('renders defaultValue as the value attribute', async () => {
    const html = await renderToString(h(STextField, { defaultValue: 'initial' }))
    expect(html).toContain('value="initial"')
  })

  it('renders no attribute for an array v-model', async () => {
    const html = await renderToString(h(SChoiceList, { modelValue: ['a', 'b'] }))
    expect(html).not.toContain('values')
    expect(html).toContain('<s-choice-list')
  })

  it('renders a true boolean v-model as a bare attribute and omits a false one', async () => {
    expect(await renderToString(h(SCheckbox, { modelValue: true }))).toMatch(/<s-checkbox checked/)
    expect(await renderToString(h(SCheckbox, { modelValue: false }))).not.toContain('checked')
  })
})

describe('v-model modifiers', () => {
  function input(wrapper: ReturnType<typeof mount>, value: string, type = 'input'): void {
    ;(wrapper.element as unknown as { value: string }).value = value
    wrapper.element.dispatchEvent(new Event(type))
  }

  it('does not pass modelModifiers through to the element', () => {
    const wrapper = mount(STextField, { props: { modelValue: '', modelModifiers: { trim: true } } })
    expect(wrapper.attributes('modelmodifiers')).toBeUndefined()
    expect(wrapper.attributes('modelModifiers')).toBeUndefined()
  })

  it('.trim emits the trimmed string', () => {
    const wrapper = mount(STextField, { props: { modelValue: '', modelModifiers: { trim: true } } })
    input(wrapper, '  hi  ')
    expect(wrapper.emitted('update:modelValue')).toEqual([['hi']])
  })

  it('.number emits a number when the string parses, the string otherwise', () => {
    const wrapper = mount(STextField, {
      props: { modelValue: '', modelModifiers: { number: true } },
    })
    input(wrapper, '42.5')
    input(wrapper, 'abc')
    expect(wrapper.emitted('update:modelValue')).toEqual([[42.5], ['abc']])
  })

  it('writes a number model (a .number ref) to the element as a string', async () => {
    const wrapper = mount(STextField, {
      props: { modelValue: 42, modelModifiers: { number: true } },
    })
    await wrapper.vm.$nextTick()
    expect((wrapper.element as unknown as { value: unknown }).value).toBe('42')
    expect(wrapper.attributes('value')).toBe('42')
  })

  it('.lazy updates on change instead of input, and keeps the user @input listener', () => {
    const onInput = vi.fn<(event: Event) => void>()
    const wrapper = mount(STextField, {
      props: { modelValue: '', modelModifiers: { lazy: true } },
      attrs: { onInput },
    })
    input(wrapper, 'typing')
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    expect(onInput).toHaveBeenCalledTimes(1)

    input(wrapper, 'done', 'change')
    expect(wrapper.emitted('update:modelValue')).toEqual([['done']])
  })

  it('.lazy is ignored when the element has no change event', () => {
    const NoChange = createWrapper<{ value?: string }, { input: Event }, HTMLElement, string>({
      tagName: 's-text-field',
      props: [{ name: 'value', attribute: 'value', kind: 'property' }],
      events: ['input'],
      slots: [],
    })
    const wrapper = mount(NoChange, {
      props: { modelValue: '', modelModifiers: { lazy: true } },
    })
    input(wrapper, 'typed')
    expect(wrapper.emitted('update:modelValue')).toEqual([['typed']])
  })

  it('without modifiers, emits on input', async () => {
    const wrapper = mount(STextField, { props: { modelValue: '' } })
    input(wrapper, 'x')
    await nextTick()
    expect(wrapper.emitted('update:modelValue')).toEqual([['x']])
  })
})
