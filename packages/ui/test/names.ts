/**
 * Compares a styled component's names with shadcn's `base-vega` item saved under
 * `fixtures/shadcn/` (docs/design/10-ui.md, Compatibility): the exported names of a file and the
 * variant keys of its `cva` definitions. Both sides are read from source text the same way, so a
 * difference is a difference in names, not in how they were read.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), 'fixtures/shadcn')

export interface ShadcnFile {
  path: string
  content?: string
  type: string
  target?: string
}

export interface ShadcnItem {
  name: string
  type: string
  dependencies?: string[]
  registryDependencies?: string[]
  files?: ShadcnFile[]
  cssVars?: Record<string, Record<string, string>>
  [key: string]: unknown
}

export interface ShadcnFixture {
  source: string
  fetched: string
  item: ShadcnItem
}

/** The names of the saved fixtures (`card` for `fixtures/shadcn/card.json`), sorted. */
export function fixtureNames(): string[] {
  return readdirSync(FIXTURES)
    .filter((file) => file.endsWith('.json'))
    .map((file) => file.slice(0, -'.json'.length))
    .toSorted()
}

export function loadFixture(name: string): ShadcnFixture {
  return JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), 'utf8'))
}

/** The content of the fixture's file whose path ends with `suffix` (its first file by default). */
export function fixtureSource(fixture: ShadcnFixture, suffix?: string): string {
  const file = fixture.item.files?.find((entry) => (suffix ? entry.path.endsWith(suffix) : true))
  if (file?.content === undefined) {
    throw new Error(`${fixture.item.name}: no file${suffix ? ` ending in ${suffix}` : ''}`)
  }
  return file.content
}

function parse(source: string) {
  return ts.createSourceFile('source.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
}

function hasExport(node: ts.Node) {
  return (
    ts.canHaveModifiers(node) &&
    (ts.getModifiers(node) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
  )
}

/** Value and type names a module exports, sorted (`export { A as B }` counts as `B`). */
export function exportedNames(source: string): string[] {
  const names = new Set<string>()
  for (const statement of parse(source).statements) {
    if (ts.isExportDeclaration(statement)) {
      if (statement.exportClause && ts.isNamedExports(statement.exportClause)) {
        statement.exportClause.elements.forEach((element) => names.add(element.name.text))
      }
    } else if (ts.isVariableStatement(statement) && hasExport(statement)) {
      statement.declarationList.declarations.forEach((declaration) => {
        if (ts.isIdentifier(declaration.name)) {
          names.add(declaration.name.text)
        } else if (ts.isObjectBindingPattern(declaration.name)) {
          // `export const { useAppTable: useDataTable } = createTableHook(...)` (Vue's Data Table).
          for (const element of declaration.name.elements) {
            if (ts.isIdentifier(element.name)) names.add(element.name.text)
          }
        }
      })
    } else if (
      (ts.isFunctionDeclaration(statement) ||
        ts.isClassDeclaration(statement) ||
        ts.isInterfaceDeclaration(statement) ||
        ts.isTypeAliasDeclaration(statement)) &&
      hasExport(statement) &&
      statement.name
    ) {
      names.add(statement.name.text)
    }
  }
  return [...names].toSorted()
}

function propertyName(name: ts.PropertyName) {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) {
    return name.text
  }
  throw new Error(`Unsupported property name: ${name.getText()}`)
}

function objectProperty(object: ts.ObjectLiteralExpression, key: string) {
  for (const property of object.properties) {
    if (
      ts.isPropertyAssignment(property) &&
      propertyName(property.name) === key &&
      ts.isObjectLiteralExpression(property.initializer)
    ) {
      return property.initializer
    }
  }
  return undefined
}

function keysOf(object: ts.ObjectLiteralExpression) {
  return object.properties.map((property) => {
    if (!ts.isPropertyAssignment(property)) {
      throw new Error(`Unsupported property: ${property.getText()}`)
    }
    return propertyName(property.name)
  })
}

export interface Variants {
  /** Variant name to its option keys, in source order (`{ variant: ['default', 'outline'] }`). */
  variants: Record<string, string[]>
  defaultVariants: Record<string, string>
}

/** The variant keys of every `const <name> = cva(...)` in the module, by constant name. */
export function cvaVariants(source: string): Record<string, Variants> {
  const result: Record<string, Variants> = {}
  const visit = (node: ts.Node) => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      ts.isCallExpression(node.initializer) &&
      ts.isIdentifier(node.initializer.expression) &&
      node.initializer.expression.text === 'cva'
    ) {
      const config = node.initializer.arguments[1]
      const entry: Variants = { variants: {}, defaultVariants: {} }
      if (config && ts.isObjectLiteralExpression(config)) {
        const variants = objectProperty(config, 'variants')
        for (const key of variants ? keysOf(variants) : []) {
          const options = objectProperty(variants!, key)
          entry.variants[key] = options ? keysOf(options) : []
        }
        const defaults = objectProperty(config, 'defaultVariants')
        for (const property of defaults?.properties ?? []) {
          if (ts.isPropertyAssignment(property) && ts.isStringLiteral(property.initializer)) {
            entry.defaultVariants[propertyName(property.name)] = property.initializer.text
          }
        }
      }
      result[node.name.text] = entry
    }
    ts.forEachChild(node, visit)
  }
  visit(parse(source))
  return result
}

export interface NameDifference {
  missing: string[]
  extra: string[]
}

/** Names the fixture has and `ours` lacks (`missing`), and the other way round (`extra`). */
export function compareNames(ours: string[], theirs: string[]): NameDifference {
  return {
    missing: theirs.filter((name) => !ours.includes(name)),
    extra: ours.filter((name) => !theirs.includes(name)),
  }
}
