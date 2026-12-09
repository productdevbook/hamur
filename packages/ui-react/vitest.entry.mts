import { readFileSync, statSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import ts from 'typescript'

export interface EntryOptions {
  /** `tests/ui-upstream/react/src`. */
  upstream: string
  /** `packages/ui-react/src`. */
  source: string
  /** The components that upstream tests reach through their public entry. */
  components: ReadonlySet<string>
  /**
   * Imports of an upstream test that stay on the component's own file in `source`: the test's path
   * under `upstream`, then the specifiers. Each is a recorded divergence, not a fallback.
   */
  allowed?: Readonly<Record<string, readonly string[]>>
}

const TEST_FILE = /\.test\.[cm]?[jt]sx?$/

const isFile = (path: string) => statSync(path, { throwIfNoEntry: false })?.isFile() === true

/**
 * Resolves what an upstream test imports from a component that moved to `react-next`
 * (`PRIMITIVE_COMPONENTS`): the component's public entry, `source/<id>/index.ts`.
 */
export function createEntryResolver(options: EntryOptions) {
  const { upstream, source, components, allowed = {} } = options
  const exportCache = new Map<string, Set<string>>()
  const importCache = new Map<string, Map<string, string[]>>()

  const entryOf = (id: string) => {
    const entry = resolve(source, id, 'index.ts')
    if (!isFile(entry))
      throw new Error(
        `hamur: "${id}" is listed in PRIMITIVE_COMPONENTS but ${relative(source, entry)} does not exist, ` +
          `so upstream tests cannot reach it. Add the public entry or remove "${id}" from the list.`,
      )
    return entry
  }

  function exportsOf(entry: string) {
    let names = exportCache.get(entry)
    if (names) return names
    const program = ts.createProgram([entry], {
      noEmit: true,
      skipLibCheck: true,
      types: [],
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ESNext,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
    })
    const checker = program.getTypeChecker()
    const file = program.getSourceFile(entry)
    const symbol = file && checker.getSymbolAtLocation(file)
    names = new Set(symbol ? checker.getExportsOfModule(symbol).map((s) => s.name) : [])
    exportCache.set(entry, names)
    return names
  }

  /** The names `importer` imports from each specifier (`*` for a namespace import). */
  function importsOf(importer: string) {
    let imports = importCache.get(importer)
    if (imports) return imports
    imports = new Map()
    const file = ts.createSourceFile(
      importer,
      readFileSync(importer, 'utf8'),
      ts.ScriptTarget.ESNext,
    )
    for (const statement of file.statements) {
      if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier))
        continue
      const names: string[] = []
      const clause = statement.importClause
      if (clause?.name) names.push('default')
      const bindings = clause?.namedBindings
      if (bindings && ts.isNamespaceImport(bindings)) names.push('*')
      else if (bindings)
        for (const element of bindings.elements)
          names.push((element.propertyName ?? element.name).text)
      const specifier = statement.moduleSpecifier.text
      imports.set(specifier, [...(imports.get(specifier) ?? []), ...names])
    }
    importCache.set(importer, imports)
    return imports
  }

  return {
    /** `source/<id>/index.ts` for the path `upstream/<id>` of a listed component. */
    entryForPath(path: string) {
      const id = relative(upstream, path)
      return components.has(id) ? entryOf(id) : undefined
    },
    /**
     * The entry for a relative import from an upstream test into a listed component's files, or
     * undefined when the import is not one. Throws, naming the test file and the import, when the
     * entry does not export what the test imports.
     */
    relative(specifier: string, importer: string) {
      const file = importer.split('?')[0]
      if (!TEST_FILE.test(file)) return undefined
      const path = resolve(dirname(file), specifier)
      const inside = relative(upstream, path)
      if (inside.startsWith('..')) return undefined
      const id = inside.split('/')[0]
      if (!components.has(id)) return undefined
      const test = relative(upstream, file)
      if (allowed[test]?.includes(specifier)) return undefined
      const entry = entryOf(id)
      const names = importsOf(file).get(specifier) ?? []
      const exported = exportsOf(entry)
      const missing = names.filter((name) => name !== '*' && !exported.has(name))
      if (missing.length)
        throw new Error(
          `hamur: ${test} imports ${missing.join(', ')} from '${specifier}', which ` +
            `${relative(source, entry)} (the public entry of "${id}") does not export. ` +
            `A test reaches a moved component through its public entry; export the name from the ` +
            `entry, or record the import in PRIMITIVE_TEST_IMPORTS with the reason.`,
        )
      return entry
    },
  }
}
