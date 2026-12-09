import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { describe, expect, expectTypeOf, it } from 'vitest'
import type {
  AppBridgeModalProps,
  AppWindowProps,
  ModalProps,
  NavMenuProps,
  SaveBarProps,
  ShopifyGlobal,
  TitleBarProps,
} from '../app-bridge'
import type { AppBridgeElementTagName } from '../app-bridge/elements'
import type { PageProps } from '../generated/types'
import { SPageMeta } from '../generated/metadata'

// Detects API drift in `@shopify/app-bridge-types`, which the hand-written wrappers in
// src/lib/app-bridge mirror. The sync workflow bumps the package and runs this spec.

const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, '../../../')
const abtDir = path.join(repoRoot, 'node_modules', '@shopify', 'app-bridge-types')
const snapshotPath = path.resolve(here, '../app-bridge/abt-snapshot.json')

interface Snapshot {
  appBridgeTypes: string
  /** The `@shopify/app-bridge-react` version whose behaviour the wrappers mirror. */
  appBridgeReact: string
  interfaces: Record<string, string>
}

function readSnapshot(): Snapshot {
  if (!existsSync(snapshotPath)) {
    throw new Error(
      `${path.relative(repoRoot, snapshotPath)} is missing. Create it as {"appBridgeReact": "<version>"}, with the @shopify/app-bridge-react version the wrappers mirror set by hand, then run \`UPDATE_APP_BRIDGE_SNAPSHOT=1 npx vitest run app-bridge-drift\` to fill in the rest.`,
    )
  }
  return JSON.parse(readFileSync(snapshotPath, 'utf8')) as Snapshot
}

/**
 * Hand-written files that name the mirrored `@shopify/app-bridge-react` version: the
 * App Bridge sources (their JSDoc ships in the `.d.ts` files), AGENTS.md and the App
 * Bridge docs page in every locale.
 */
function versionMentionFiles(): string[] {
  const sources = readdirSync(path.join(repoRoot, 'src/lib/app-bridge'))
    .filter((name) => name.endsWith('.ts'))
    .map((name) => `src/lib/app-bridge/${name}`)
  const locales = readdirSync(path.join(repoRoot, 'docs'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => `docs/${entry.name}/app-bridge/index.md`)
    .filter((file) => existsSync(path.join(repoRoot, file)))
  return [...sources, 'AGENTS.md', 'docs/app-bridge/index.md', ...locales]
}

/**
 * `app-bridge-react` followed, within a short stretch of non-digits (a closing backtick
 * or link, a line break, a localized "(version "), by an x.y.z version. The version may
 * end the line or be followed by punctuation.
 */
const VERSION_MENTION = /app-bridge-react[^\d]{0,90}?(\d+\.\d+\.\d+)(?![\d.]*\d)/g

/** One per App Bridge docs page (11 locales), AGENTS.md and 9 App Bridge sources. */
const MIN_VERSION_MENTIONS = 21

/** ABT interfaces the wrappers depend on; their normalized text is hashed. */
const HASHED_INTERFACES = [
  'AppBridgeElements',
  'AugmentedElements',
  'MenuItemProperties',
  'UIModalAttributes',
  '_UIModalAttributes',
  '_UIModalElement',
  'UIModalElement$1',
  'UISaveBarAttributes',
  '_UISaveBarAttributes',
  '_UISaveBarElement',
  'UISaveBarElement$1',
  'UISaveBarChildren',
  'UITitleBarAttributes',
  '_UITitleBarAttributes',
  'UITitleBarChildren',
  'UITitleBarElement$1',
  'UINavMenuAttributes',
  'UINavMenuElement$1',
  'SAppWindowAttributes',
  '_SAppWindowElement',
  'SAppWindowElement$1',
  'SAppNavAttributes',
  'SAppNavLinkAttributes',
  'SAppNavElement$1',
  'SPageElement',
  'SPageChildren',
]

const abtSource = readFileSync(path.join(abtDir, 'dist', 'index.d.ts'), 'utf8')
const abtVersion = (
  JSON.parse(readFileSync(path.join(abtDir, 'package.json'), 'utf8')) as { version: string }
).version

/** The text of a top-level `interface Name ... {` block, up to its closing `}` at column 0. */
function interfaceBlock(name: string): string {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = new RegExp(
    `^(?:export )?interface ${escaped}\\b[^\\n]*\\{\\n[\\s\\S]*?^\\}`,
    'm',
  ).exec(abtSource)
  if (!match) throw new Error(`interface ${name} not found in @shopify/app-bridge-types`)
  return match[0]
}

/** JSDoc and whitespace are stripped, so only structural changes change the hash. */
function normalizedHash(block: string): string {
  const normalized = block
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return createHash('sha256').update(normalized).digest('hex')
}

/** Top-level member names of an interface block (`"ui-modal": ...` or `heading?: ...`). */
function memberNames(block: string): string[] {
  const body = block.replace(/\/\*[\s\S]*?\*\//g, '')
  return [...body.matchAll(/^\t"?([\w$-]+)"?\??:/gm)].map((m) => m[1]!).toSorted()
}

describe('@shopify/app-bridge-types drift', () => {
  it('declares the App Bridge elements the wrappers and raw-tag types cover', () => {
    expect(
      memberNames(interfaceBlock('AppBridgeElements')),
      'New or removed App Bridge element: add or remove a wrapper in src/lib/app-bridge and a GlobalComponents entry in src/lib/app-bridge/elements.ts',
    ).toEqual([
      's-app-nav',
      's-app-window',
      's-page',
      'ui-modal',
      'ui-nav-menu',
      'ui-save-bar',
      'ui-title-bar',
    ])
  })

  it('keeps the s-page title-bar slots that SPage forwards', () => {
    expect(
      memberNames(interfaceBlock('SPageChildren')),
      'The s-page title-bar slots changed: check SPage and the App Bridge docs page',
    ).toEqual(['accessory', 'breadcrumbActions', 'primaryAction', 'secondaryActions'])
    expect(memberNames(interfaceBlock('SPageElement'))).toEqual(['children', 'heading'])
  })

  it('types every s-page title-bar slot on SPage', () => {
    const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
    for (const slot of memberNames(interfaceBlock('SPageChildren')).map(kebab)) {
      expect(
        SPageMeta.slots,
        `EXTRA_SLOTS in scripts/data/extra-slots.mjs lacks "${slot}"`,
      ).toContain(slot)
    }
  })

  it('names the mirrored @shopify/app-bridge-react version everywhere', () => {
    const { appBridgeReact } = readSnapshot()
    const mentions: { at: string; version: string }[] = []
    const filesWithout: string[] = []
    for (const file of versionMentionFiles()) {
      const text = readFileSync(path.join(repoRoot, file), 'utf8')
      const before = mentions.length
      for (const match of text.matchAll(VERSION_MENTION)) {
        const offset = match.index + match[0].length - match[1]!.length
        const line = text.slice(0, offset).split('\n').length
        mentions.push({ at: `${file}:${line}`, version: match[1]! })
      }
      if (mentions.length === before && !file.startsWith('src/')) filesWithout.push(file)
    }
    expect(filesWithout, 'These files no longer name the version; update the spec').toEqual([])
    expect(mentions.length).toBeGreaterThanOrEqual(MIN_VERSION_MENTIONS)
    const mismatches = mentions
      .filter((mention) => mention.version !== appBridgeReact)
      .map((mention) => `${mention.at} (${mention.version})`)
    expect(
      mismatches,
      `abt-snapshot.json's appBridgeReact is ${appBridgeReact}; update these mentions to match`,
    ).toEqual([])
  })

  it('matches the reviewed interface snapshot', () => {
    const interfaces = Object.fromEntries(
      HASHED_INTERFACES.map((name) => [name, normalizedHash(interfaceBlock(name))]),
    )
    if (process.env.UPDATE_APP_BRIDGE_SNAPSHOT) {
      // `appBridgeReact` is edited by hand when the wrappers are ported to a new version.
      const snapshot: Snapshot = {
        appBridgeTypes: abtVersion,
        appBridgeReact: readSnapshot().appBridgeReact,
        interfaces,
      }
      writeFileSync(snapshotPath, `${JSON.stringify(snapshot, null, 2)}\n`)
    }
    const recorded = readSnapshot()
    expect(
      interfaces,
      `An App Bridge interface changed since @shopify/app-bridge-types ${recorded.appBridgeTypes} (now ${abtVersion}). Review the wrappers in src/lib/app-bridge against the diff, then run \`UPDATE_APP_BRIDGE_SNAPSHOT=1 npx vitest run app-bridge-drift\``,
    ).toEqual(recorded.interfaces)
  })

  it('keeps the element methods and events the wrappers call', () => {
    expectTypeOf<UIModalElement['show']>().toEqualTypeOf<() => Promise<void>>()
    expectTypeOf<UIModalElement['hide']>().toEqualTypeOf<() => Promise<void>>()
    expectTypeOf<UIModalElement['content']>().toEqualTypeOf<HTMLElement | undefined>()
    expectTypeOf<UISaveBarElement['show']>().toEqualTypeOf<() => Promise<void>>()
    expectTypeOf<UISaveBarElement['hide']>().toEqualTypeOf<() => Promise<void>>()
    expectTypeOf<UISaveBarElement['discardConfirmation']>().toEqualTypeOf<boolean>()
    expectTypeOf<SAppWindowElement['show']>().toEqualTypeOf<() => Promise<void>>()
    expectTypeOf<SAppWindowElement['hide']>().toEqualTypeOf<() => Promise<void>>()
    expectTypeOf<Parameters<UIModalElement['addEventListener']>[0]>().toEqualTypeOf<
      'show' | 'hide'
    >()
    expectTypeOf<Parameters<UISaveBarElement['addEventListener']>[0]>().toEqualTypeOf<
      'show' | 'hide'
    >()
    expectTypeOf<Parameters<SAppWindowElement['addEventListener']>[0]>().toEqualTypeOf<
      'show' | 'hide'
    >()
    expectTypeOf<typeof shopify>().toEqualTypeOf<ShopifyGlobal>()
  })

  it('keeps the wrapper prop sets', () => {
    expectTypeOf<keyof ModalProps>().toEqualTypeOf<'id' | 'variant' | 'src' | 'open'>()
    expectTypeOf<AppBridgeModalProps>().toEqualTypeOf<ModalProps>()
    expectTypeOf<keyof SaveBarProps>().toEqualTypeOf<'id' | 'discardConfirmation' | 'open'>()
    expectTypeOf<keyof AppWindowProps>().toEqualTypeOf<'id' | 'src' | 'open'>()
    expectTypeOf<AppWindowProps['src']>().toEqualTypeOf<string>()
    expectTypeOf<keyof TitleBarProps>().toEqualTypeOf<'title'>()
    expectTypeOf<keyof NavMenuProps>().toEqualTypeOf<never>()
  })

  it('types every raw App Bridge tag except s-page, which SPage already covers', () => {
    expectTypeOf<AppBridgeElementTagName>().toEqualTypeOf<
      'ui-modal' | 'ui-save-bar' | 's-app-window' | 'ui-title-bar' | 'ui-nav-menu' | 's-app-nav'
    >()
    expectTypeOf<JSX.IntrinsicElements['s-page']['heading']>().toEqualTypeOf<PageProps['heading']>()
  })
})
