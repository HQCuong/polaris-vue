import { defineComponent, h, ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { AppWindow, Modal, NavMenu, SaveBar, TitleBar, useAppBridge } from '../app-bridge'
import {
  defineAppWindowStub,
  defineModalStub,
  defineSaveBarStub,
  type AppWindowStub,
  type ModalStub,
  type SaveBarStub,
} from './app-bridge-stubs'
import ModalFragments from './app-bridge-modal-fragments.vue'

// Behaviour ("contract") tests for the App Bridge wrappers, against stand-in elements.
// Every tag is defined before any wrapper mounts; app-bridge-late-definition.spec.ts
// covers wrappers that mount before App Bridge defines their tag.

beforeAll(() => {
  defineModalStub()
  defineSaveBarStub()
  defineAppWindowStub()
})

afterEach(() => {
  document.body.innerHTML = ''
})

describe('Modal', () => {
  it('renders ui-modal with its attributes and hides on mount when open is false', async () => {
    const wrapper = mount(Modal, { attrs: { id: 'my-modal', variant: 'large' } })
    const el = wrapper.element as unknown as ModalStub
    expect(el.tagName).toBe('UI-MODAL')
    expect(el.getAttribute('id')).toBe('my-modal')
    expect(el.getAttribute('variant')).toBe('large')

    await flushPromises()
    // Like app-bridge-react: `open ? show() : hide()` on mount, so hide() runs once.
    expect(el.hide).toHaveBeenCalledTimes(1)
    expect(el.show).not.toHaveBeenCalled()
  })

  it('calls show() on mount when open is true, and show()/hide() as open changes', async () => {
    const wrapper = mount(Modal, { props: { open: true } })
    const el = wrapper.element as unknown as ModalStub
    await flushPromises()
    expect(el.show).toHaveBeenCalledTimes(1)
    expect(el.hide).not.toHaveBeenCalled()

    await wrapper.setProps({ open: false })
    expect(el.hide).toHaveBeenCalledTimes(1)

    await wrapper.setProps({ open: true })
    expect(el.show).toHaveBeenCalledTimes(2)
  })

  it('emits show/hide for native events, and update:open only when the state differs', async () => {
    const wrapper = mount(Modal, { props: { open: false } })
    const el = wrapper.element as unknown as ModalStub
    await flushPromises()

    // App Bridge opens the modal on its own (for example `shopify.modal.show(id)`).
    const showEvent = new Event('show')
    el.dispatchEvent(showEvent)
    expect(wrapper.emitted('show')).toEqual([[showEvent]])
    expect(wrapper.emitted('update:open')).toEqual([[true]])

    // The parent follows v-model: show() runs, but the element is already shown, so
    // no new event and no new update:open.
    await wrapper.setProps({ open: true })
    expect(wrapper.emitted('update:open')).toHaveLength(1)

    // App Bridge closes it (Esc, the close button).
    const hideEvent = new Event('hide')
    el.dispatchEvent(hideEvent)
    expect(wrapper.emitted('hide')).toEqual([[hideEvent]])
    expect(wrapper.emitted('update:open')).toEqual([[true], [false]])
  })

  it('does not emit update:open for events that match open', async () => {
    const wrapper = mount(Modal, { props: { open: true } })
    await flushPromises()
    // The show() from the first sync dispatched `show` while open was already true.
    expect(wrapper.emitted('show')).toHaveLength(1)
    expect(wrapper.emitted('update:open')).toBeUndefined()

    await wrapper.setProps({ open: false })
    // hide() dispatched `hide` while open was already false.
    expect(wrapper.emitted('hide')).toHaveLength(1)
    expect(wrapper.emitted('update:open')).toBeUndefined()
  })

  it('keeps a v-model:open parent in sync with the element', async () => {
    const open = ref(false)
    const Parent = defineComponent({
      setup: () => () =>
        h(Modal, {
          open: open.value,
          'onUpdate:open': (value: boolean) => (open.value = value),
        }),
    })
    const wrapper = mount(Parent)
    const el = wrapper.find('ui-modal').element as unknown as ModalStub
    await flushPromises()

    open.value = true
    await flushPromises()
    expect(el.shown).toBe(true)

    // App Bridge closes the modal itself (Esc, the close button).
    await el.hide()
    expect(open.value).toBe(false)
    await flushPromises()
    expect(el.shown).toBe(false)
  })

  it('calls hide() on unmount once ready, and stops listening', async () => {
    const onShow = vi.fn<(event: Event) => void>()
    const onHide = vi.fn<(event: Event) => void>()
    const wrapper = mount(Modal, { props: { open: true, onShow, onHide } })
    const el = wrapper.element as unknown as ModalStub
    await flushPromises()
    expect(onShow).toHaveBeenCalledTimes(1)

    wrapper.unmount()
    expect(el.hide).toHaveBeenCalledTimes(1)
    // The listeners were removed before hide(), so its `hide` event is not emitted.
    expect(onHide).not.toHaveBeenCalled()
    el.dispatchEvent(new Event('show'))
    expect(onShow).toHaveBeenCalledTimes(1)
  })

  it('teleports default-slot content into the element content, and keeps it reactive', async () => {
    const count = ref(1)
    const wrapper = mount(Modal, {
      slots: { default: () => h('p', { class: 'body' }, `Count ${count.value}`) },
    })
    const el = wrapper.element as unknown as ModalStub
    await flushPromises()

    expect(el.content.querySelector('p.body')?.textContent).toBe('Count 1')
    // The direct <div> child of ui-modal stays empty (it only anchors the Teleport).
    const anchor = el.querySelector(':scope > div')
    expect(anchor).not.toBeNull()
    expect(anchor?.querySelector('p')).toBeNull()

    count.value = 2
    await flushPromises()
    expect(el.content.querySelector('p.body')?.textContent).toBe('Count 2')
  })

  it('moves the content when the element has a new content node at show', async () => {
    const wrapper = mount(Modal, { slots: { default: () => h('p', { class: 'body' }, 'Body') } })
    const el = wrapper.element as unknown as ModalStub
    await flushPromises()
    const first = el.content
    expect(first.querySelector('p.body')).not.toBeNull()

    const second = document.createElement('div')
    el.content = second
    await wrapper.setProps({ open: true })
    await flushPromises()
    expect(el.show).toHaveBeenCalledTimes(1)
    expect(second.querySelector('p.body')?.textContent).toBe('Body')
    expect(first.querySelector('p.body')).toBeNull()
  })

  it('places the content before the first show()', async () => {
    let textAtShow: string | null | undefined
    const wrapper = mount(Modal, {
      props: { open: true },
      slots: { default: () => h('p', 'Ready') },
    })
    const el = wrapper.element as unknown as ModalStub
    const show = el.show.getMockImplementation()
    el.show.mockImplementation(async () => {
      textAtShow = el.content.textContent
      await show?.()
    })
    await flushPromises()
    expect(el.show).toHaveBeenCalledTimes(1)
    expect(textAtShow).toBe('Ready')
  })

  it('keeps TitleBar and SaveBar components as direct children of ui-modal', async () => {
    const wrapper = mount(Modal, {
      slots: {
        default: () => [
          h('p', 'Body'),
          h(TitleBar, { title: 'Edit product' }, () => h('button', 'OK')),
          h(SaveBar, { id: 'modal-save-bar' }),
        ],
      },
    })
    const el = wrapper.element as unknown as ModalStub
    await flushPromises()

    const titleBar = el.querySelector(':scope > ui-title-bar')
    expect(titleBar?.getAttribute('title')).toBe('Edit product')
    expect(titleBar?.querySelector('button')?.textContent).toBe('OK')
    expect(el.querySelector(':scope > ui-save-bar')?.id).toBe('modal-save-bar')
    expect(el.content.querySelector('ui-title-bar, ui-save-bar')).toBeNull()
    expect(el.content.textContent).toBe('Body')
  })

  it('treats raw ui-title-bar and ui-save-bar tags the same way', async () => {
    const wrapper = mount(Modal, {
      slots: {
        default: () => [
          h('ui-title-bar', { title: 'Raw' }),
          h('p', 'Body'),
          h('ui-save-bar', { id: 'raw-save-bar' }),
        ],
      },
    })
    const el = wrapper.element as unknown as ModalStub
    await flushPromises()

    expect(el.querySelector(':scope > ui-title-bar')?.getAttribute('title')).toBe('Raw')
    expect(el.querySelector(':scope > ui-save-bar')?.id).toBe('raw-save-bar')
    expect(el.content.children).toHaveLength(1)
    expect(el.content.textContent).toBe('Body')
  })

  it('keeps only the last title bar and the last save bar', async () => {
    const wrapper = mount(Modal, {
      slots: {
        default: () => [
          h(TitleBar, { title: 'First' }),
          h('ui-save-bar', { id: 'first-save-bar' }),
          h('ui-title-bar', { title: 'Second' }),
          h(SaveBar, { id: 'second-save-bar' }),
        ],
      },
    })
    const el = wrapper.element as unknown as ModalStub
    await flushPromises()

    const titleBars = el.querySelectorAll('ui-title-bar')
    expect(titleBars).toHaveLength(1)
    expect(titleBars[0]?.getAttribute('title')).toBe('Second')
    const saveBars = el.querySelectorAll('ui-save-bar')
    expect(saveBars).toHaveLength(1)
    expect(saveBars[0]?.id).toBe('second-save-bar')
    expect(el.content.children).toHaveLength(0)
  })

  it('flattens v-for and v-if fragments from a template', async () => {
    const wrapper = mount(ModalFragments, {
      props: { items: ['a', 'b'], showExtra: true, showSaveBar: true },
    })
    const el = wrapper.find('ui-modal').element as unknown as ModalStub
    await flushPromises()

    expect([...el.content.querySelectorAll('p.item')].map((p) => p.textContent)).toEqual(['a', 'b'])
    expect(el.content.querySelector('span.extra')).not.toBeNull()
    // The TitleBar inside `<template v-if>` is found after flattening.
    expect(el.querySelector(':scope > ui-title-bar')?.getAttribute('title')).toBe('From a fragment')
    expect(el.querySelector(':scope > ui-save-bar')?.id).toBe('raw-save-bar')

    await wrapper.setProps({ items: ['c'], showExtra: false, showSaveBar: false })
    await flushPromises()
    expect([...el.content.querySelectorAll('p.item')].map((p) => p.textContent)).toEqual(['c'])
    expect(el.content.querySelector('span.extra')).toBeNull()
    expect(el.querySelector('ui-title-bar')).toBeNull()
    expect(el.querySelector('ui-save-bar')).toBeNull()
  })
})

describe('SaveBar', () => {
  it('renders ui-save-bar with attributes and children, and syncs open', async () => {
    const wrapper = mount(SaveBar, {
      attrs: { id: 'save-bar' },
      slots: {
        default: () => [h('button', { variant: 'primary' }, 'Save'), h('button', 'Discard')],
      },
    })
    const el = wrapper.element as unknown as SaveBarStub
    expect(el.tagName).toBe('UI-SAVE-BAR')
    expect(el.id).toBe('save-bar')
    expect(el.querySelectorAll('button')).toHaveLength(2)

    await flushPromises()
    expect(el.hide).toHaveBeenCalledTimes(1)

    await wrapper.setProps({ open: true })
    expect(el.show).toHaveBeenCalledTimes(1)
    expect(wrapper.emitted('show')).toHaveLength(1)
    expect(wrapper.emitted('update:open')).toBeUndefined()

    el.dispatchEvent(new Event('hide'))
    expect(wrapper.emitted('hide')).toHaveLength(1)
    expect(wrapper.emitted('update:open')).toEqual([[false]])

    wrapper.unmount()
    expect(el.hide).toHaveBeenCalledTimes(2)
  })

  it('sets discardConfirmation as a DOM property before the first show()', async () => {
    const wrapper = mount(SaveBar, { props: { open: true, discardConfirmation: true } })
    const el = wrapper.element as unknown as SaveBarStub
    expect(el.hasAttribute('discardconfirmation')).toBe(false)
    expect(el.hasAttribute('discard-confirmation')).toBe(false)

    await flushPromises()
    expect(el.log).toEqual(['discardConfirmation=true', 'show()'])
    expect(el.discardConfirmation).toBe(true)
  })

  it('updates discardConfirmation when the prop changes', async () => {
    const wrapper = mount(SaveBar, { props: { discardConfirmation: false } })
    const el = wrapper.element as unknown as SaveBarStub
    await flushPromises()
    expect(el.discardConfirmation).toBe(false)

    await wrapper.setProps({ discardConfirmation: true })
    expect(el.discardConfirmation).toBe(true)

    await wrapper.setProps({ discardConfirmation: false })
    expect(el.discardConfirmation).toBe(false)
  })

  it('applies open before discardConfirmation when both change (open declared before extra props)', async () => {
    const wrapper = mount(SaveBar, { props: { open: false, discardConfirmation: false } })
    const el = wrapper.element as unknown as SaveBarStub
    await flushPromises()
    el.log.length = 0

    await wrapper.setProps({ open: true, discardConfirmation: true })
    await wrapper.setProps({ discardConfirmation: false, open: false })
    expect(el.log).toEqual([
      'show()',
      'discardConfirmation=true',
      'hide()',
      'discardConfirmation=false',
    ])
  })

  it('treats a bare attribute (empty string) as true', async () => {
    const wrapper = mount(SaveBar, { props: { discardConfirmation: '' as unknown as boolean } })
    const el = wrapper.element as unknown as SaveBarStub
    await flushPromises()
    expect(el.discardConfirmation).toBe(true)
  })

  it('leaves discardConfirmation alone when the prop is not set', async () => {
    const wrapper = mount(SaveBar)
    const el = wrapper.element as unknown as SaveBarStub
    await flushPromises()
    expect(el.log).toEqual(['hide()'])
  })
})

describe('AppWindow', () => {
  it('renders s-app-window with its attributes and no children', () => {
    const wrapper = mount(AppWindow, { attrs: { id: 'win', src: '/settings' } })
    expect(wrapper.element.tagName).toBe('S-APP-WINDOW')
    expect(wrapper.element.getAttribute('src')).toBe('/settings')
    expect(wrapper.element.childNodes).toHaveLength(0)
  })

  it('syncs open, emits events, and hides on unmount', async () => {
    const wrapper = mount(AppWindow, { props: { src: '/settings', open: true } })
    const el = wrapper.element as unknown as AppWindowStub
    await flushPromises()
    expect(el.show).toHaveBeenCalledTimes(1)
    expect(wrapper.emitted('show')).toHaveLength(1)
    expect(wrapper.emitted('update:open')).toBeUndefined()

    el.dispatchEvent(new Event('hide'))
    expect(wrapper.emitted('hide')).toHaveLength(1)
    expect(wrapper.emitted('update:open')).toEqual([[false]])

    await wrapper.setProps({ open: false })
    expect(el.hide).toHaveBeenCalledTimes(1)

    wrapper.unmount()
    expect(el.hide).toHaveBeenCalledTimes(2)
  })
})

describe('TitleBar', () => {
  it('sets title as an attribute and renders its children', () => {
    const wrapper = mount(TitleBar, {
      attrs: { title: 'Products', id: 'tb' },
      slots: {
        default: () => [h('button', { variant: 'primary' }, 'Save'), h('a', { href: '/' }, 'Home')],
      },
    })
    const el = wrapper.element
    expect(el.tagName).toBe('UI-TITLE-BAR')
    expect(el.getAttribute('title')).toBe('Products')
    expect(el.id).toBe('tb')
    expect(el.querySelector('button[variant="primary"]')?.textContent).toBe('Save')
    expect(el.querySelector('a')?.getAttribute('href')).toBe('/')
  })

  it('renders no title attribute without a title', () => {
    const wrapper = mount(TitleBar)
    expect(wrapper.element.hasAttribute('title')).toBe(false)
  })
})

describe('NavMenu', () => {
  it('renders ui-nav-menu with its attributes and children', () => {
    const wrapper = mount(NavMenu, {
      attrs: { id: 'nav' },
      slots: {
        default: () => [
          h('a', { href: '/', rel: 'home' }, 'Home'),
          h('a', { href: '/settings' }, 'Settings'),
        ],
      },
    })
    const el = wrapper.element
    expect(el.tagName).toBe('UI-NAV-MENU')
    expect(el.id).toBe('nav')
    expect([...el.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual([
      '/',
      '/settings',
    ])
    expect(el.querySelector('a[rel="home"]')).not.toBeNull()
  })
})

describe('useAppBridge', () => {
  afterEach(() => {
    delete (window as { shopify?: unknown }).shopify
  })

  it('returns the shopify global', () => {
    const shopify = { toast: { show: () => '' } }
    Object.assign(window, { shopify })
    expect(useAppBridge()).toBe(shopify)
  })

  it('throws when the App Bridge script has not defined shopify', () => {
    expect(() => useAppBridge()).toThrow(
      'The shopify global is not defined. This likely means the App Bridge script tag was not added correctly to this page',
    )
  })
})
