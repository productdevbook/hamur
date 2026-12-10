/**
 * Reads a component's parts from a React package with the TypeScript checker: each part's props
 * (aliases, generics and inherited props resolved), its data attributes and CSS variables.
 *
 * A prop is documented when one of its declarations lives in the repository, not in
 * `node_modules`: `className`, `render`, `style` and the part's own props are, the HTML attributes
 * inherited from `@types/react` are not. Upstream's generated reference uses the same rule.
 */
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import ts from 'typescript'

export interface PropDoc {
  name: string
  type: string
  default: string | null
  required: boolean
  description: string
}

export interface AttributeDoc {
  name: string
  type?: string
  description: string
}

export interface PartDoc {
  name: string
  export: string
  description: string
  props: PropDoc[]
  /** Every prop name the part accepts, HTML attributes included. */
  acceptedNames: Set<string>
  /** The props marked `@ignore`, which upstream's reference leaves out. */
  ignoredNames: Set<string>
  dataAttributes: AttributeDoc[]
  cssVariables: AttributeDoc[]
}

export interface ExportDoc {
  name: string
  description: string
}

export interface ComponentDoc {
  /** The namespace (`Dialog`), or the single part's export (`Button`). */
  namespace: string
  parts: PartDoc[]
  /** Value exports that are not parts (such as `Handle`, `createHandle`, `useDirection`). */
  others: ExportDoc[]
}

export interface ReactProgram {
  /**
   * The component a package's `src/<id>/index.ts` exports: the parts of its `export * as X`
   * namespace, or the exports that are parts themselves (`Button`). `null` when it exports none,
   * unless `partless` names the component (`Hotkeys`): then its functions are `others` of a
   * component with no parts.
   */
  read(indexFile: string, partless?: string): ComponentDoc | null
}

const TYPE_FLAGS =
  ts.TypeFormatFlags.NoTruncation |
  ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope |
  ts.TypeFormatFlags.UseFullyQualifiedType

const inRepo = (decl: ts.Declaration) => !decl.getSourceFile().fileName.includes('/node_modules/')
const ATTRIBUTE_EXPORT = /(DataAttributes|CssVariables|CssVars)$/

/** The sibling files that state a part's data attributes and CSS variables, when not exported. */
function attributeFiles(componentFile: string, exportName: string) {
  const dir = dirname(componentFile)
  return {
    data: join(dir, `${exportName}DataAttributes.ts`),
    css: join(dir, `${exportName}CssVars.ts`),
  }
}

/**
 * A tag of the prop's own declaration. The checker's `getJsDocTags` also returns the tags of the
 * member it overrides (`Toolbar.Separator`'s `orientation` would get `Separator`'s `@default`),
 * which upstream's reference does not.
 */
function ownTagOf(symbol: ts.Symbol, name: string) {
  for (const declaration of symbol.declarations ?? []) {
    const tag = ts.getJSDocTags(declaration).find((t) => t.tagName.text === name)
    if (tag) return ts.getTextOfJSDocComment(tag.comment)?.trim() ?? ''
  }
  return null
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name)

/** One checker for every index file, so both packages share the cost of loading React's types. */
export function createReactProgram(root: string, indexFiles: string[]): ReactProgram {
  const config = ts.getParsedCommandLineOfConfigFile(
    join(root, 'packages/ui-react/tsconfig.json'),
    {},
    { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => {} },
  )!
  const program = ts.createProgram(indexFiles, { ...config.options, noEmit: true })
  const checker = program.getTypeChecker()

  const docOf = (symbol: ts.Symbol) =>
    ts.displayPartsToString(symbol.getDocumentationComment(checker)).trim()
  const tagOf = (symbol: ts.Symbol, name: string) => {
    const tag = symbol.getJsDocTags(checker).find((t) => t.name === name)
    return tag ? ts.displayPartsToString(tag.text).trim() : null
  }
  const resolve = (symbol: ts.Symbol) =>
    symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
  function readProp(symbol: ts.Symbol): PropDoc {
    const optional = (symbol.flags & ts.SymbolFlags.Optional) !== 0
    const text = checker.typeToString(checker.getTypeOfSymbol(symbol), undefined, TYPE_FLAGS)
    // An optional prop's `| undefined` is implied by "not required".
    const type = optional ? text.replace(/^undefined \| | \| undefined$/, '') : text
    return {
      name: symbol.name,
      type,
      default: ownTagOf(symbol, 'default'),
      required: !optional,
      description: docOf(symbol),
    }
  }

  function readAttributes(moduleSymbol: ts.Symbol | undefined, withType: boolean): AttributeDoc[] {
    if (!moduleSymbol) return []
    return checker.getExportsOfModule(moduleSymbol).map((exported) => {
      const value = checker.getTypeOfSymbol(resolve(exported))
      const name = value.isStringLiteral() ? value.value : exported.name
      const doc: AttributeDoc = { name, description: docOf(exported) }
      if (withType) doc.type = tagOf(exported, 'type')?.replace(/^\{|\}$/g, '') ?? 'string'
      return doc
    })
  }
  /**
   * Where a prop is first declared in the repository, as a sortable key. The checker lists the
   * props of a mapped type (`Omit<Menu.Root.Props, ...>`) in the order of its internal type ids,
   * which depends on what else the program holds; the declaration order does not.
   */
  const declaredAt = (symbol: ts.Symbol) => {
    const declaration = symbol.declarations!.find(inRepo)!
    const file = declaration.getSourceFile().fileName.replace(root, '')
    return `${file}:${String(declaration.getStart()).padStart(8, '0')}`
  }
  const fileModule = (file: string) => {
    const source = existsSync(file) ? program.getSourceFile(file) : undefined
    return source && checker.getSymbolAtLocation(source)
  }

  function factoryPropsOf(component: ts.Symbol) {
    const declaration = component.valueDeclaration
    if (!declaration || !ts.isVariableDeclaration(declaration)) return undefined
    const module = checker.getSymbolAtLocation(declaration.getSourceFile())
    const props = module?.exports?.get(`${component.name}Props` as ts.__String)
    return props && props.flags & ts.SymbolFlags.TypeAlias ? props : undefined
  }

  /**
   * The names a module exports as values, read from its statements: `export type *` makes the
   * checker list a part's merged symbol (`DialogRoot`) among the exports, which are types there.
   */
  function valueExports(moduleSymbol: ts.Symbol): ts.Symbol[] {
    const names = new Set<string>()
    const exports = checker.getExportsOfModule(moduleSymbol)
    for (const declaration of moduleSymbol.declarations ?? []) {
      if (!ts.isSourceFile(declaration)) continue
      for (const statement of declaration.statements) {
        if (ts.isExportDeclaration(statement)) {
          if (statement.isTypeOnly) continue
          const clause = statement.exportClause
          if (!clause) {
            // `export * from './x'`: every value export of that module.
            const target =
              statement.moduleSpecifier && checker.getSymbolAtLocation(statement.moduleSpecifier)
            if (target) for (const e of valueExports(target)) names.add(e.name)
          } else if (ts.isNamespaceExport(clause)) names.add(clause.name.text)
          else for (const e of clause.elements) if (!e.isTypeOnly) names.add(e.name.text)
        } else if (
          ts.canHaveModifiers(statement) &&
          ts.getModifiers(statement)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) &&
          !ts.isInterfaceDeclaration(statement) &&
          !ts.isTypeAliasDeclaration(statement)
        ) {
          if (ts.isVariableStatement(statement)) {
            for (const d of statement.declarationList.declarations)
              if (ts.isIdentifier(d.name)) names.add(d.name.text)
          } else if ((statement as ts.DeclarationStatement).name) {
            names.add(((statement as ts.DeclarationStatement).name as ts.Identifier).text)
          }
        }
      }
    }
    return exports.filter((e) => names.has(e.name))
  }

  return {
    read(indexFile, partless) {
      const source = program.getSourceFile(indexFile)
      if (!source) throw new Error(`docs: ${indexFile} is not in the program`)
      const exports = valueExports(checker.getSymbolAtLocation(source)!)
      const attributeModules = new Map(
        exports.filter((e) => ATTRIBUTE_EXPORT.test(e.name)).map((e) => [e.name, resolve(e)]),
      )
      let namespace: string | null = null
      const parts: PartDoc[] = []
      const others: ExportDoc[] = []

      function readPart(exported: ts.Symbol, prefix: string): boolean {
        const component = resolve(exported)
        // A part is an export whose namespace declares `Props`; `Handle` and `createHandle` are not.
        // A part made by a factory (`withMentionInputState(ComboboxList)`) has no namespace, and is
        // a part when its module exports `<Export>Props` beside it.
        const propsAlias =
          component.exports?.get('Props' as ts.__String) ?? factoryPropsOf(component)
        if (!propsAlias) return false
        const propsType = checker.getDeclaredTypeOfSymbol(propsAlias)
        const all = checker.getPropertiesOfType(propsType)
        const documented = all.filter((p) => p.declarations?.some(inRepo))
        const declaration = component.valueDeclaration ?? component.declarations![0]
        const files = attributeFiles(declaration.getSourceFile().fileName, component.name)
        // The attributes the index exports for the part (`DialogPopupDataAttributes`), else the
        // component's sibling files.
        const attributes = (suffix: string, file: string) =>
          attributeModules.get(`${prefix}${suffix}`) ?? fileModule(file)
        parts.push({
          name: exported.name,
          export: component.name,
          description: docOf(component),
          props: documented
            .filter((p) => ownTagOf(p, 'ignore') === null)
            .toSorted((a, b) => declaredAt(a).localeCompare(declaredAt(b)))
            .map(readProp),
          acceptedNames: new Set(all.map((p) => p.name)),
          ignoredNames: new Set(
            documented.filter((p) => ownTagOf(p, 'ignore') !== null).map((p) => p.name),
          ),
          dataAttributes: readAttributes(attributes('DataAttributes', files.data), false),
          cssVariables: readAttributes(attributes('CssVariables', files.css), true),
        })
        return true
      }

      for (const exported of exports) {
        if (attributeModules.has(exported.name)) continue
        const target = resolve(exported)
        if (
          target.flags & ts.SymbolFlags.ValueModule &&
          !target.exports?.has('Props' as ts.__String)
        ) {
          // `export * as Dialog from './index.parts'`
          namespace = exported.name
          for (const member of valueExports(target)) {
            if (!readPart(member, `${exported.name}${member.name}`)) {
              others.push({ name: member.name, description: docOf(resolve(member)) })
            }
          }
        } else if (readPart(exported, exported.name)) {
          namespace ??= exported.name
        } else {
          others.push({ name: exported.name, description: docOf(target) })
        }
      }
      if (!parts.length && partless)
        return { namespace: partless, parts, others: others.toSorted(byName) }
      if (!namespace || !parts.length) return null
      return { namespace, parts: parts.toSorted(byName), others: others.toSorted(byName) }
    },
  }
}

export interface ReferencePart {
  /** Prop name to its default (`null` when the table says `-`). */
  props: Map<string, string | null>
  dataAttributes: string[]
  cssVariables: string[]
}

/**
 * Reads upstream's generated reference (`tests/ui-upstream/react-reference/components/<id>/types.md`):
 * the `**Root Props:**`, `**Popup Data Attributes:**` and `**Popup CSS Variables:**` tables.
 */
export function readUpstreamReference(markdown: string) {
  const parts = new Map<string, ReferencePart>()
  let add: ((cells: string[]) => void) | null = null
  for (const line of markdown.split('\n')) {
    const heading = /^\*\*(\w+) (Props|Data Attributes|CSS Variables):\*\*$/.exec(line)
    if (heading) {
      const [, name, kind] = heading
      if (!parts.has(name))
        parts.set(name, { props: new Map(), dataAttributes: [], cssVariables: [] })
      const part = parts.get(name)!
      add =
        kind === 'Props'
          ? (cells) =>
              part.props.set(cells[0], cells[2] === '-' ? null : cells[2].replace(/^`|`$/g, ''))
          : (cells) =>
              (kind === 'CSS Variables' ? part.cssVariables : part.dataAttributes).push(cells[0])
      continue
    }
    if (!line.startsWith('|')) {
      if (line.trim()) add = null
      continue
    }
    // `| name | type | default | description |`, after the header and the `| :--- |` rule.
    const cells = line
      .slice(1, -1)
      .split(/(?<!\\)\|/)
      .map((cell) => cell.trim())
    // A required prop is written `name\*`.
    cells[0] = cells[0].replace(/`/g, '').replace(/\\\*$/, '')
    if (add && !/^(Prop|Attribute|Variable|:?-+)$/.test(cells[0])) add(cells)
  }
  return parts
}
