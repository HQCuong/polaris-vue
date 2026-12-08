// The one reader of @shopify/polaris-types' Custom Elements Manifest. It validates the
// shape the generators assume and returns one normalized component model, which
// scripts/generate.mjs (the wrappers) and scripts/generate-docs.mjs (the reference pages)
// both render from, so the two cannot disagree about what a component's props, events,
// methods and slots are.
//
// A manifest that does not match the assumptions fails loudly (`fail`), so a Shopify update
// that changes the schema is caught instead of silently producing bad output.

import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'

// A TypeScript file: Node strips its types on import (see `engines` in package.json).
import { vModelOverrides } from '../../src/lib/overrides.ts'
import { EXTRA_SLOTS } from '../data/extra-slots.mjs'
import { assert, fail, repoRoot } from './cli.mjs'
import { domEventType } from './dom-event-types.mjs'

/**
 * @typedef {{ prop: string, event: string }} VModel
 * @typedef {{
 *   name: string,
 *   attribute: string | null,
 *   type: string,
 *   kind: 'boolean' | 'property' | 'attribute',
 *   forceAttribute?: true,
 *   description: string,
 * }} Prop `type` is the manifest's type text; `description` its trimmed description ('' if none)
 * @typedef {{ name: string, type: string, description: string }} Method
 * @typedef {{ name: string, type: string }} Member
 * @typedef {{ name: string, description: string }} Slot `name` is '' for the default slot
 * @typedef {{
 *   tagName: string,
 *   exportName: string,
 *   typeName: string,
 *   props: Prop[],
 *   events: Member[],
 *   slots: Slot[],
 *   methods: Method[],
 *   readonlyMembers: Member[],
 *   vModel: VModel | undefined,
 * }} Component
 * @typedef {{ components: Component[], droppedMembers: string[] }} ComponentModel
 */

// Identifier-like JS property name: starts with a letter, only letters/digits.
const IDENTIFIER_RE = /^[A-Za-z][A-Za-z0-9]*$/

// A field whose type text is a function signature (e.g. `() => void`) is a method on the
// custom element's JS interface, not a settable property: the manifest's `members` list
// makes no distinction between the two ("field" covers both class properties and class
// methods), so it is detected by shape and routed to `methods` instead of `props`.
const FUNCTION_TYPE_RE = /=>/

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

const descriptionOf = (value) => (typeof value === 'string' ? value.trim() : '')

/**
 * `button-group` -> `ButtonGroup`.
 *
 * @param {string} kebab
 */
export function toPascalCase(kebab) {
  return kebab
    .split('-')
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1).toLowerCase())
    .join('')
}

/**
 * The wrapper's export name: `s-button-group` -> `SButtonGroup`.
 *
 * @param {string} tagName
 */
export function toComponentName(tagName) {
  assert(tagName.startsWith('s-'), `tag "${tagName}" does not start with "s-"`)
  return `S${toPascalCase(tagName.slice(2))}`
}

/**
 * Reads the installed manifest and the version of the package it comes from.
 *
 * @param {string} [root] repository root
 * @returns {{ path: string, raw: string, hash: string, version: string, manifest: any }}
 *   `hash` is the sha256 of the manifest file, as recorded in generated/manifest-hash.json
 */
export function readManifest(root = repoRoot) {
  const polarisTypesDir = path.join(root, 'node_modules', '@shopify', 'polaris-types')
  const manifestPath = path.join(polarisTypesDir, 'dist', 'custom-elements.json')
  const pkgPath = path.join(polarisTypesDir, 'package.json')

  let raw
  try {
    raw = readFileSync(manifestPath, 'utf8')
  } catch (error) {
    fail(
      `could not read manifest at ${manifestPath}: ${error.message}. Is @shopify/polaris-types installed?`,
    )
  }

  let manifest
  try {
    manifest = JSON.parse(raw)
  } catch (error) {
    fail(`manifest at ${manifestPath} is not valid JSON: ${error.message}`)
  }

  let pkg
  try {
    pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))
  } catch (error) {
    fail(`could not read ${pkgPath}: ${error.message}`)
  }
  const version = pkg.version
  assert(
    typeof version === 'string' && version.length > 0,
    '@shopify/polaris-types package.json is missing a "version" field',
  )

  return {
    path: manifestPath,
    raw,
    hash: createHash('sha256').update(raw).digest('hex'),
    version,
    manifest,
  }
}

/**
 * Validates a parsed manifest and normalizes it: components sorted by tag, each with its
 * props, events, slots and methods sorted by name.
 *
 * @param {any} manifest the parsed Custom Elements Manifest
 * @param {{
 *   vModel?: Record<string, VModel>,
 *   extraSlots?: Record<string, Slot[]>,
 * }} [options] default to src/lib/overrides.ts and scripts/data/extra-slots.mjs
 * @returns {ComponentModel} `droppedMembers` lists `<tag> <member>` for every manifest
 *   member left out of the props (readonly members and `children`)
 */
export function buildComponentModel(manifest, options = {}) {
  const { vModel: vModelByTag = vModelOverrides, extraSlots = EXTRA_SLOTS } = options

  assert(Array.isArray(manifest.modules), 'manifest.modules is not an array')

  const rawComponents = []
  for (const mod of manifest.modules) {
    for (const decl of mod.declarations ?? []) {
      if (!decl.tagName) continue
      rawComponents.push(decl)
    }
  }
  assert(rawComponents.length > 0, 'no components with a tagName were found in the manifest')

  /** @type {Component[]} */
  const components = []
  /** @type {string[]} */
  const droppedMembers = []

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

    const vModel = vModelByTag[raw.tagName]

    const props = []
    const methods = []
    const readonlyMembers = []
    for (const field of fields) {
      // Skip synthetic/private/static members that aren't real instance props
      // (e.g. `[internals]`, inherited static flags, or unnamed members).
      if (!field.name || !IDENTIFIER_RE.test(field.name)) continue
      if (field.privacy === 'private' || field.privacy === 'protected') continue
      if (field.static) continue

      const typeText =
        field.type && typeof field.type.text === 'string' ? field.type.text : 'string'
      const description = descriptionOf(field.description)

      if (FUNCTION_TYPE_RE.test(typeText)) {
        methods.push({ name: field.name, type: typeText, description })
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
        description,
      })
    }
    props.sort((a, b) => a.name.localeCompare(b.name))
    markSharedAttributes(raw.tagName, props)
    if (vModel) {
      assert(
        props.some((p) => p.name === vModel.prop),
        `overrides.ts binds v-model of "${raw.tagName}" to "${vModel.prop}", which is not a prop of it`,
      )
    }
    methods.sort((a, b) => a.name.localeCompare(b.name))

    const events = (raw.events ?? []).map((e) => {
      assert(typeof e.name === 'string', `component "${raw.tagName}" has an event with no name`)
      const typeText = e.type && typeof e.type.text === 'string' ? e.type.text : 'CustomEvent'
      // The manifest types native DOM events as CustomEvent; see dom-event-types.mjs.
      return { name: e.name, type: domEventType(raw.tagName, e.name, typeText) }
    })
    events.sort((a, b) => a.name.localeCompare(b.name))

    const slots = (raw.slots ?? []).map((s) => ({
      name: typeof s.name === 'string' ? s.name : '',
      description: descriptionOf(s.description),
    }))
    // Slots Shopify documents that the manifest leaves out.
    for (const extra of extraSlots[raw.tagName] ?? []) {
      if (slots.some((slot) => slot.name === extra.name)) continue
      slots.push({ name: extra.name, description: extra.description })
    }
    slots.sort((a, b) => a.name.localeCompare(b.name))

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

  for (const tag of Object.keys(vModelByTag)) {
    assert(
      components.some((c) => c.tagName === tag),
      `v-model override references unknown tag "${tag}" (not found in the manifest)`,
    )
  }

  return { components, droppedMembers }
}

/**
 * Reads the installed manifest and returns its normalized component model, with the
 * manifest's hash and the @shopify/polaris-types version it came from.
 *
 * @param {string} [root] repository root
 * @returns {ComponentModel & { version: string, hash: string }}
 */
export function loadComponentModel(root = repoRoot) {
  const { manifest, version, hash } = readManifest(root)
  return { ...buildComponentModel(manifest), version, hash }
}
