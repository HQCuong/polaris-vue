// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { useAppBridge } from '../app-bridge'

// No `window` here, as during server-side rendering.

describe('useAppBridge on the server', () => {
  it('returns a proxy that throws when any property is read', () => {
    expect(typeof window).toBe('undefined')
    const shopify = useAppBridge()
    expect(() => shopify.toast).toThrow(
      "shopify.toast can't be used in a server environment. You likely need to move this code into onMounted().",
    )
    expect(() => shopify.resourcePicker).toThrow('shopify.resourcePicker')
  })

  it('returns the same proxy on every call', () => {
    expect(useAppBridge()).toBe(useAppBridge())
  })
})
