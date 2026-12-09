// Renders src/lib/generated/*.ts from the normalized component model
// (scripts/lib/manifest.mjs). No I/O: scripts/generate.mjs writes the returned text.

/**
 * @typedef {import('./manifest.mjs').Component} Component
 * @typedef {{ ts: string, embeddable: boolean, original?: string }} Converted the
 *   TypeScript written for a manifest type; `original` is the manifest text when it had to
 *   fall back
 * @typedef {Omit<Component, 'props' | 'events' | 'methods' | 'readonlyMembers'> & {
 *   props: Array<Component['props'][number] & { converted: Converted }>,
 *   events: Array<Component['events'][number] & { converted: Converted }>,
 *   methods: Array<Component['methods'][number] & { converted: Converted }>,
 *   readonlyMembers: Array<Component['readonlyMembers'][number] & { converted: Converted }>,
 * }} TypedComponent
 */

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

/**
 * Decides the TypeScript type written for every prop, event, method and readonly member.
 * A manifest prop type that is not embeddable becomes `string` only when the element's
 * real property takes a string (`checkPropertyType`, scripts/lib/polaris-prop-types.mjs);
 * otherwise `unknown`, reported in `unknownProps`.
 *
 * @param {Component[]} components
 * @param {(tagName: string, propName: string, manifestType: string) => 'string' | { unknown: string }} checkPropertyType
 * @returns {{ components: TypedComponent[], unknownProps: string[] }}
 */
export function resolveTypes(components, checkPropertyType) {
  /** Props typed `unknown` because their manifest type is not a string type. */
  const unknownProps = []
  const typed = components.map((c) => ({
    ...c,
    props: c.props.map((p) => {
      const converted = convertTypeText(p.type)
      const checked = converted.embeddable ? 'string' : checkPropertyType(c.tagName, p.name, p.type)
      if (checked !== 'string') {
        converted.ts = 'unknown'
        unknownProps.push(`${c.tagName} ${p.name} (${checked.unknown}): ${p.type}`)
      }
      return { ...p, converted }
    }),
    events: c.events.map((e) => ({ ...e, converted: convertEventTypeText(e.type) })),
    methods: c.methods.map((m) => ({ ...m, converted: convertMethodTypeText(m.type) })),
    readonlyMembers: c.readonlyMembers.map((m) => ({
      ...m,
      converted: convertReadonlyMemberTypeText(m.type),
    })),
  }))
  return { components: typed, unknownProps }
}

// ---------------------------------------------------------------------------
// Output helpers
// ---------------------------------------------------------------------------

function banner(version) {
  return [
    '// Generated by scripts/generate.mjs from @shopify/polaris-types@' + version + '.',
    '// DO NOT EDIT — re-run `npm run generate` after updating @shopify/polaris-types.',
    '',
  ].join('\n')
}

function jsonLiteral(value) {
  return JSON.stringify(value)
}

/** The `original manifest type` comment line of a member whose type fell back. */
function originalTypeComment(converted) {
  return `  /** original manifest type: ${converted.original.replace(/\*\//g, '*\\/')} */`
}

// ---------------------------------------------------------------------------
// metadata.ts
// ---------------------------------------------------------------------------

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

/**
 * metadata.ts: one exported const per component, and no aggregate object: `components.ts`
 * imports each const by name, so a bundler drops the metadata of every wrapper an app does
 * not import.
 *
 * @param {Component[]} components
 * @param {string} version the @shopify/polaris-types version, for the banner
 */
export function renderMetadata(components, version) {
  const lines = []
  lines.push(banner(version))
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
    lines.push(`  slots: ${jsonLiteral(c.slots.map((s) => s.name))},`)
    lines.push('}')
    lines.push('')
  }
  return lines.join('\n')
}

// ---------------------------------------------------------------------------
// types.ts
// ---------------------------------------------------------------------------

/**
 * types.ts: the `XProps`, `XEvents` and `XElement` interfaces of every component.
 *
 * @param {TypedComponent[]} components from `resolveTypes`
 * @param {string} version the @shopify/polaris-types version, for the banner
 */
export function renderTypes(components, version) {
  const lines = []
  lines.push(banner(version))
  for (const c of components) {
    lines.push(`export interface ${c.typeName}Props {`)
    for (const p of c.props) {
      if (!p.converted.embeddable) lines.push(originalTypeComment(p.converted))
      lines.push(`  ${p.name}?: ${p.converted.ts}`)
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
        if (!e.converted.embeddable) lines.push(originalTypeComment(e.converted))
        lines.push(`  ${e.name}: ${e.converted.ts}`)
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
      if (!m.converted.embeddable) lines.push(originalTypeComment(m.converted))
      lines.push(`  readonly ${m.name}: ${m.converted.ts}`)
    }
    for (const m of c.methods) {
      if (!m.converted.embeddable) lines.push(originalTypeComment(m.converted))
      lines.push(`  ${m.name}${m.converted.ts}`)
    }
    lines.push('}')
    lines.push('')
  }
  return lines.join('\n')
}

// ---------------------------------------------------------------------------
// components.ts
// ---------------------------------------------------------------------------

/**
 * components.ts: the `S*` wrappers and the `componentTags` list.
 *
 * @param {Component[]} components
 * @param {string} version the @shopify/polaris-types version, for the banner
 */
export function renderComponents(components, version) {
  const lines = []
  lines.push(banner(version))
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
    const named = c.slots.map((slot) => slot.name).filter((name) => name !== '')
    typeArgs.push(named.length > 0 ? named.map((name) => jsonLiteral(name)).join(' | ') : 'never')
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

/**
 * elements.ts: augments Vue's `GlobalComponents` so Volar / vue-tsc type-check and
 * autocomplete raw `<s-button variant="…">` tags, not just the `SButton` wrappers.
 * Published as the types-only subpath `polaris-vue-elements/elements`, never imported by
 * index.ts: users opt in explicitly, because a global augmentation would collide with any
 * hand-written shim of the same tags already in their project.
 *
 * @param {Component[]} components
 * @param {string} version the @shopify/polaris-types version, for the banner
 */
export function renderElements(components, version) {
  const lines = []
  lines.push(banner(version))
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
      `    ${jsonLiteral(c.tagName)}: PolarisElementTag<${c.typeName}Props, ${c.typeName}Events, ${c.typeName}Element, ${jsonLiteral(c.tagName)}>`,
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
