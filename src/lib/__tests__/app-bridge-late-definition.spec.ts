import { h } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { AppWindow, Modal, SaveBar } from '../app-bridge'
import { MISSING_TAG_WARNING_DELAY as WARNING_DELAY } from '../app-bridge/useOverlaySync'
import {
  defineModalStub,
  defineSaveBarStub,
  type ModalStub,
  type SaveBarStub,
} from './app-bridge-stubs'

// Wrappers mounted before App Bridge defines their tag (a late or missing script).
// Vitest gives this file its own jsdom window, so no tag is defined when it starts:
// `ui-modal` and `ui-save-bar` are defined mid-test, `s-app-window` never is.
//
// Wrappers are attached to the document so that `customElements.define` upgrades them.

let warn: MockInstance<typeof console.warn>

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.useRealTimers()
  warn.mockRestore()
  document.body.innerHTML = ''
})

describe('a tag defined after mount', () => {
  it('Modal renders no content until ui-modal is defined, then syncs and teleports it', async () => {
    const wrapper = mount(Modal, {
      props: { open: true },
      slots: { default: () => h('p', { class: 'body' }, 'Late content') },
      attachTo: document.body,
    })
    await flushPromises()
    expect(customElements.get('ui-modal')).toBeUndefined()
    expect(document.querySelector('p.body')).toBeNull()

    vi.advanceTimersByTime(1000)
    defineModalStub()
    await flushPromises()

    const el = wrapper.element as unknown as ModalStub
    expect(el.content.querySelector('p.body')?.textContent).toBe('Late content')
    // The first sync applies the current `open`, once.
    expect(el.show).toHaveBeenCalledTimes(1)
    expect(el.hide).not.toHaveBeenCalled()
    expect(wrapper.emitted('show')).toHaveLength(1)

    // Defined in time: no warning.
    vi.advanceTimersByTime(WARNING_DELAY)
    expect(warn).not.toHaveBeenCalled()

    wrapper.unmount()
    expect(el.hide).toHaveBeenCalledTimes(1)
  })

  it('SaveBar applies the latest open and discardConfirmation once ui-save-bar is defined', async () => {
    const wrapper = mount(SaveBar, {
      props: { open: false, discardConfirmation: false },
      attachTo: document.body,
    })
    await flushPromises()
    // Changed before the tag exists: nothing to call yet.
    await wrapper.setProps({ open: true, discardConfirmation: true })

    defineSaveBarStub()
    await flushPromises()

    const el = wrapper.element as unknown as SaveBarStub
    expect(el.log).toEqual(['discardConfirmation=true', 'show()'])
    expect(el.discardConfirmation).toBe(true)

    vi.advanceTimersByTime(WARNING_DELAY)
    expect(warn).not.toHaveBeenCalled()
  })
})

describe('a tag that is never defined', () => {
  it('warns once, 3 s after mount', async () => {
    const wrapper = mount(AppWindow, { attrs: { src: '/settings' }, attachTo: document.body })
    await flushPromises()

    vi.advanceTimersByTime(WARNING_DELAY - 1)
    expect(warn).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith(
      '[polaris-vue-elements] <s-app-window> is still not defined 3 s after mount. This likely means the App Bridge script tag was not added correctly to this page.',
    )

    vi.advanceTimersByTime(10 * WARNING_DELAY)
    expect(warn).toHaveBeenCalledTimes(1)

    // Never ready, so unmount does not call hide() (which the element lacks).
    expect(() => wrapper.unmount()).not.toThrow()
  })

  it('does not warn when the component unmounts first', async () => {
    const wrapper = mount(AppWindow, { attrs: { src: '/settings' }, attachTo: document.body })
    await flushPromises()

    vi.advanceTimersByTime(WARNING_DELAY / 2)
    wrapper.unmount()
    vi.advanceTimersByTime(WARNING_DELAY)
    expect(warn).not.toHaveBeenCalled()
  })
})
