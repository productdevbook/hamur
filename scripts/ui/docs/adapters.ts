/**
 * Reads the prop and event names each adapter declares, per part, from its source with
 * `oxc-parser` (a syntax scan, no type checking). Svelte components are read through their
 * `<script>` blocks, extracted with `svelte/compiler`.
 *
 * A component is read from the adapter's `src/<id>/index.ts`, starting at the export named like
 * React's namespace (`Dialog`) or single part (`Button`), and following re-exports across files:
 *
 * - Vue: the namespace object's values (`Root: DialogRoot`, `Item: Menu.Item`), or the exported
 *   `defineComponent` bindings named `<Namespace><Part>`; then `defineComponent({ props, emits })`,
 *   through spreads, conditionals and factories. A part of `createParts(primitive, tags,
 *   capability)` is read from the primitive's descriptors, as `createParts` declares them: the
 *   root's options (`defaultX` and the `xChange` emit of a controlled one), the slot's props, and
 *   the capability's `props`.
 * - Svelte: the `.svelte` files the namespace (`export * as Dialog from './index.parts'`) or the
 *   single export resolves to; the members of the `$props()` type (with its `extends`) and the
 *   destructured names.
 * - Angular: the classes of the `export const Dialog = [...]` list, or the exported directive
 *   classes named `<Namespace><Part>`; their `input()`, `input.required()`, `model()` and
 *   `output()` fields.
 * - Solid: the part functions the namespace or the single export resolves to; the members of the
 *   first parameter's type (with its `extends`).
 *
 * Members marked `@internal` are skipped, as are index signatures.
 *
 * A default is kept as written (`false`, `'bottom'`): `gen.ts` compares one written as a literal
 * with the documented default.
 */
import { packageDir } from '../lib/layout'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { parseSync } from 'oxc-parser'
import { parse as parseSvelte } from 'svelte/compiler'

export type Framework = 'vue' | 'svelte' | 'angular' | 'solid'
export const FRAMEWORKS: Framework[] = ['vue', 'svelte', 'angular', 'solid']

export interface AdapterName {
  name: string
  /** `prop`, or `event` for a Vue emit or an Angular output. */
  kind: 'prop' | 'event'
  /** The default as written in the source (`false`), when it states one. */
  default: string | null
}

/** Part name (`Root`) to the names it declares, in source order. */
export type AdapterParts = Map<string, AdapterName[]>

type Node = any

interface ParsedFile {
  path: string
  body: Node[]
  text: string
  comments: { value: string; end: number }[]
  /** A `.svelte` file's markup. */
  template?: Node
}

const cache = new Map<string, ParsedFile>()

function parseFile(path: string): ParsedFile {
  let parsed = cache.get(path)
  if (parsed) return parsed
  const code = readFileSync(path, 'utf8')
  if (path.endsWith('.svelte')) {
    // Both script blocks, module first, joined into one TypeScript text.
    const ast = parseSvelte(code, { modern: true }) as Node
    const text = [ast.module, ast.instance]
      .filter(Boolean)
      .map((script: Node) => code.slice(script.content.start, script.content.end))
      .join('\n')
    parsed = { ...fromText(path, `${path}.ts`, text), template: ast.fragment }
  } else {
    parsed = fromText(path, path, code)
  }
  cache.set(path, parsed)
  return parsed
}

function fromText(path: string, parseName: string, text: string): ParsedFile {
  const result = parseSync(parseName, text)
  if (result.errors.length)
    throw new Error(`docs: cannot parse ${path}: ${result.errors[0].message}`)
  return { path, body: result.program.body, text, comments: result.comments }
}

const sourceOf = (file: ParsedFile, node: Node) => file.text.slice(node.start, node.end)

/** A default as written, whitespace removed. */
// A string literal keeps its spaces (`' / '`); any other default is compared without them.
const defaultOf = (file: ParsedFile, node: Node) =>
  node.type === 'Literal' && typeof node.value === 'string'
    ? sourceOf(file, node)
    : sourceOf(file, node).replace(/\s+/g, '')

/** The JSDoc block that ends right before `node` says `@internal`. */
function isInternal(file: ParsedFile, node: Node) {
  const comment = file.comments.filter((c) => c.end <= node.start).pop()
  return (
    !!comment &&
    comment.value.includes('@internal') &&
    !file.text.slice(comment.end, node.start).trim()
  )
}

const PACKAGES = resolve(import.meta.dirname, '../../../packages')

/** A relative import, or one of a workspace package (`@hamur/ui-dom/popups/x`). */
function resolveImport(from: string, specifier: string): string | null {
  const workspace = /^@hamur\/ui-(\w+)(?:\/(.+))?$/.exec(specifier)
  if (!workspace && !specifier.startsWith('.')) return null
  const base = workspace
    ? resolve(PACKAGES, `ui-${workspace[1]}`, 'src', workspace[2] ?? 'index')
    : resolve(dirname(from), specifier)
  const candidates = [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`]
  return candidates.find((c) => existsSync(c) && statSync(c).isFile()) ?? null
}

const nameOf = (node: Node): string => node?.name ?? node?.value

/** `./x.svelte` is a component, or the module `x.svelte.ts`. */
function resolveSvelte(from: string, specifier: string) {
  return specifier.endsWith('.svelte') && existsSync(resolve(dirname(from), specifier))
    ? resolve(dirname(from), specifier)
    : resolveImport(from, specifier)
}

/** What a name resolves to: a declaration, a `.svelte` file, or an `export * as` namespace. */
type Resolved =
  | { kind: 'node'; file: ParsedFile; node: Node }
  | { kind: 'svelte'; path: string }
  | { kind: 'namespace'; path: string }

/**
 * Where `name` is declared: among `locals` (a function body), at the top level of `file`, or
 * wherever an import or a re-export of `file` points to.
 */
function findDeclaration(file: ParsedFile, name: string, locals: Node[] = []): Resolved | null {
  for (const statement of [...locals, ...file.body]) {
    const node =
      (statement.type === 'ExportNamedDeclaration' && !statement.source) ||
      statement.type === 'ExportDefaultDeclaration'
        ? statement.declaration
        : statement
    if (!node) continue
    if (node.id?.name === name) return { kind: 'node', file, node }
    if (node.type === 'VariableDeclaration') {
      const declarator = node.declarations.find((d: Node) => d.id.name === name)
      if (declarator) return { kind: 'node', file, node: declarator }
      // `const { a, b, ...rest } = object`: `rest` is `object` without `a` and `b`.
      for (const d of node.declarations) {
        const properties = d.id.type === 'ObjectPattern' ? d.id.properties : []
        if (properties.some((p: Node) => p.type === 'RestElement' && p.argument.name === name)) {
          const omit = properties
            .filter((p: Node) => p.type === 'Property')
            .map((p: Node) => nameOf(p.key))
          return { kind: 'node', file, node: { type: 'RestOf', init: d.init, omit } }
        }
      }
    }
  }
  const follow = (target: string | null, imported: string): Resolved | null => {
    if (!target) return null
    // A `.svelte` file's default export is the component; its named exports are in `<script module>`.
    if (target.endsWith('.svelte') && imported === 'default')
      return { kind: 'svelte', path: target }
    return findDeclaration(parseFile(target), imported)
  }
  for (const statement of file.body) {
    if (statement.type === 'ExportNamedDeclaration' && !statement.source) {
      // `export { DialogRoot as Root }`
      const specifier = statement.specifiers?.find(
        (s: Node) => nameOf(s.exported) === name && nameOf(s.local) !== name,
      )
      if (specifier) return findDeclaration(file, nameOf(specifier.local), locals)
    }
    if (statement.type === 'ImportDeclaration') {
      const specifier = statement.specifiers.find((s: Node) => s.local.name === name)
      if (!specifier) continue
      const target = resolveSvelte(file.path, statement.source.value)
      if (specifier.type === 'ImportNamespaceSpecifier')
        return target ? { kind: 'namespace', path: target } : null
      return follow(
        target,
        specifier.type === 'ImportDefaultSpecifier' ? 'default' : nameOf(specifier.imported),
      )
    }
    // Type re-exports too: a props interface is often re-exported with `export type`.
    if (statement.type === 'ExportNamedDeclaration' && statement.source) {
      const specifier = statement.specifiers.find((s: Node) => nameOf(s.exported) === name)
      if (specifier)
        return follow(resolveSvelte(file.path, statement.source.value), nameOf(specifier.local))
    }
    if (statement.type === 'ExportAllDeclaration') {
      const target = resolveImport(file.path, statement.source.value)
      if (statement.exported && nameOf(statement.exported) === name)
        return target ? { kind: 'namespace', path: target } : null
      if (!statement.exported && target) {
        const found = findDeclaration(parseFile(target), name)
        if (found) return found
      }
    }
  }
  return null
}

/** The value names a module exports, in source order. */
function exportedNames(file: ParsedFile): string[] {
  const names: string[] = []
  for (const statement of file.body) {
    if (statement.type === 'ExportNamedDeclaration') {
      if (statement.exportKind === 'type') continue
      const declaration = statement.declaration
      if (declaration?.type === 'VariableDeclaration')
        for (const d of declaration.declarations) names.push(d.id.name)
      else if (declaration?.id && !declaration.type.startsWith('TS'))
        names.push(declaration.id.name)
      for (const s of statement.specifiers ?? [])
        if (s.exportKind !== 'type') names.push(nameOf(s.exported))
    } else if (statement.type === 'ExportAllDeclaration' && statement.exportKind !== 'type') {
      if (statement.exported) names.push(nameOf(statement.exported))
      else {
        const target = resolveImport(file.path, statement.source.value)
        if (target) names.push(...exportedNames(parseFile(target)))
      }
    }
  }
  return names
}

// Type members: Svelte and Solid declare props as TypeScript types.

/** A generic's type parameter name to the argument it was given, where that argument is written. */
type TypeArguments = Map<string, { file: ParsedFile; node: Node; args: TypeArguments }>

function membersOfType(
  file: ParsedFile,
  node: Node,
  out: AdapterName[],
  typeArgs: TypeArguments = new Map(),
) {
  if (!node) return
  switch (node.type) {
    case 'TSTypeAnnotation':
      return membersOfType(file, node.typeAnnotation, out, typeArgs)
    case 'TSIntersectionType':
      return node.types.forEach((t: Node) => membersOfType(file, t, out, typeArgs))
    case 'TSTypeLiteral':
      return membersOfBody(file, node.members, out)
    case 'TSTypeReference': {
      const name = node.typeName.name
      const args = node.typeArguments?.params ?? []
      // `Props` in `type PartProps<Props> = Omit<Props, 'render'>`, read where it was given.
      const given = typeArgs.get(name)
      if (given) return membersOfType(given.file, given.node, out, given.args)
      if ((name === 'Omit' || name === 'Pick') && args.length === 2) {
        const keys = literalKeys(file, args[1])
        const members: AdapterName[] = []
        membersOfType(file, args[0], members, typeArgs)
        out.push(...members.filter((m) => keys.has(m.name) === (name === 'Pick')))
        return
      }
      return membersOfName(file, name, out, args, typeArgs)
    }
  }
}

/** `'a' | 'b'` as a set of names. */
function literalKeys(file: ParsedFile, node: Node): Set<string> {
  if (node.type === 'TSUnionType')
    return new Set(node.types.flatMap((t: Node) => [...literalKeys(file, t)]))
  if (node.type === 'TSLiteralType') return new Set([node.literal.value])
  if (node.type === 'TSTypeReference' && node.typeName.type === 'Identifier') {
    // `type OmittedProps = ...`
    const found = findDeclaration(file, node.typeName.name)
    if (found?.kind === 'node' && found.node.type === 'TSTypeAliasDeclaration')
      return literalKeys(found.file, found.node.typeAnnotation)
  }
  if (node.type === 'TSParenthesizedType') return literalKeys(file, node.typeAnnotation)
  const query =
    node.type === 'TSIndexedAccessType' && node.indexType.type === 'TSNumberKeyword'
      ? node.objectType.type === 'TSParenthesizedType'
        ? node.objectType.typeAnnotation
        : node.objectType
      : null
  if (query?.type === 'TSTypeQuery') {
    // `(typeof OMITTED)[number]`, where `const OMITTED = ['a', 'b'] as const`.
    const found = findDeclaration(file, query.exprName.name)
    let init = found?.kind === 'node' ? found.node.init : null
    while (init?.type === 'TSAsExpression' || init?.type === 'TSSatisfiesExpression')
      init = init.expression
    if (init?.type === 'ArrayExpression')
      return new Set(
        init.elements.filter((e: Node) => typeof e?.value === 'string').map((e: Node) => e.value),
      )
  }
  return new Set()
}

function membersOfName(
  file: ParsedFile,
  name: string,
  out: AdapterName[],
  args: Node[] = [],
  typeArgs: TypeArguments = new Map(),
) {
  const found = findDeclaration(file, name)
  if (found?.kind !== 'node') return
  const { node } = found
  const own: TypeArguments = new Map()
  node.typeParameters?.params.forEach((param: Node, i: number) => {
    if (args[i]) own.set(param.name.name, { file, node: args[i], args: typeArgs })
  })
  if (node.type === 'TSInterfaceDeclaration') {
    // `extends A`, `extends Omit<A, 'b'>`: each heritage clause is read as a type reference.
    for (const heritage of node.extends ?? [])
      membersOfType(
        found.file,
        {
          type: 'TSTypeReference',
          typeName: heritage.expression,
          typeArguments: heritage.typeArguments,
        },
        out,
        own,
      )
    membersOfBody(found.file, node.body.body, out)
  } else if (node.type === 'TSTypeAliasDeclaration') {
    membersOfType(found.file, node.typeAnnotation, out, own)
  }
}

function membersOfBody(file: ParsedFile, members: Node[], out: AdapterName[]) {
  for (const member of members) {
    if (member.type !== 'TSPropertySignature' || isInternal(file, member)) continue
    const name = member.key.name ?? member.key.value
    const existing = out.findIndex((n) => n.name === name)
    // A member redeclared by the extending type replaces the inherited one, in place.
    if (existing !== -1) out.splice(existing, 1)
    // `value?: never` takes the inherited member away, as `Omit` does.
    if (member.typeAnnotation?.typeAnnotation?.type === 'TSNeverKeyword') continue
    out.push({ name, kind: 'prop', default: null })
  }
}

/** Every node of a tree, parents first. */
function walk(node: Node, visit: (node: Node) => void) {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) return node.forEach((child) => walk(child, visit))
  if (typeof node.type === 'string') visit(node)
  for (const key in node) if (key !== 'parent') walk(node[key], visit)
}

/** The one component a Svelte part renders besides `internals`' own (`Part`), when it is one. */
function innerSvelte(file: ParsedFile): string | null {
  const paths = new Set<string>()
  walk(file.template, (node) => {
    if (node.type !== 'Component') return
    const found = findDeclaration(file, node.name.split('.')[0])
    if (found?.kind === 'svelte' && !found.path.includes('/internals/')) paths.add(found.path)
  })
  return paths.size === 1 ? [...paths][0] : null
}

/**
 * Svelte: `let { a = 1, b }: Props = $props()`. A name the part gives no default takes the one of
 * the single component the part renders.
 */
function readSvelte(path: string, depth = 0): AdapterName[] {
  const file = parseFile(path)
  const out: AdapterName[] = []
  for (const statement of file.body) {
    if (statement.type !== 'VariableDeclaration') continue
    for (const declarator of statement.declarations) {
      const callee = declarator.init?.callee
      if (callee?.type !== 'Identifier' || callee.name !== '$props') continue
      membersOfType(file, declarator.id.typeAnnotation, out)
      for (const property of declarator.id.properties ?? []) {
        if (property.type !== 'Property') continue
        const name = property.key.name
        const value = property.value.type === 'AssignmentPattern' ? property.value.right : null
        let entry = out.find((n) => n.name === name)
        // With a props type, the type is the API: a destructured `@internal` member is not.
        if (!entry && declarator.id.typeAnnotation) continue
        if (!entry) out.push((entry = { name, kind: 'prop', default: null }))
        if (value && !(value.type === 'CallExpression' && value.callee.name === '$bindable')) {
          entry.default = defaultOf(file, value)
        }
      }
    }
  }
  const inner = depth < 3 ? innerSvelte(file) : null
  if (inner) {
    const innerNames = readSvelte(inner, depth + 1)
    for (const entry of out)
      if (entry.default === null)
        entry.default = innerNames.find((n) => n.name === entry.name)?.default ?? null
  }
  return out
}

/** Solid: `props.<name> ?? <default>` in a function, by the name it gives its first parameter. */
function solidDefaults(file: ParsedFile, fn: Node): Map<string, string> {
  const out = new Map<string, string>()
  const param = fn.params?.[0]?.name
  if (!param) return out
  walk(fn.body, (node) => {
    const left = node.left
    if (
      node.type === 'LogicalExpression' &&
      node.operator === '??' &&
      left.type === 'MemberExpression' &&
      !left.computed &&
      left.object.type === 'Identifier' &&
      left.object.name === param &&
      !out.has(left.property.name)
    )
      out.set(left.property.name, defaultOf(file, node.right))
  })
  return out
}

const functionOf = (node: Node): Node | null =>
  node.type === 'FunctionDeclaration'
    ? node
    : node.init?.type === 'ArrowFunctionExpression' || node.init?.type === 'FunctionExpression'
      ? node.init
      : null

/** The components a Solid function renders: `createComponent(X, ...)` and `<X />`. */
function renderedSolid(file: ParsedFile, fn: Node): Resolved[] {
  const names = new Set<string>()
  walk(fn.body, (node) => {
    if (node.type === 'CallExpression' && node.callee.name === 'createComponent') {
      if (node.arguments[0]?.type === 'Identifier') names.add(node.arguments[0].name)
    } else if (node.type === 'JSXOpeningElement' && node.name.type === 'JSXIdentifier') {
      names.add(node.name.name)
    }
  })
  return [...names].flatMap((name) => {
    const found = /^[A-Z]/.test(name) ? findDeclaration(file, name) : null
    return found?.kind === 'node' && functionOf(found.node) ? [found] : []
  })
}

/** Solid: the first parameter type of a part function. */
function readSolid(found: Resolved): AdapterName[] | null {
  if (found.kind !== 'node') return null
  const node = found.node
  const fn =
    node.type === 'FunctionDeclaration'
      ? node
      : node.init?.type === 'ArrowFunctionExpression' || node.init?.type === 'FunctionExpression'
        ? node.init
        : null
  // `const Part: (props: PartProps) => any = withState(ComboboxPart)`: the binding's type states it.
  const typed = node.id?.typeAnnotation?.typeAnnotation
  const signature = fn ?? (typed?.type === 'TSFunctionType' ? typed : null)
  // `Handle` (a class) and `createHandle` (a lower-case function) are not parts.
  if (!signature || !/^[A-Z]/.test(node.id.name)) return null
  const out: AdapterName[] = []
  membersOfType(found.file, signature.params[0]?.typeAnnotation, out)
  const defaults = fn ? solidDefaults(found.file, fn) : new Map<string, string>()
  const rendered = fn ? renderedSolid(found.file, fn) : []
  if (rendered.length === 1) {
    const inner = rendered[0] as Extract<Resolved, { kind: 'node' }>
    for (const [name, value] of solidDefaults(inner.file, functionOf(inner.node)!))
      if (!defaults.has(name)) defaults.set(name, value)
  }
  for (const entry of out) entry.default = defaults.get(entry.name) ?? null
  return out
}

/**
 * Svelte and Solid: the parts behind `export * as Dialog from './index.parts'`, or the single
 * part behind `export { default as Button } from './Button.svelte'`.
 */
function readModuleParts(
  index: ParsedFile,
  namespace: string,
  read: (found: Resolved) => AdapterName[] | null,
): AdapterParts | null {
  const found = findDeclaration(index, namespace)
  if (!found) return null
  const parts: AdapterParts = new Map()
  if (found.kind === 'namespace') {
    const file = parseFile(found.path)
    for (const name of exportedNames(file)) {
      const member = findDeclaration(file, name)
      const names = member && read(member)
      if (names) parts.set(name, names)
    }
  } else {
    const names = read(found)
    if (names) parts.set(namespace, names)
  }
  return parts.size ? parts : null
}

// Vue: `defineComponent` options.

/** Where a Vue options expression is read: its file, a factory's statements and arguments. */
interface VueScope {
  file: ParsedFile
  locals: Node[]
  /** A factory's parameter name to the argument of the call being read, in the caller's file. */
  args: Map<string, { file: ParsedFile; node: Node }>
}

/**
 * The keys of a props or emits expression, through `...spread`, `a ? b : c`, `as`, and
 * `Other.props` (another component's option, or a factory argument's).
 */
function objectKeys(
  scope: VueScope,
  node: Node,
  out: AdapterName[],
  kind: AdapterName['kind'],
): void {
  if (!node) return
  const { file, locals } = scope
  switch (node.type) {
    case 'TSAsExpression':
    case 'TSSatisfiesExpression':
    case 'ParenthesizedExpression':
      return objectKeys(scope, node.expression, out, kind)
    case 'ConditionalExpression':
      objectKeys(scope, node.consequent, out, kind)
      return objectKeys(scope, node.alternate, out, kind)
    case 'Identifier': {
      const found = findDeclaration(file, node.name, locals)
      if (found?.kind !== 'node') return
      if (found.node.type !== 'RestOf')
        return objectKeys({ ...scope, file: found.file }, found.node.init, out, kind)
      const rest: AdapterName[] = []
      objectKeys({ ...scope, file: found.file }, found.node.init, rest, kind)
      for (const n of rest)
        if (!found.node.omit.includes(n.name) && !out.some((o) => o.name === n.name)) out.push(n)
      return
    }
    case 'CallExpression': {
      // `...sliderProps(defaults)`: the object a local function returns.
      const fn =
        node.callee.type === 'Identifier' && findDeclaration(file, node.callee.name, locals)
      if (!fn || fn.kind !== 'node') return
      const declaration = fn.node.init ?? fn.node
      const body = declaration.body
      const returned =
        body?.type === 'BlockStatement'
          ? body.body.findLast((s: Node) => s.type === 'ReturnStatement')?.argument
          : body
      const args = new Map<string, { file: ParsedFile; node: Node }>()
      declaration.params?.forEach((param: Node, i: number) => {
        if (param.type === 'Identifier' && node.arguments[i])
          args.set(param.name, { file, node: node.arguments[i] })
      })
      const fnScope = { file: fn.file, locals: body?.body ?? [], args }
      return objectKeys(fnScope, returned, out, kind)
    }
    case 'MemberExpression': {
      if (
        node.computed &&
        node.object.type === 'Identifier' &&
        node.property.type === 'Identifier'
      ) {
        // `CALENDAR_PROPS[unit]`, where `unit` is a factory parameter given a string.
        const key = scope.args.get(node.property.name)?.node
        const table = findDeclaration(file, node.object.name, locals)
        if (key?.type !== 'Literal' || table?.kind !== 'node') return
        const entries = table.node.init
        if (entries?.type !== 'ObjectExpression') return
        const entry = entries.properties.find((p: Node) => nameOf(p.key) === key.value)
        if (entry) objectKeys({ ...scope, file: table.file }, entry.value, out, kind)
        return
      }
      const option = node.property.name
      const arg = node.object.type === 'Identifier' ? scope.args.get(node.object.name) : null
      if (!node.computed && arg?.node.type === 'ObjectExpression' && option !== 'props') {
        // `...options.extraProps`, where `options` is the factory's argument object.
        const property = arg.node.properties.find((p: Node) => nameOf(p.key) === option)
        if (property)
          return objectKeys(
            { file: arg.file, locals: [], args: new Map() },
            property.value,
            out,
            kind,
          )
      }
      if (node.computed || (option !== 'props' && option !== 'emits')) return
      const component = arg
        ? resolveVueValue(arg.file, arg.node)
        : resolveVueValue(file, node.object)
      const define = component && vueDefinition(component)
      if (define) objectKeys(define.scope, define.option(option), out, kind)
      return
    }
    case 'ArrayExpression':
      for (const element of node.elements) out.push({ name: element.value, kind, default: null })
      return
    case 'ObjectExpression':
      for (const property of node.properties) {
        if (property.type === 'SpreadElement') {
          objectKeys(scope, property.argument, out, kind)
          continue
        }
        const name = property.key.name ?? property.key.value
        // A key after a spread replaces the spread's, as in JavaScript.
        const existing = out.findIndex((n) => n.name === name)
        if (existing !== -1) out.splice(existing, 1)
        const option =
          property.value.type === 'ObjectExpression'
            ? property.value.properties.find((p: Node) => p.key?.name === 'default')
            : null
        const def = option ? defaultOf(file, option.value) : null
        out.push({ name, kind, default: def === 'undefined' ? null : def })
      }
  }
}

/**
 * The `defineComponent(...)` call a component binding evaluates to, directly or through one
 * factory call (the last `defineComponent` the factory returns), with its scope.
 */
function findDefineComponent(file: ParsedFile, node: Node): { call: Node; scope: VueScope } | null {
  if (node?.type !== 'CallExpression') return null
  if (node.callee.name === 'defineComponent')
    return { call: node, scope: { file, locals: [], args: new Map() } }
  const factory = node.callee.type === 'Identifier' && findDeclaration(file, node.callee.name)
  if (!factory || factory.kind !== 'node') return null
  const fn = factory.node.init ?? factory.node
  const body = fn.body
  let call: Node = null
  const returned = body?.body?.findLast((s: Node) => s.type === 'ReturnStatement')?.argument
  const visit = (n: Node) => {
    if (call || !n || typeof n !== 'object') return
    if (n.type === 'CallExpression' && n.callee?.name === 'defineComponent') call = n
    else for (const value of Object.values(n)) visit(value)
  }
  visit(returned?.type === 'CallExpression' ? returned : body)
  if (!call) return null
  const args = new Map<string, { file: ParsedFile; node: Node }>()
  fn.params?.forEach((param: Node, i: number) => {
    if (param.type === 'Identifier' && node.arguments[i])
      args.set(param.name, { file, node: node.arguments[i] })
    else if (param.type === 'AssignmentPattern' && param.left.type === 'Identifier')
      args.set(
        param.left.name,
        node.arguments[i]
          ? { file, node: node.arguments[i] }
          : { file: factory.file, node: param.right },
      )
  })
  return { call, scope: { file: factory.file, locals: body?.body ?? [], args } }
}

interface VueDefinition {
  scope: VueScope
  option: (key: string) => Node
}

/** The value under `as` and `satisfies` casts: `parts.Root as unknown as new <V>() => ...` is `parts.Root`. */
function uncast(node: Node): Node {
  while (node?.type === 'TSAsExpression' || node?.type === 'TSSatisfiesExpression')
    node = node.expression
  return node
}

/** A Vue component's `defineComponent` options, following `const A = B` and `Menu.Item`. */
function vueDefinition(found: Resolved, depth = 0): VueDefinition | null {
  if (found.kind !== 'node' || depth > 8) return null
  const init = uncast(found.node.init)
  if (init?.type === 'Identifier' || init?.type === 'MemberExpression') {
    const target = resolveVueValue(found.file, init)
    return target ? vueDefinition(target, depth + 1) : null
  }
  const define = findDefineComponent(found.file, init)
  if (!define) return null
  const options = define.call.arguments[0]
  return {
    scope: define.scope,
    option: (key: string) => options.properties.find((p: Node) => p.key?.name === key)?.value,
  }
}

/** A Vue component expression: `DialogRoot`, or `Menu.Item` through the `Menu` object. */
function resolveVueValue(file: ParsedFile, node: Node): Resolved | null {
  if (node?.type === 'Identifier') return findDeclaration(file, node.name)
  if (node?.type === 'MemberExpression' && !node.computed) {
    const object = resolveVueValue(file, node.object)
    if (object?.kind !== 'node') return null
    const property = object.node.init?.properties?.find(
      (p: Node) => nameOf(p.key) === node.property.name,
    )
    return property ? resolveVueValue(object.file, property.value) : null
  }
  return null
}

/**
 * The component a wrapper hands its attributes to: `h(Part, { ...attrs })` or
 * `h(Part, { ...withState(attrs) })` in `setup`, where `Part` is a component or a factory argument.
 */
function attrsTarget(define: VueDefinition): Resolved | null {
  const setup = define.option('setup')
  const attrs = setup?.params?.[1]?.properties?.find((p: Node) => nameOf(p.key) === 'attrs')
  if (!attrs) return null
  const usesAttrs = (n: Node): boolean =>
    n?.type === 'Identifier'
      ? n.name === 'attrs'
      : n?.type === 'CallExpression' && n.arguments.some(usesAttrs)
  let target: Node = null
  const visit = (n: Node) => {
    if (target || !n || typeof n !== 'object') return
    if (
      n.type === 'CallExpression' &&
      n.callee?.name === 'h' &&
      n.arguments[1]?.type === 'ObjectExpression' &&
      n.arguments[1].properties.some(
        (p: Node) => p.type === 'SpreadElement' && usesAttrs(p.argument),
      )
    ) {
      target = n.arguments[0]
      while (target.type === 'TSAsExpression') target = target.expression
    } else for (const value of Object.values(n)) visit(value)
  }
  visit(setup.body)
  if (target?.type !== 'Identifier') return null
  const arg = define.scope.args.get(target.name)
  return arg
    ? resolveVueValue(arg.file, arg.node)
    : findDeclaration(define.scope.file, target.name, define.scope.locals)
}

function readVueComponent(found: Resolved | null, prefixes: string[] = []): AdapterName[] | null {
  const generated = found && generatedPart(found)
  if (generated) return readCreatePart(generated.file, generated.call, generated.part)
  const define = found && vueDefinition(found)
  if (!define) return null
  const names: AdapterName[] = []
  objectKeys(define.scope, define.option('props'), names, 'prop')
  objectKeys(define.scope, define.option('emits'), names, 'event')
  // A part that hands its attributes, `render` among them, to the same part of another component
  // (`MentionInputList` to `ComboboxList`) is that part and accepts its props. Other wrappers (a
  // Portal over the internal `FloatingPortal`, `CascaderTrigger` over `PopoverTrigger`) declare
  // their own `render` or wrap another part, and state their API themselves.
  const target = attrsTarget(define)
  const part = (r: Resolved | null) =>
    r?.kind === 'node' && r.node.id?.name ? partName(r.node.id.name, prefixes) : null
  const inner =
    target && part(found) !== null && part(found) === part(target)
      ? readVueComponent(target, prefixes)
      : null
  if (inner?.some((n) => n.name === 'render') && !names.some((n) => n.name === 'render'))
    for (const n of inner) if (!names.some((o) => o.name === n.name)) names.push(n)
  return names
}

const capitalize = (key: string) => key.charAt(0).toUpperCase() + key.slice(1)

/** The value a workspace import of `name` in `file` points to, loaded. */
function loadImported(file: ParsedFile, name: string): unknown {
  for (const statement of file.body) {
    if (statement.type !== 'ImportDeclaration') continue
    const specifier = statement.specifiers.find((s: Node) => s.local.name === name)
    if (!specifier) continue
    const target = resolveImport(file.path, statement.source.value)
    if (!target) return undefined
    const imported = specifier.imported ? nameOf(specifier.imported) : name
    return (createRequire(file.path)(target) as Record<string, unknown>)[imported]
  }
  return undefined
}

/** The Vue factories that make parts from a primitive's descriptors. */
const PARTS_FACTORIES = ['createParts', 'createBareParts', 'popupParts', 'anchoredPopupParts']
const isPopupParts = (call: Node) =>
  call.callee.name !== 'createParts' && call.callee.name !== 'createBareParts'
/** Options and slot props a renderer fills (a popup's `renderer`, `nodeId`), which are not props. */
const INTERNAL_OPTIONS = new Set(['renderer', 'nodeId', 'parentId'])

/** `parts.Root`, where `const parts = createParts(...)`. */
function createPartsMember(file: ParsedFile, node: Node) {
  if (node?.type !== 'MemberExpression' || node.computed) return null
  const inline = node.object
  if (inline.type === 'CallExpression' && PARTS_FACTORIES.includes(inline.callee.name))
    return { file, call: inline, part: node.property.name as string }
  if (inline.type !== 'Identifier') return null
  const declared = findDeclaration(file, node.object.name)
  if (declared?.kind !== 'node') return null
  const call = uncast(declared.node.init)
  if (call?.type !== 'CallExpression' || !PARTS_FACTORIES.includes(call.callee.name)) return null
  return { file: declared.file, call, part: node.property.name as string }
}

/** A part another component re-exports (`const ColorPickerPortal = PopoverPortal`), followed to `parts.Portal`. */
function generatedPart(
  found: Resolved,
  depth = 0,
): { file: ParsedFile; call: Node; part: string } | null {
  if (found.kind !== 'node' || depth > 8) return null
  const init = uncast(found.node.init)
  const generated = createPartsMember(found.file, init)
  if (generated) return generated
  // `createProvider(primitive)`: the root of a primitive with no slot.
  if (init?.type === 'CallExpression' && init.callee?.name === 'createProvider')
    return { file: found.file, call: init, part: 'Root' }
  if (init?.type !== 'Identifier' && init?.type !== 'MemberExpression') return null
  const target = resolveVueValue(found.file, init)
  return target ? generatedPart(target, depth + 1) : null
}

/** An entry of the options object `popupParts` takes after its primitive, tags, name and provided primitives. */
const popupOption = (call: Node, key: string): Node =>
  isPopupParts(call)
    ? call.arguments[4]?.properties?.find((p: Node) => nameOf(p.key) === key)?.value
    : undefined

/** What `createParts` declares for a part: the root's options and capability, the slot's props. */
function readCreatePart(file: ParsedFile, call: Node, part: string): AdapterName[] | null {
  const primitive = loadImported(file, call.arguments[0]?.name) as any
  const argument = uncast(call.arguments[1])
  const local = argument?.type === 'Identifier' ? findDeclaration(file, argument.name) : null
  const tagsArg = local?.kind === 'node' && local.file === file ? uncast(local.node.init) : argument
  const tags =
    call.callee.name === 'createProvider'
      ? {}
      : tagsArg?.type === 'ObjectExpression'
        ? Object.fromEntries(tagsArg.properties.map((p: Node) => [nameOf(p.key), '']))
        : (loadImported(file, argument?.name) as Record<string, string> | undefined)
  if (!primitive?.slots || !tags) return null
  const isRoot = part === 'Root'
  const slot = isRoot ? 'root' : Object.keys(tags).find((key) => capitalize(key) === part)
  if (!slot) return null
  const names: AdapterName[] = []
  const add = (name: string, kind: AdapterName['kind']) => names.push({ name, kind, default: null })
  if (isRoot) {
    for (const [key, descriptor] of Object.entries<any>(primitive.options)) {
      if (INTERNAL_OPTIONS.has(key) || descriptor.internal) continue
      if (descriptor.kind === 'callback' && /^on[A-Z]/.test(key)) {
        add(
          key.replace(/^on(.)/, (_, c: string) => c.toLowerCase()),
          'event',
        )
        continue
      }
      add(key, 'prop')
      if (descriptor.controlled) {
        add(`default${capitalize(key)}`, 'prop')
        add(`${key}Change`, 'event')
        add(`update:${key}`, 'event')
      }
      if (descriptor.model) add(`update:${key}`, 'event')
    }
    // The popup capability implements `v-model:open` for the `open` option.
    if (isPopupParts(call) && 'open' in primitive.options && !primitive.options.open.internal)
      add('update:open', 'event')
    const capability = popupOption(call, 'capability') ?? call.arguments[2]
    const resolved =
      capability?.type === 'Identifier' ? findDeclaration(file, capability.name) : null
    const props =
      resolved?.kind === 'node'
        ? resolved.node.init?.properties?.find((p: Node) => nameOf(p.key) === 'props')
        : null
    if (props)
      objectKeys(
        { file: (resolved as { file: ParsedFile }).file, locals: [], args: new Map() },
        props.value,
        names,
        'prop',
      )
  }
  if (!isRoot || 'root' in tags)
    for (const key of ['className', 'style', 'render']) add(key, 'prop')
  const hidden = part === 'Popup' ? popupOption(call, 'hiddenPopupProps')?.elements : undefined
  for (const [key, descriptor] of Object.entries<any>(primitive.slots[slot]?.props ?? {})) {
    if (hidden?.some((entry: Node) => entry.value === key)) continue
    if (INTERNAL_OPTIONS.has(key) || descriptor.internal) continue
    const name = key === 'key' ? (isPopupParts(call) ? 'id' : 'partKey') : key
    if (!names.some((n) => n.name === name)) add(name, 'prop')
  }
  // The props a part life declares besides its slot's: `life.props = { ... }` beside the call.
  const life = (popupOption(call, 'lives') ?? call.arguments[3])?.properties?.find(
    (p: Node) => nameOf(p.key) === slot,
  )?.value
  const declared = file.body.find(
    (s: Node) =>
      s.expression?.type === 'AssignmentExpression' &&
      s.expression.left.object?.name === life?.name &&
      nameOf(s.expression.left.property) === 'props',
  )
  if (life?.type === 'Identifier' && declared) {
    objectKeys({ file, locals: [], args: new Map() }, declared.expression.right, names, 'prop')
  }
  return names
}

function readVue(index: ParsedFile, namespace: string, prefixes: string[]): AdapterParts | null {
  const parts: AdapterParts = new Map()
  const found = findDeclaration(index, namespace)
  const object = found?.kind === 'node' ? found.node.init : null
  if (found?.kind === 'node' && object?.type === 'ObjectExpression') {
    for (const property of object.properties) {
      const generated = createPartsMember(found.file, property.value)
      const names = generated
        ? readCreatePart(generated.file, generated.call, generated.part)
        : readVueComponent(resolveVueValue(found.file, property.value), prefixes)
      if (names) parts.set(nameOf(property.key), names)
    }
  } else {
    const single = readVueComponent(found, prefixes)
    if (single) parts.set(namespace, single)
    else {
      // No namespace object: the exported `<Namespace><Part>` components.
      for (const name of exportedNames(index)) {
        const part = partName(name, [namespace])
        const names = part && readVueComponent(findDeclaration(index, name), prefixes)
        if (part && names) parts.set(part, names)
      }
    }
  }
  return parts.size ? parts : null
}

/** `DialogRoot` is the `Root` part of `Dialog`; `MenuItem` the `Item` part when `Menu` is listed. */
function partName(className: string, prefixes: string[]): string | null {
  for (const prefix of prefixes) {
    if (className.startsWith(prefix) && /^[A-Z]/.test(className.slice(prefix.length)))
      return className.slice(prefix.length)
  }
  return null
}

// Angular: signal inputs and outputs on each directive class.

function readAngularClass(found: Resolved | null): AdapterName[] | null {
  if (found?.kind !== 'node' || found.node.type !== 'ClassDeclaration') return null
  const decorated = found.node.decorators?.some((d: Node) =>
    ['Directive', 'Component'].includes(d.expression?.callee?.name),
  )
  if (!decorated) return null
  return classMembers(found)
}

/** The inputs and outputs of a class and of the classes it extends. */
function classMembers(found: Resolved & { kind: 'node' }): AdapterName[] {
  const superClass = found.node.superClass
  const base =
    superClass?.type === 'Identifier' ? findDeclaration(found.file, superClass.name) : null
  const names: AdapterName[] =
    base?.kind === 'node' && base.node.type === 'ClassDeclaration' ? classMembers(base) : []
  const add = (entry: AdapterName) => {
    // A field redeclared by the extending class replaces the inherited one, in place.
    const existing = names.findIndex((n) => n.name === entry.name)
    if (existing !== -1) names.splice(existing, 1)
    names.push(entry)
  }
  for (const member of found.node.body.body) {
    if (member.type !== 'PropertyDefinition' || member.value?.type !== 'CallExpression') continue
    const callee = member.value.callee
    let fn = callee.type === 'MemberExpression' ? callee.object.name : callee.name
    if (fn === 'outputFromObservable') fn = 'output'
    if (fn !== 'input' && fn !== 'model' && fn !== 'output') continue
    const args = member.value.arguments
    const options = args.find((a: Node) => a.type === 'ObjectExpression')
    const alias = options?.properties.find((p: Node) => p.key?.name === 'alias')?.value.value
    const name = alias ?? member.key.name
    const first = fn === 'output' || callee.type === 'MemberExpression' ? null : args[0]
    const def = first && first.type !== 'ObjectExpression' ? defaultOf(found.file, first) : null
    add({
      name,
      kind: fn === 'output' ? 'event' : 'prop',
      default: def === 'undefined' ? null : def,
    })
    if (fn === 'model') add({ name: `${name}Change`, kind: 'event', default: null })
  }
  return names
}

/**
 * An Angular part is named by its selector, the consumer's API: `[hamurDialogRoot]` is `Root`,
 * `[hamurForm]` (class `FormRoot`) is `Form`, and a class shared with another component lists one
 * selector per component (`[hamurComboboxInput], [hamurAutocompleteInput]`). A class that serves
 * several parts of the component is each of them (`[hamurSliderControl],
 * [hamurMediaPlayerSeekControl], [hamurMediaPlayerVolumeControl]`).
 */
function angularPartNames(
  found: Resolved,
  className: string,
  namespace: string,
  prefixes: string[],
  selectors: Map<string, string>,
): string[] {
  const decorator = found.kind === 'node' ? found.node.decorators?.[0]?.expression : null
  const selector = decorator?.arguments?.[0]?.properties?.find(
    (p: Node) => p.key?.name === 'selector',
  )?.value?.value as string | undefined
  const names = [...(selector ?? '').matchAll(/\[hamur(\w+)\]/g)].map((m) => m[1])
  const record = (part: string, name: string) => {
    if (selectors.get(part) !== `hamur${namespace}${part}`) selectors.set(part, `hamur${name}`)
    return part
  }
  if (names.includes(namespace))
    return [record(namespace === 'Header' ? 'Root' : namespace, namespace)]
  // The selectors of this component: not those of a longer namespace (`[hamurMeterGroupItemLabel]`
  // on Meter's Label belongs to MeterGroup).
  const owner = (name: string) =>
    prefixes
      .filter((p) => partName(name, [p]))
      .reduce<string | undefined>((a, p) => (a && a.length >= p.length ? a : p), undefined)
  const own = names.filter((name) => owner(name) === namespace)
  if (own.length) return own.map((name) => record(partName(name, [namespace])!, name))
  for (const name of names) {
    const part = partName(name, prefixes)
    if (part) return [record(part, name)]
  }
  const part = partName(className, prefixes) ?? className
  return [names.length ? record(part, names[0]) : part]
}

function readAngular(
  index: ParsedFile,
  selectors: Map<string, string>,
  namespace: string,
  prefixes: string[],
): AdapterParts | null {
  const parts: AdapterParts = new Map()
  const found = findDeclaration(index, namespace)
  const list = found?.kind === 'node' ? found.node.init : null
  const array = list?.type === 'TSAsExpression' ? list.expression : list
  const single = found && readAngularClass(found)
  const add = (name: string, declaration: Resolved | null) => {
    const names = readAngularClass(declaration)
    if (!names) return
    for (const part of angularPartNames(declaration!, name, namespace, prefixes, selectors)) {
      // The range wrapper declares the endpoint, the nested field declares the segment content.
      const endpoint = name === 'DateFieldInput' && namespace.endsWith('RangePicker')
        ? parts.get(part)?.find((entry) => entry.name === 'type')
        : undefined
      parts.set(part, endpoint ? [endpoint, ...names] : names)
    }
  }
  if (single) {
    angularPartNames(found!, namespace, namespace, prefixes, selectors)
    parts.set(namespace, single)
  } else if (found?.kind === 'node' && array?.type === 'ArrayExpression') {
    // `export const Dialog = [DialogRoot, ...]`; a context menu lists Menu's classes too.
    for (const element of array.elements)
      add(element.name, findDeclaration(found.file, element.name))
  } else {
    for (const name of exportedNames(index))
      if (partName(name, [namespace])) add(name, findDeclaration(index, name))
  }
  return parts.size ? parts : null
}

export interface AdapterComponent {
  selectors?: Map<string, string>
  /**
   * The file the component was found in: the adapter's `src/<id>/index.ts`, or its package entry
   * `src/index.ts` when the subpath does not export it. `null` when neither does.
   */
  index: string | null
  /** The parts, `null` when the index exports nothing under the component's name. */
  parts: AdapterParts | null
}

/**
 * Reads component `id` of every adapter. `namespace` is React's (`Dialog`, `Button`);
 * `namespaces` all of React's, to name a part an adapter reuses from another component. A
 * component with no parts (`partless`, Hotkeys) is ported where the adapter has `src/<id>/index.ts`.
 */
export function readAdapters(
  root: string,
  id: string,
  namespace: string,
  namespaces: string[],
  partless = false,
): Record<Framework, AdapterComponent> {
  // The component's own prefix first, then the longest (`ContextMenu` before `Menu`).
  const others = namespaces.filter((n) => n !== namespace).toSorted((a, b) => b.length - a.length)
  const prefixes = [namespace, ...others]
  const out = {} as Record<Framework, AdapterComponent>
  for (const framework of FRAMEWORKS) {
    const selectors = new Map<string, string>()
    const read = (file: ParsedFile) =>
      framework === 'vue'
        ? readVue(file, namespace, prefixes)
        : framework === 'angular'
          ? readAngular(file, selectors, namespace, prefixes)
          : framework === 'svelte'
            ? readModuleParts(file, namespace, (found) =>
                found.kind === 'svelte' ? readSvelte(found.path) : null,
              )
            : readModuleParts(file, namespace, readSolid)
    out[framework] = { index: null, parts: null }
    const own = resolve(root, `packages/${packageDir(framework)}`, `src/${id}/index.ts`)
    if (partless) {
      if (existsSync(own)) out[framework] = { index: own, parts: new Map() }
      continue
    }
    for (const index of [`src/${id}/index.ts`, 'src/index.ts']) {
      const path = resolve(root, `packages/${packageDir(framework)}`, index)
      const parts = existsSync(path) ? read(parseFile(path)) : null
      if (parts) {
        out[framework] = { index: path, parts, ...(selectors.size && { selectors }) }
        break
      }
    }
  }
  return out
}
