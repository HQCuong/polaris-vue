#!/usr/bin/env node
// Generates src/lib/generated/* from @shopify/polaris-types' Custom Elements Manifest.
//
// Usage: node scripts/generate.mjs
//
// This script must be deterministic and idempotent: running it twice in a row must
// produce zero diff. It fails loudly (non-zero exit, clear message) if the manifest
// shape doesn't match what the generator assumes, so a Shopify update that changes the
// schema is caught immediately instead of silently producing bad output.

import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

import { vModelOverrides } from '../src/lib/overrides.ts'
import { domEventType } from './dom-event-types.mjs'
import { renderTokensCss } from './tokens-lib.mjs'
import { createPropertyTypeChecker } from './polaris-prop-types.mjs'
import { EXTRA_SLOTS } from './extra-slots.mjs'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(scriptDir, '..')

const polarisTypesDir = path.join(repoRoot, 'node_modules', '@shopify', 'polaris-types')
const manifestPath = path.join(polarisTypesDir, 'dist', 'custom-elements.json')
const pkgPath = path.join(polarisTypesDir, 'package.json')

const outDir = path.join(repoRoot, 'src', 'lib', 'generated')

function fail(message) {
  console.error(`[generate] ${message}`)
  process.exit(1)
}

function assert(condition, message) {
  if (!condition) fail(message)
}

// ---------------------------------------------------------------------------
// Load inputs
// ---------------------------------------------------------------------------

let manifestRaw
try {
  manifestRaw = readFileSync(manifestPath, 'utf8')
} catch (error) {
  fail(
    `could not read manifest at ${manifestPath}: ${error.message}. Is @shopify/polaris-types installed?`,
  )
}

let manifest
try {
  manifest = JSON.parse(manifestRaw)
} catch (error) {
  fail(`manifest at ${manifestPath} is not valid JSON: ${error.message}`)
}

let polarisTypesPkg
try {
  polarisTypesPkg = JSON.parse(readFileSync(pkgPath, 'utf8'))
} catch (error) {
  fail(`could not read ${pkgPath}: ${error.message}`)
}

const polarisTypesVersion = polarisTypesPkg.version
assert(
  typeof polarisTypesVersion === 'string' && polarisTypesVersion.length > 0,
  '@shopify/polaris-types package.json is missing a "version" field',
)

// ---------------------------------------------------------------------------
// Schema assumption guards + extraction
// ---------------------------------------------------------------------------

assert(Array.isArray(manifest.modules), 'manifest.modules is not an array')

/** @type {Array<{tagName: string, name: string, members: unknown[], events: unknown[], attributes: unknown[], slots: unknown[]}>} */
const rawComponents = []

for (const mod of manifest.modules) {
  for (const decl of mod.declarations ?? []) {
    if (!decl.tagName) continue
    rawComponents.push(decl)
  }
}

assert(rawComponents.length > 0, 'no components with a tagName were found in the manifest')

// Identifier-like JS property name: starts with a letter, only letters/digits.
const IDENTIFIER_RE = /^[A-Za-z][A-Za-z0-9]*$/

/** `<tag> <member>` for every manifest member left out of the public props. */
const droppedMembers = []

// How the runtime delivers a prop to the element (see `ComponentPropMeta.kind`):
// - `boolean`: a bare attribute, present when on.
// - `property`: a DOM property, assigned once the element is defined. Used for values an
//   attribute cannot carry (arrays, objects, files, ...) and for every v-model prop, so
//   the controlled value is set on the upgraded element rather than as an attribute that
//   the element reads as its default.
// - `attribute`: an attribute (Vue may still set it as a property when the element has one).
// Template-literal types (s-image `aspectRatio`: `${number}/${number}`) are strings, so
// their `${...}` placeholders don't count as an object type.
const NON_PRIMITIVE_TYPE_RE = /\[\]|Array<|Record<|\{|=>|\bDate\b|\bFile\b|Element/

function propKind(typeText, isModelProp) {
  if (isModelProp) return 'property'
  const withoutTemplateLiterals = typeText.replace(/`[^`]*`/g, '``')
  if (NON_PRIMITIVE_TYPE_RE.test(withoutTemplateLiterals)) return 'property'
  return typeText === 'boolean' ? 'boolean' : 'attribute'
}

// Two props backed by one attribute (`defaultValue` / `value` -> `value`, `defaultChecked` /
// `checked` -> `checked`): the attribute is the element's default, so the `default*` prop is
// marked `forceAttribute` and the runtime writes it with Vue's `^` attribute key. Without
// that Vue sees `value in el` and sets the `value` property, leaving `defaultValue` empty.
function isDefaultOf(candidate, controlled) {
  return (
    candidate.name ===
    `default${controlled.name.charAt(0).toUpperCase()}${controlled.name.slice(1)}`
  )
}

function markSharedAttributes(tagName, props) {
  const byAttribute = new Map()
  for (const prop of props) {
    if (!prop.attribute) continue
    const group = byAttribute.get(prop.attribute) ?? []
    group.push(prop)
    byAttribute.set(prop.attribute, group)
  }
  for (const [attribute, group] of byAttribute) {
    if (group.length < 2) continue
    const names = group.map((p) => p.name).join(', ')
    assert(
      group.length === 2,
      `"${tagName}" has ${group.length} props on attribute "${attribute}": ${names}`,
    )
    const [a, b] = group
    const defaultProp = isDefaultOf(a, b) ? a : isDefaultOf(b, a) ? b : null
    assert(
      defaultProp,
      `"${tagName}" props ${names} share attribute "${attribute}" but neither is the other's default* prop`,
    )
    assert(
      defaultProp.kind !== 'property',
      `"${tagName}" prop "${defaultProp.name}" shares attribute "${attribute}" but is not attribute-typed`,
    )
    defaultProp.forceAttribute = true
  }
}

function toPascalCase(kebab) {
  return kebab
    .split('-')
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1).toLowerCase())
    .join('')
}

function toComponentName(tagName) {
  assert(tagName.startsWith('s-'), `tag "${tagName}" does not start with "s-"`)
  return `S${toPascalCase(tagName.slice(2))}`
}

const components = []

for (const raw of rawComponents) {
  assert(
    typeof raw.tagName === 'string' && raw.tagName.length > 0,
    'component is missing a tagName',
  )
  assert(
    typeof raw.name === 'string' && raw.name.length > 0,
    `component "${raw.tagName}" is missing a name`,
  )

  const fields = (raw.members ?? []).filter((m) => m.kind === 'field')
  const attributes = raw.attributes ?? []
  assert(Array.isArray(attributes), `component "${raw.tagName}" has a non-array attributes field`)

  const attributesByFieldName = new Map()
  for (const attr of attributes) {
    assert(
      typeof attr.name === 'string',
      `component "${raw.tagName}" has an attribute with no name`,
    )
    // The manifest links an attribute back to its property via `fieldName`; fall back
    // to matching lowercase(field name) === attribute name if that's ever missing.
    const fieldName = typeof attr.fieldName === 'string' ? attr.fieldName : attr.name
    attributesByFieldName.set(fieldName.toLowerCase(), attr)
  }

  // A field whose type text is a function signature (e.g. `() => void`) is a method on
  // the custom element's JS interface, not a settable property — the manifest's
  // `members` list makes no distinction between the two ("field" covers both class
  // properties and class methods), so we detect it here by shape and route it to
  // `methods` instead of `props`. Setting an HTML attribute for a method does nothing.
  const FUNCTION_TYPE_RE = /=>/

  const vModel = vModelOverrides[raw.tagName]

  const props = []
  const methods = []
  const readonlyMembers = []
  for (const field of fields) {
    // Skip synthetic/private/static members that aren't real instance props
    // (e.g. `[internals]`, inherited static flags, or unnamed members).
    if (!field.name || !IDENTIFIER_RE.test(field.name)) continue
    if (field.privacy === 'private' || field.privacy === 'protected') continue
    if (field.static) continue

    const typeText = field.type && typeof field.type.text === 'string' ? field.type.text : 'string'

    if (FUNCTION_TYPE_RE.test(typeText)) {
      methods.push({ name: field.name, type: typeText })
      continue
    }

    // Not settable from a template: readonly members (e.g. s-drop-zone `files`, typed
    // `readonly File[]`) and `children`, an artifact of the Preact-based element typings.
    if (field.readonly === true || /^readonly\s/.test(typeText) || field.name === 'children') {
      droppedMembers.push(`${raw.tagName} ${field.name}`)
      // Still part of the element's interface (`XElement`), as a readonly property.
      if (field.name !== 'children') readonlyMembers.push({ name: field.name, type: typeText })
      continue
    }

    const attr = attributesByFieldName.get(field.name.toLowerCase())
    props.push({
      name: field.name,
      attribute: attr ? attr.name : null,
      type: typeText,
      kind: propKind(typeText, vModel?.prop === field.name),
    })
  }
  props.sort((a, b) => a.name.localeCompare(b.name))
  markSharedAttributes(raw.tagName, props)
  if (vModel) {
    const modelProp = props.find((p) => p.name === vModel.prop)
    assert(
      modelProp,
      `overrides.ts binds v-model of "${raw.tagName}" to "${vModel.prop}", which is not a prop of it`,
    )
  }
  methods.sort((a, b) => a.name.localeCompare(b.name))

  const events = (raw.events ?? []).map((e) => {
    assert(typeof e.name === 'string', `component "${raw.tagName}" has an event with no name`)
    const typeText = e.type && typeof e.type.text === 'string' ? e.type.text : 'CustomEvent'
    return { name: e.name, type: domEventType(raw.tagName, e.name, typeText) }
  })
  events.sort((a, b) => a.name.localeCompare(b.name))

  const slots = (raw.slots ?? []).map((s) => (typeof s.name === 'string' ? s.name : ''))
  for (const { name } of EXTRA_SLOTS[raw.tagName] ?? []) if (!slots.includes(name)) slots.push(name)
  slots.sort((a, b) => a.localeCompare(b))

  components.push({
    tagName: raw.tagName,
    exportName: toComponentName(raw.tagName),
    typeName: toPascalCase(raw.tagName.slice(2)),
    props,
    events,
    slots,
    methods,
    readonlyMembers,
    vModel,
  })
}

components.sort((a, b) => a.tagName.localeCompare(b.tagName))

// Guard against tag collisions producing duplicate export names.
const seenExportNames = new Set()
for (const c of components) {
  assert(
    !seenExportNames.has(c.exportName),
    `duplicate export name "${c.exportName}" derived from tag "${c.tagName}"`,
  )
  seenExportNames.add(c.exportName)
}

// ---------------------------------------------------------------------------
// TS type text conversion (manifest type text -> embeddable TS, or a safe fallback)
// ---------------------------------------------------------------------------

const STRING_LITERAL_RE = /^"[^"]*"$/

function convertTypeText(typeText) {
  const tokens = typeText
    .split('|')
    .map((t) => t.trim())
    .filter(Boolean)

  if (tokens.length > 0 && tokens.every((t) => STRING_LITERAL_RE.test(t))) {
    return { ts: tokens.join(' | '), embeddable: true }
  }

  const nonUndefined = tokens.filter((t) => t !== 'undefined' && t !== 'null')
  if (nonUndefined.length === 1 && ['string', 'boolean', 'number'].includes(nonUndefined[0])) {
    return { ts: nonUndefined[0], embeddable: true }
  }

  if (typeText === 'string[]' || typeText === 'boolean[]' || typeText === 'number[]') {
    return { ts: typeText, embeddable: true }
  }

  return { ts: 'string', embeddable: false, original: typeText }
}

// An event type is embeddable as-is only when it is a bare DOM event type reference
// (`Event`, `CustomEvent`, or a `domEventType` correction such as `MouseEvent`) — no
// generics, no unions. Anything else (e.g. a `CallbackEventListener<...>` generic) falls
// back to `CustomEvent`, with the original manifest text preserved in a comment,
// consistent with how prop types fall back above.
const EMBEDDABLE_EVENT_TYPES = new Set(['Event', 'CustomEvent', 'MouseEvent', 'FocusEvent'])

function convertEventTypeText(typeText) {
  if (EMBEDDABLE_EVENT_TYPES.has(typeText)) {
    return { ts: typeText, embeddable: true }
  }
  return { ts: 'CustomEvent', embeddable: false, original: typeText }
}

// A method type is embeddable as a zero-arg `(): void` signature only when it is
// exactly `() => void` — the only shape the manifest currently produces (see
// `s-modal`'s `hideOverlay`/`showOverlay`/`toggleOverlay`). Anything else falls back to
// a generic call signature, with the original manifest text preserved in a comment,
// consistent with the prop/event type fallbacks above.
function convertMethodTypeText(typeText) {
  if (typeText === '() => void') {
    return { ts: '(): void', embeddable: true }
  }
  return { ts: '(...args: unknown[]): unknown', embeddable: false, original: typeText }
}

// A readonly member's type (s-drop-zone `files`: `readonly File[]`) is embeddable when it
// is an array of a DOM type or a primitive; anything else falls back to `unknown`, with
// the original manifest text preserved in a comment.
const READONLY_MEMBER_TYPE_RE = /^(readonly\s+)?(File|string|number|boolean)\[\]$/

function convertReadonlyMemberTypeText(typeText) {
  const match = READONLY_MEMBER_TYPE_RE.exec(typeText)
  if (match) return { ts: `readonly ${match[2]}[]`, embeddable: true }
  return { ts: 'unknown', embeddable: false, original: typeText }
}

// ---------------------------------------------------------------------------
// Output helpers
// ---------------------------------------------------------------------------

function banner() {
  return [
    '// Generated by scripts/generate.mjs from @shopify/polaris-types@' + polarisTypesVersion + '.',
    '// DO NOT EDIT — re-run `npm run generate` after updating @shopify/polaris-types.',
    '',
  ].join('\n')
}

function jsonLiteral(value) {
  return JSON.stringify(value)
}

// ---------------------------------------------------------------------------
// metadata.ts
// ---------------------------------------------------------------------------

// One exported const per component, and no aggregate object: `components.ts` imports each
// const by name, so a bundler drops the metadata of every wrapper an app does not import.
function renderPropMeta(p) {
  const fields = [
    `name: ${jsonLiteral(p.name)}`,
    `attribute: ${jsonLiteral(p.attribute)}`,
    `kind: ${jsonLiteral(p.kind)}`,
  ]
  if (p.kind === 'property' && p.type === 'boolean') fields.push('boolean: true')
  if (p.forceAttribute) fields.push('forceAttribute: true')
  return `{ ${fields.join(', ')} }`
}

function renderMetadata() {
  const lines = []
  lines.push(banner())
  lines.push("import type { ComponentMeta } from '../runtime/createWrapper.js'")
  lines.push('')
  for (const c of components) {
    lines.push(`export const ${c.exportName}Meta: ComponentMeta = {`)
    lines.push(`  tagName: ${jsonLiteral(c.tagName)},`)
    lines.push('  props: [')
    for (const p of c.props) {
      lines.push(`    ${renderPropMeta(p)},`)
    }
    lines.push('  ],')
    lines.push(`  events: ${jsonLiteral(c.events.map((e) => e.name))},`)
    lines.push(`  slots: ${jsonLiteral(c.slots)},`)
    lines.push('}')
    lines.push('')
  }
  return lines.join('\n')
}

// ---------------------------------------------------------------------------
// types.ts
// ---------------------------------------------------------------------------

// A manifest type that is not embeddable becomes `string` only when the element's real
// property takes a string (scripts/polaris-prop-types.mjs); otherwise `unknown`, reported.
const checkPropertyType = createPropertyTypeChecker(repoRoot)
/** Props typed `unknown` because their manifest type is not a string type. */
const unknownProps = []

function renderTypes() {
  const lines = []
  lines.push(banner())
  for (const c of components) {
    lines.push(`export interface ${c.typeName}Props {`)
    for (const p of c.props) {
      const converted = convertTypeText(p.type)
      const checked = converted.embeddable ? 'string' : checkPropertyType(c.tagName, p.name, p.type)
      if (checked !== 'string') {
        converted.ts = 'unknown'
        unknownProps.push(`${c.tagName} ${p.name} (${checked.unknown}): ${p.type}`)
      }
      if (converted.embeddable) {
        lines.push(`  ${p.name}?: ${converted.ts}`)
      } else {
        lines.push(
          `  /** original manifest type: ${converted.original.replace(/\*\//g, '*\\/')} */`,
        )
        lines.push(`  ${p.name}?: ${converted.ts}`)
      }
    }
    lines.push('}')
    lines.push('')

    if (c.events.length === 0) {
      // An empty interface would allow any non-nullish value (and trip
      // @typescript-eslint/no-empty-object-type), so components with no manifest events
      // get a type alias that has no keys instead.
      lines.push(`export type ${c.typeName}Events = Record<string, never>`)
    } else {
      lines.push(`export interface ${c.typeName}Events {`)
      for (const e of c.events) {
        const converted = convertEventTypeText(e.type)
        if (!converted.embeddable) {
          lines.push(
            `  /** original manifest type: ${converted.original.replace(/\*\//g, '*\\/')} */`,
          )
        }
        lines.push(`  ${e.name}: ${converted.ts}`)
      }
      lines.push('}')
    }
    lines.push('')

    // The element's interface, the type of the wrapper's `$el` and of `currentTarget` in
    // its event listeners. Like the element classes in @shopify/polaris-types, every
    // property is present once the element is defined (the runtime returns its default,
    // never `undefined`, for one that was not set), so the props are `Required`. A prop
    // that `HTMLElement` also declares (`prefix`, `hidden`, `dir`, ...) takes the Polaris
    // type, as in Shopify's classes: `Omit` drops the `HTMLElement` member.
    lines.push(`/**`)
    lines.push(` * The \`<${c.tagName}>\` element once the Polaris runtime has defined it: its`)
    lines.push(` * properties and methods.`)
    lines.push(` */`)
    lines.push(
      `export interface ${c.typeName}Element extends Omit<HTMLElement, keyof ${c.typeName}Props>, Required<${c.typeName}Props> {`,
    )
    for (const m of c.readonlyMembers) {
      const converted = convertReadonlyMemberTypeText(m.type)
      if (!converted.embeddable) {
        lines.push(
          `  /** original manifest type: ${converted.original.replace(/\*\//g, '*\\/')} */`,
        )
      }
      lines.push(`  readonly ${m.name}: ${converted.ts}`)
    }
    for (const m of c.methods) {
      const converted = convertMethodTypeText(m.type)
      if (!converted.embeddable) {
        lines.push(
          `  /** original manifest type: ${converted.original.replace(/\*\//g, '*\\/')} */`,
        )
      }
      lines.push(`  ${m.name}${converted.ts}`)
    }
    lines.push('}')
    lines.push('')
  }
  return lines.join('\n')
}

// ---------------------------------------------------------------------------
// components.ts
// ---------------------------------------------------------------------------

function renderComponents() {
  const lines = []
  lines.push(banner())
  lines.push("import { createWrapper } from '../runtime/createWrapper.js'")
  lines.push(
    `import { ${components.map((c) => `${c.exportName}Meta`).join(', ')} } from './metadata.js'`,
  )
  const typeImports = components.flatMap((c) => [
    `${c.typeName}Props`,
    `${c.typeName}Events`,
    `${c.typeName}Element`,
  ])
  lines.push(`import type { ${typeImports.join(', ')} } from './types.js'`)
  lines.push('')
  for (const c of components) {
    const typeArgs = [`${c.typeName}Props`, `${c.typeName}Events`, `${c.typeName}Element`]
    // The v-model type: the type of the prop overrides.ts binds `modelValue` to.
    typeArgs.push(
      c.vModel ? `NonNullable<${c.typeName}Props[${jsonLiteral(c.vModel.prop)}]>` : 'never',
    )
    // The named slots, so vue-tsc rejects a misspelled `<template #name>`.
    const named = c.slots.filter((slot) => slot !== '')
    typeArgs.push(named.length > 0 ? named.map((slot) => jsonLiteral(slot)).join(' | ') : 'never')
    // `#__PURE__` lets bundlers drop the wrappers an app does not import.
    lines.push(
      `export const ${c.exportName} = /*#__PURE__*/ createWrapper<${typeArgs.join(', ')}>(${c.exportName}Meta)`,
    )
  }
  lines.push('')
  lines.push('export const componentTags = [')
  for (const c of components) {
    lines.push(`  ${jsonLiteral(c.tagName)},`)
  }
  lines.push('] as const')
  lines.push('')
  return lines.join('\n')
}

// ---------------------------------------------------------------------------
// elements.ts — opt-in types for raw <s-*> tags
// ---------------------------------------------------------------------------

// Augments Vue's `GlobalComponents` so Volar / vue-tsc type-check and autocomplete raw
// `<s-button variant="…">` tags, not just the `SButton` wrappers. Published as the
// types-only subpath `polaris-vue-elements/elements`, never imported by index.ts: users
// opt in explicitly, because a global augmentation would collide with any hand-written
// shim of the same tags already in their project.
function renderElements() {
  const lines = []
  lines.push(banner())
  lines.push("import type { PolarisElementTag } from '../runtime/createWrapper.js'")
  const typeImports = components.flatMap((c) => [
    `${c.typeName}Props`,
    `${c.typeName}Events`,
    `${c.typeName}Element`,
  ])
  lines.push(`import type { ${typeImports.join(', ')} } from './types.js'`)
  lines.push('')
  lines.push("declare module 'vue' {")
  lines.push('  interface GlobalComponents {')
  for (const c of components) {
    lines.push(
      `    ${jsonLiteral(c.tagName)}: PolarisElementTag<${c.typeName}Props, ${c.typeName}Events, ${c.typeName}Element>`,
    )
  }
  lines.push('  }')
  lines.push('}')
  lines.push('')
  lines.push('/** Every Polaris tag this augmentation types. */')
  lines.push('export type PolarisElementTagName =')
  for (const c of components) {
    lines.push(`  | ${jsonLiteral(c.tagName)}`)
  }
  lines.push('')
  return lines.join('\n')
}

// ---------------------------------------------------------------------------
// Write files
// ---------------------------------------------------------------------------

mkdirSync(outDir, { recursive: true })

writeFileSync(path.join(outDir, 'metadata.ts'), renderMetadata())
writeFileSync(path.join(outDir, 'types.ts'), renderTypes())
if (unknownProps.length > 0) {
  console.warn(
    `[generate] ${unknownProps.length} prop(s) typed \`unknown\`: their manifest type has no embeddable form and is not a string type. Add a conversion in convertTypeText for:\n  ${unknownProps.join('\n  ')}`,
  )
}
writeFileSync(path.join(outDir, 'components.ts'), renderComponents())
writeFileSync(path.join(outDir, 'elements.ts'), renderElements())

const manifestHash = createHash('sha256').update(manifestRaw).digest('hex')
writeFileSync(
  path.join(outDir, 'manifest-hash.json'),
  JSON.stringify({ hash: manifestHash, version: polarisTypesVersion }, null, 2) + '\n',
)

console.warn(
  `[generate] wrote ${components.length} components to ${path.relative(repoRoot, outDir)}`,
)
console.warn(
  `[generate] left out of the props (readonly or children): ${droppedMembers.join(', ')}`,
)

// tokens/tokens.css from the committed tokens/tokens.json (offline; the extraction from the
// Polaris CDN is a separate step, `node scripts/extract-tokens.mjs`).
const tokensDir = path.join(repoRoot, 'tokens')
let tokensDoc
try {
  tokensDoc = JSON.parse(readFileSync(path.join(tokensDir, 'tokens.json'), 'utf8'))
} catch (error) {
  fail(`could not read tokens/tokens.json: ${error.message}. Run node scripts/extract-tokens.mjs`)
}
assert(
  typeof tokensDoc.source === 'string' && tokensDoc.tokens && typeof tokensDoc.tokens === 'object',
  'tokens/tokens.json must have "source" and "tokens"',
)
writeFileSync(path.join(tokensDir, 'tokens.css'), renderTokensCss(tokensDoc))
console.warn(`[generate] wrote ${Object.keys(tokensDoc.tokens).length} tokens to tokens/tokens.css`)
