import type { Locator } from '@playwright/test'
import { expect, test } from './fixtures'

// App Bridge "copies the stylesheets from your app into the modal frame"
// (https://shopify.dev/docs/api/app-bridge/using-modals-in-your-app). The page renders
// the same probes outside the modal as a control.

type Probe = 'probe-global' | 'probe-scoped' | 'probe-tokens'

async function styles(container: Locator, probe: Probe): Promise<Record<string, string>> {
  return container.getByTestId(probe).evaluate((el) => {
    const s = getComputedStyle(el)
    return {
      color: s.color,
      borderLeft: `${s.borderLeftWidth} ${s.borderLeftStyle} ${s.borderLeftColor}`,
      backgroundColor: s.backgroundColor,
      paddingLeft: s.paddingLeft,
      outline: `${s.outlineWidth} ${s.outlineStyle} ${s.outlineColor}`,
    }
  })
}

test.describe('CSS', () => {
  test('checklist: app CSS (global, scoped SFC, tokens.css) applies inside Modal content', async ({
    admin,
  }) => {
    await admin.open('css')
    const page = admin.app.getByTestId('css-page-probes')

    // The control: the rules apply in the app iframe.
    const pageGlobal = await styles(page, 'probe-global')
    expect(pageGlobal.color).toBe('rgb(12, 34, 56)')
    expect(pageGlobal.borderLeft).toBe('6px solid rgb(200, 10, 20)')
    const pageScoped = await styles(page, 'probe-scoped')
    expect(pageScoped.backgroundColor).toBe('rgb(1, 128, 2)')
    const pageTokens = await styles(page, 'probe-tokens')
    expect(pageTokens.paddingLeft).toBe('16px')
    expect(pageTokens.outline).toBe('3px solid rgb(90, 0, 160)')

    await admin.app.getByTestId('open-css-modal').click()
    const frame = await admin.frameWith('[data-testid="css-modal-probes"]')
    const modal = frame.getByTestId('css-modal-probes')

    expect.soft(await styles(modal, 'probe-global'), 'global stylesheet').toEqual(pageGlobal)
    expect.soft(await styles(modal, 'probe-scoped'), 'scoped SFC style').toEqual(pageScoped)
    expect.soft(await styles(modal, 'probe-tokens'), 'tokens.css variable').toEqual(pageTokens)
  })
})
