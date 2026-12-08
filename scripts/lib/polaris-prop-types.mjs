// Reads the real TypeScript type of a Polaris element property from @shopify/polaris-types,
// for scripts/lib/wrappers.mjs: a manifest type it cannot embed (an alias such as
// `MaybeResponsive<...>`, or a union TypeScript printed truncated) is typed `string` only
// when the element's property takes a string.

import path from 'node:path'
import ts from 'typescript'

import { fail } from './cli.mjs'

/**
 * Returns `check(tagName, propName, manifestType)`, which gives `'string'` when the property
 * takes a string, or `{ unknown: reason }` when it must not be narrowed to `string`: a
 * non-string type (a number, an object, an array), a type that did not resolve (TypeScript's
 * error type behaves like `any`), an `any` the manifest does not also say, or a property
 * the element class lacks.
 */
export function createPropertyTypeChecker(repoRoot) {
  // A virtual entry file; compared resolved, as TypeScript normalizes the paths it asks for.
  const entry = path.resolve(repoRoot, '__polaris_element_map__.ts')
  const isEntry = (file) => path.resolve(file) === entry
  const source = "import '@shopify/polaris-types'\nexport type ElementMap = HTMLElementTagNameMap\n"
  const options = {
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    types: [],
    lib: ['lib.es2022.d.ts', 'lib.dom.d.ts'],
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
  }
  const host = ts.createCompilerHost(options)
  const getSourceFile = host.getSourceFile.bind(host)
  host.getSourceFile = (file, language) =>
    isEntry(file) ? ts.createSourceFile(file, source, language) : getSourceFile(file, language)
  const fileExists = host.fileExists.bind(host)
  host.fileExists = (file) => isEntry(file) || fileExists(file)
  const program = ts.createProgram([entry], options, host)
  const checker = program.getTypeChecker()
  const entryFile = program.getSourceFiles().find((file) => isEntry(file.fileName))
  if (!entryFile) fail('polaris-prop-types: the virtual entry file was not loaded')
  const alias = entryFile.statements.find(ts.isTypeAliasDeclaration)
  const elementMap = checker.getTypeAtLocation(alias.name)
  if (!checker.getPropertyOfType(elementMap, 's-button')) {
    fail('polaris-prop-types: @shopify/polaris-types did not register its elements')
  }

  return (tagName, propName, manifestType) => {
    const element = checker.getPropertyOfType(elementMap, tagName)
    if (!element) return { unknown: `<${tagName}> is not in HTMLElementTagNameMap` }
    const prop = checker.getPropertyOfType(checker.getTypeOfSymbol(element), propName)
    if (!prop) return { unknown: `<${tagName}> has no property "${propName}"` }
    const type = checker.getNonNullableType(checker.getTypeOfSymbol(prop))
    if (type.flags & ts.TypeFlags.Any) {
      // `any` from Polaris itself (label, details, error: `ComponentChildren = any`) is a
      // string in practice, as the manifest says; an unresolved type is also `any`-like.
      if (type.intrinsicName === 'error') return { unknown: 'its type did not resolve' }
      return manifestType.trim() === 'any' ? 'string' : { unknown: 'its type resolved to any' }
    }
    return checker.isTypeAssignableTo(type, checker.getStringType())
      ? 'string'
      : { unknown: `its type is ${checker.typeToString(type).slice(0, 80)}` }
  }
}
