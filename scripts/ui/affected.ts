/**
 * Which components a change can affect, per adapter: the one rule `bun scripts/ui/test-all.ts
 * --changed`, `bun scripts/ui/parity/index.ts --changed` and `bun scripts/ui/verify.ts` share (BN-363).
 *
 *     bun scripts/ui/affected.ts [--since <ref>] [<file> ...]
 *
 * prints, for each changed source file (or each file named, against `HEAD`), the components it
 * affects in each package and the test files it reaches, each with the import chain that reaches
 * it.
 *
 * The graph: every code file (`.ts`, `.tsx`, `.js`, `.jsx`, and the `<script>` blocks of `.svelte`
 * and `.vue` files) under `packages/<core|dom|utils|react|react-next|vue|svelte|angular|solid|web>/src`
 * and their `test/` folders (upstream's test files in `tests/ui-upstream/react/src` left out: the mirror
 * and neutral suites select those by component), parsed with TypeScript's parser. Imports resolve
 * relatively, by package name (`@hamur/ui-dom/popups/animations` to `packages/ui-dom/src/popups/
 * animations.ts`, `@base-ui/react/menu` to `tests/ui-upstream/react/src/menu/index.ts`) and by a package's
 * own `imports` map (`#formatErrorMessage`); `import('./x')` types and calls count as namespace
 * imports.
 *
 * Export level: a node is one export of one file. A file's top-level statements are its units;
 * each declares names and refers to names. A changed file is compared with its version at the ref:
 * a unit whose text changed (a comment before a statement is not its text), an import binding that
 * now points elsewhere, an export added, removed or bound anew, and an `export * from` line added
 * or removed each change names. Inside a file, a changed name changes every unit that refers to it,
 * transitively, and the file's exports bound to those. Across files, a changed export changes the
 * import bindings of exactly that name (or a namespace import of the file) in its importers, and
 * passes through re-exports and `export * from` lines by name, so a change to one export of a
 * barrel (`internals.ts`, `index.ts`) reaches only the files that import that export. A
 * top-level statement that declares nothing (a call, `declare global`) is the file's effect: when
 * it changes, every export of the file does, and so does every file importing it for its effect
 * (`import './x'`). A `.svelte` or `.vue` file is one unit: any change to it, or to a name it
 * imports, changes every export it has.
 *
 * Components: a reached file in a component package (`react`, `react-next`, `vue`, `svelte`,
 * `angular`, `solid`) affects the component of its top-level folder under `src` in that package.
 * A component also counts when a component folder it imports, transitively, is reached in its
 * package (`menubar` imports `menu`, and a Menubar demo renders `Menu.Popup`, which no Menubar
 * file imports). A changed file that reaches no component and no test affects nothing.
 *
 * A component of `PRIMITIVE_COMPONENTS` (`packages/ui-react/vitest.config.mts`) counts in
 * `react-next` only through files its public entry (`src/<id>/index.ts`) imports, transitively: that
 * is all upstream's tests reach (BN-439).
 *
 * Built once per process, nothing cached on disk: the whole repository in about a second.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import ts from 'typescript'
import { primitiveComponents } from './lib/primitive-components'
import { isTestFile, listFiles, ROOT } from './lib/sources'

/** Packages whose `src/<folder>` holds one component per folder. */
export const COMPONENT_PACKAGES = [
  'react',
  'react-next',
  'vue',
  'svelte',
  'angular',
  'solid',
  'web',
]
/** Packages the component packages build on. */
const BASE_PACKAGES = ['core', 'dom', 'utils']
const GRAPH_PACKAGES = [...BASE_PACKAGES, ...COMPONENT_PACKAGES]

const DIR_OF: Record<string, string> = {
  core: 'ui-core',
  dom: 'ui-dom',
  utils: 'ui-utils',
  'react-next': 'ui-react',
  vue: 'ui-vue',
  svelte: 'ui-svelte',
  angular: 'ui-angular',
  solid: 'ui-solid',
  web: 'ui-web',
}
const UPSTREAM_REACT = 'tests/ui-upstream/react'
/** A package's folder from the root: the vendored upstream React is `react`, the others sit in `packages/ui-*`. */
const packageFolder = (pkg: string) => (pkg === 'react' ? UPSTREAM_REACT : `packages/${DIR_OF[pkg]}`)
/** The package a file (from the root) belongs to, by the names of `GRAPH_PACKAGES`. */
const packageOfFile = (file: string) => {
  if (file.startsWith(`${UPSTREAM_REACT}/`)) return 'react'
  const dir = /^packages\/([^/]+)\//.exec(file)?.[1]
  return GRAPH_PACKAGES.find((pkg) => DIR_OF[pkg] === dir)
}

export function git(args: string[], cwd = ROOT) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 << 20 })
  if (result.status !== 0) throw new Error(`git ${args.join(' ')}: ${result.stderr.trim()}`)
  return result.stdout
}

/** Files changed since `ref`: committed, staged, unstaged or untracked (`git diff <ref>`). */
export function changedFiles(ref: string) {
  git(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`])
  return [
    ...new Set(
      [
        ...git(['diff', '--name-only', '--no-renames', ref, '--']).split('\n'),
        ...git(['ls-files', '--others', '--exclude-standard']).split('\n'),
      ].filter(Boolean),
    ),
  ]
}

/** The files' texts at `ref` (undefined for a file not there), in one `git cat-file` process. */
export function textsAt(ref: string, files: string[], cwd = ROOT) {
  const out = new Map<string, string | undefined>()
  if (!files.length) return out
  const result = spawnSync('git', ['cat-file', '--batch'], {
    cwd,
    input: files.map((file) => `${ref}:${file}\n`).join(''),
    maxBuffer: 256 << 20,
  })
  if (result.status !== 0) throw new Error(`git cat-file: ${result.stderr.toString().trim()}`)
  const bytes = result.stdout
  let at = 0
  for (const file of files) {
    const end = bytes.indexOf(10, at)
    const header = bytes.subarray(at, end).toString()
    at = end + 1
    const size = /^\S+ blob (\d+)$/.exec(header)?.[1]
    if (size === undefined) {
      out.set(file, undefined)
      continue
    }
    out.set(file, bytes.subarray(at, at + Number(size)).toString())
    at += Number(size) + 1
  }
  return out
}

/** `OTPField` -> `otp-field`, `NavigationMenu` -> `navigation-menu`. */
export const kebab = (name: string) =>
  name
    .replace(/([a-z\d])([A-Z])/g, '$1-$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
    .toLowerCase()

const CODE = /\.(ts|tsx|js|jsx|mts|svelte|vue)$/
const SFC = /\.(svelte|vue)$/
const RUNNABLE_TEST = /\.(test|spec)\.[cm]?[jt]sx?$/
/** Every specifier of an `import`/`export ... from`, `import 'x'` or `import('x')`. */
const SPECIFIER = /\b(?:from|import)\s*\(?\s*(['"])([^'"\n]+)\1/g
const EXTENSIONS = ['', '.ts', '.tsx', '.js', '.jsx', '.mts', '.svelte', '.vue']
/** The local name `export default <expression>` binds. */
const DEFAULT_LOCAL = '\0default'
/** The pseudo name of a file's effect (its top-level statements that declare nothing). */
const EFFECT = '\0effect'

/** Whether `file` (from the root) is a source file of the import graph (not a test file). */
export const isGraphSource = (file: string) => {
  const pkg = packageOfFile(file)
  return !!pkg && file.startsWith(`${packageFolder(pkg)}/src/`) && CODE.test(file) && !isTestFile(file)
}

/** Where an import points: a file of the graph (or none: a package outside it) and a name. */
interface Binding {
  file: string | undefined
  /** The imported export's name; `*` for a namespace import or `export * as ns`. */
  name: string
}
interface Unit {
  /** The names it declares; none for an effect. */
  names: string[]
  refs: Set<string>
  text: string
}
/** One file's imports and exports; its units are read the first time a change reaches it. */
interface Module {
  path: string
  sfc: boolean
  /** Local name -> what it imports. */
  imports: Map<string, Binding>
  /** Files imported for their effect only (`import './x'`). */
  effectImports: string[]
  /** Exported name -> the local name it exports. */
  exports: Map<string, string>
  /** Exported name -> what it re-exports (`export { a as b } from`, `export * as ns from`). */
  reexports: Map<string, Binding>
  /** `export * from` targets. */
  stars: string[]
  source: ts.SourceFile
  /** The whole text of a `.svelte` or `.vue` file (its template counts too). */
  raw?: string
}

/** The `<script>` blocks of a `.svelte` or `.vue` file, joined. */
const scriptsOf = (text: string) =>
  [...text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n;\n')

function parse(path: string, text: string) {
  const sfc = SFC.test(path)
  return ts.createSourceFile(
    path,
    sfc ? scriptsOf(text) : text,
    // Comments are not read: JSDoc parsing is a third of the time.
    { languageVersion: ts.ScriptTarget.Latest, jsDocParsingMode: ts.JSDocParsingMode.ParseNone },
    false,
    /\.[jt]sx$/.test(path) ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
}

const hasModifier = (node: ts.Node, kind: ts.SyntaxKind) =>
  ts.canHaveModifiers(node) && !!ts.getModifiers(node)?.some((m) => m.kind === kind)

function bindingNames(name: ts.BindingName, out: string[]) {
  if (ts.isIdentifier(name)) out.push(name.text)
  else
    for (const element of name.elements)
      if (!ts.isOmittedExpression(element)) bindingNames(element.name, out)
  return out
}

/** The names a top-level statement declares, or undefined when it is not a declaration. */
function declaredNames(statement: ts.Statement): string[] | undefined {
  if (ts.isVariableStatement(statement))
    return statement.declarationList.declarations.flatMap((d) => bindingNames(d.name, []))
  if (
    ts.isFunctionDeclaration(statement) ||
    ts.isClassDeclaration(statement) ||
    ts.isInterfaceDeclaration(statement) ||
    ts.isTypeAliasDeclaration(statement) ||
    ts.isEnumDeclaration(statement)
  )
    return [statement.name?.text ?? DEFAULT_LOCAL]
  if (ts.isModuleDeclaration(statement) && ts.isIdentifier(statement.name))
    return [statement.name.text]
  if (ts.isImportEqualsDeclaration(statement)) return [statement.name.text]
  if (ts.isExportAssignment(statement)) return [DEFAULT_LOCAL]
  return undefined
}

/** Every identifier under `node`, and the `import('x')` specifiers (as `\0import:x`). */
function refsOf(node: ts.Node, out = new Set<string>()) {
  const visit = (child: ts.Node) => {
    if (ts.isIdentifier(child)) out.add(child.text)
    else if (
      ts.isImportTypeNode(child) &&
      ts.isLiteralTypeNode(child.argument) &&
      ts.isStringLiteral(child.argument.literal)
    )
      out.add(`\0import:${child.argument.literal.text}`)
    else if (
      ts.isCallExpression(child) &&
      child.expression.kind === ts.SyntaxKind.ImportKeyword &&
      child.arguments[0] &&
      ts.isStringLiteralLike(child.arguments[0])
    )
      out.add(`\0import:${child.arguments[0].text}`)
    ts.forEachChild(child, visit)
  }
  visit(node)
  return out
}

/**
 * Units by a key that survives edits: the names they declare and their place among the units
 * declaring the same names (overloads), or an effect's text.
 */
function unitKeys(units: Unit[]) {
  const out = new Map<string, string>()
  const seen = new Map<string, number>()
  for (const unit of units) {
    const base = unit.names.length ? unit.names.join(',') : `\0${unit.text}`
    const n = seen.get(base) ?? 0
    seen.set(base, n + 1)
    out.set(`${base}#${n}`, unit.text)
  }
  return out
}
/** The names a unit key stands for. */
function namesOfKey(key: string) {
  const base = key.slice(0, key.lastIndexOf('#'))
  return base.startsWith('\0') ? [EFFECT] : base.split(',')
}

export interface Hit {
  /** The package (`vue`, `react-next`, `react` for upstream) and the component id. */
  pkg: string
  id: string
  /** From the changed file to the file that reaches the component: `path#export` steps. */
  chain: string[]
}
export interface Reach {
  /** The changed file's own exports that changed. */
  exports: string[]
  components: Hit[]
  /** Test files of the graph's packages that reach the change, each with its chain. */
  tests: { file: string; chain: string[] }[]
}

export interface Graph {
  /**
   * What a change to `file` (from the root) reaches, given its text before the change (undefined:
   * the file is new, so every export changed). `ids` are the component ids that count.
   */
  reach(file: string, before: string | undefined, ids: Iterable<string>): Reach
  /** The files parsed so far, of `files`. */
  size: number
  files: number
  /** Parses every file and returns the relative imports that resolve to no file. */
  check(): string[]
}

/** The import graph of `root`'s packages (the repository's by default). */
export function createGraph(root = ROOT): Graph {
  const rel = (path: string) => relative(root, path)
  const srcOf = (pkg: string) => resolve(root, packageFolder(pkg), 'src')
  const pkgOf = (path: string) => packageOfFile(rel(path))

  const files = GRAPH_PACKAGES.flatMap((pkg) =>
    [...listFiles(srcOf(pkg)), ...listFiles(resolve(root, packageFolder(pkg), 'test'))].filter(
      (file) =>
        CODE.test(file) &&
        !file.endsWith('.d.ts') &&
        // Upstream's own tests: the mirror and neutral suites select them by component.
        !(pkg === 'react' && isTestFile(rel(file))),
    ),
  )
  const known = new Set(files)
  const lookup = (base: string) => {
    const stem = base.replace(/\.[cm]?js$/, '')
    for (const candidate of [
      ...EXTENSIONS.map((ext) => base + ext),
      ...EXTENSIONS.map((ext) => stem + ext),
      ...EXTENSIONS.slice(1).map((ext) => resolve(base, `index${ext}`)),
    ])
      if (known.has(candidate)) return candidate
    return undefined
  }

  // Package names and `imports` maps, for the specifiers that are not relative.
  const dirByName = new Map<string, string>()
  const importsMaps = new Map<string, Record<string, unknown>>()
  for (const pkg of GRAPH_PACKAGES) {
    const manifest = resolve(root, packageFolder(pkg), 'package.json')
    if (!existsSync(manifest)) continue
    const json = JSON.parse(readFileSync(manifest, 'utf8'))
    if (json.name) dirByName.set(json.name, pkg)
    if (json.imports) importsMaps.set(pkg, json.imports)
  }
  const unresolved: string[] = []
  const resolveSpecifier = (from: string, specifier: string, report = true): string | undefined => {
    if (specifier.startsWith('.')) {
      // `?bnssr` and the like are Vite queries on a file.
      const path = specifier.replace(/\?.*$/, '')
      const target = lookup(resolve(dirname(from), path))
      if (!target && report && !/\.(css|json|svg|html)$/.test(path))
        unresolved.push(`${rel(from)}: ${specifier}`)
      return target
    }
    if (specifier.startsWith('#')) {
      const pkg = pkgOf(from)
      let value = pkg ? importsMaps.get(pkg)?.[specifier] : undefined
      if (value && typeof value === 'object') value = (value as Record<string, unknown>).default
      if (typeof value !== 'string') return undefined
      return value.startsWith('.')
        ? lookup(resolve(root, packageFolder(pkg!), value))
        : resolveSpecifier(from, value, report)
    }
    const match = /^(@[^/]+\/[^/]+|[^@/][^/]*)(?:\/(.+))?$/.exec(specifier)
    const dir = match && dirByName.get(match[1])
    if (!dir) return undefined
    return lookup(match[2] ? resolve(srcOf(dir), match[2]) : resolve(srcOf(dir), 'index'))
  }

  const read = (path: string, text: string): Module => {
    const source = parse(path, text)
    const module: Module = {
      path,
      sfc: SFC.test(path),
      imports: new Map(),
      effectImports: [],
      exports: new Map(),
      reexports: new Map(),
      stars: [],
      source,
      raw: SFC.test(path) ? text : undefined,
    }
    for (const statement of source.statements) {
      if (ts.isImportDeclaration(statement)) {
        const file = resolveSpecifier(path, (statement.moduleSpecifier as ts.StringLiteral).text)
        const clause = statement.importClause
        if (!clause) {
          if (file) module.effectImports.push(file)
          continue
        }
        if (clause.name) module.imports.set(clause.name.text, { file, name: 'default' })
        const bindings = clause.namedBindings
        if (bindings && ts.isNamespaceImport(bindings))
          module.imports.set(bindings.name.text, { file, name: '*' })
        else if (bindings)
          for (const element of bindings.elements)
            module.imports.set(element.name.text, {
              file,
              name: (element.propertyName ?? element.name).text,
            })
      } else if (ts.isExportDeclaration(statement)) {
        const clause = statement.exportClause
        if (statement.moduleSpecifier) {
          const file = resolveSpecifier(path, (statement.moduleSpecifier as ts.StringLiteral).text)
          if (!clause) {
            if (file) module.stars.push(file)
          } else if (ts.isNamespaceExport(clause))
            module.reexports.set(clause.name.text, { file, name: '*' })
          else
            for (const element of clause.elements)
              module.reexports.set(element.name.text, {
                file,
                name: (element.propertyName ?? element.name).text,
              })
        } else if (clause && ts.isNamedExports(clause))
          for (const element of clause.elements)
            module.exports.set(element.name.text, (element.propertyName ?? element.name).text)
      } else if (ts.isExportAssignment(statement)) {
        module.exports.set('default', DEFAULT_LOCAL)
      } else if (hasModifier(statement, ts.SyntaxKind.ExportKeyword)) {
        const names = declaredNames(statement) ?? []
        if (hasModifier(statement, ts.SyntaxKind.DefaultKeyword))
          module.exports.set('default', names[0])
        else for (const name of names) module.exports.set(name, name)
      }
    }
    // A component file's default export is the component, whether or not its script says so.
    if (module.sfc && !module.exports.has('default')) module.exports.set('default', EFFECT)
    return module
  }

  // Every file's text and the files it names in an import or export (a fast over-approximation:
  // a specifier in a comment counts too). Only the files a change can reach are parsed.
  const texts = new Map<string, string>()
  const mentions = new Map<string, Set<string>>()
  const dependsOn = new Map<string, Set<string>>()
  for (const path of files) {
    const text = readFileSync(path, 'utf8')
    texts.set(path, text)
    const targets = new Set<string>()
    for (const match of text.matchAll(SPECIFIER)) {
      const target = resolveSpecifier(path, match[2], false)
      if (target && target !== path) targets.add(target)
    }
    dependsOn.set(path, targets)
    for (const target of targets) {
      if (!mentions.has(target)) mentions.set(target, new Set())
      mentions.get(target)!.add(path)
    }
  }
  const modules = new Map<string, Module>()
  const moduleOf = (path: string) => {
    let module = modules.get(path)
    if (module) return module
    module = read(path, texts.get(path)!)
    modules.set(path, module)
    // `import('x')` calls and types are found in the units.
    if (module.source.text.includes('import(')) unitsOf(module)
    return module
  }

  // The units of a module, and which names each name is used by (read on demand).
  const unitsCache = new Map<Module, Unit[]>()
  const unitsOf = (module: Module): Unit[] => {
    let units = unitsCache.get(module)
    if (units) return units
    units = []
    for (const statement of module.source.statements) {
      if (ts.isImportDeclaration(statement)) continue
      if (ts.isExportDeclaration(statement)) continue
      const names = declaredNames(statement) ?? []
      units.push({ names, refs: refsOf(statement), text: statement.getText(module.source) })
    }
    // `import('x')` refs are namespace imports of `x`.
    for (const unit of units)
      for (const ref of unit.refs)
        if (ref.startsWith('\0import:') && !module.imports.has(ref))
          module.imports.set(ref, {
            file: resolveSpecifier(module.path, ref.slice('\0import:'.length)),
            name: '*',
          })
    unitsCache.set(module, units)
    return units
  }
  const usersCache = new Map<Module, Map<string, Set<string>>>()
  /** Name -> the names (and `EFFECT`) whose units refer to it. */
  const usersOf = (module: Module) => {
    let users = usersCache.get(module)
    if (users) return users
    users = new Map()
    for (const unit of unitsOf(module))
      for (const ref of unit.refs)
        for (const name of unit.names.length ? unit.names : [EFFECT]) {
          if (name === ref) continue
          if (!users.has(ref)) users.set(ref, new Set())
          users.get(ref)!.add(name)
        }
    usersCache.set(module, users)
    return users
  }

  /** Every name a module exports (through its `export * from` lines too), `default` included. */
  const namesCache = new Map<string, Set<string>>()
  const exportNames = (module: Module, seen = new Set<string>()): Set<string> => {
    const cached = namesCache.get(module.path)
    if (cached) return cached
    const out = new Set([...module.exports.keys(), ...module.reexports.keys()])
    if (seen.has(module.path)) return out
    seen.add(module.path)
    for (const star of module.stars) {
      if (known.has(star))
        for (const name of exportNames(moduleOf(star), seen)) if (name !== 'default') out.add(name)
    }
    namesCache.set(module.path, out)
    return out
  }
  const ownsName = (module: Module, name: string) =>
    module.exports.has(name) || module.reexports.has(name)

  // Who imports each file, and how (read from the files that mention it).
  type Edge =
    | { kind: 'import'; from: Module; local: string; name: string }
    | { kind: 'reexport'; from: Module; exported: string; name: string }
    | { kind: 'star'; from: Module }
    | { kind: 'effect'; from: Module }
  const importersCache = new Map<string, Edge[]>()
  const importersOf = (target: string) => {
    let edges = importersCache.get(target)
    if (edges) return edges
    edges = []
    for (const path of mentions.get(target) ?? []) {
      const from = moduleOf(path)
      for (const [local, b] of from.imports)
        if (b.file === target) edges.push({ kind: 'import', from, local, name: b.name })
      for (const [exported, b] of from.reexports)
        if (b.file === target) edges.push({ kind: 'reexport', from, exported, name: b.name })
      for (const star of from.stars) if (star === target) edges.push({ kind: 'star', from })
      for (const file of from.effectImports)
        if (file === target) edges.push({ kind: 'effect', from })
    }
    importersCache.set(target, edges)
    return edges
  }

  // Folder imports within each component package, for the `uses` rule.
  const entryOf = (path: string) => {
    const pkg = pkgOf(path)
    if (!pkg || !COMPONENT_PACKAGES.includes(pkg)) return undefined
    const inSrc = relative(srcOf(pkg), path)
    return inSrc.startsWith('..') ? undefined : inSrc.split('/')[0].replace(/\.[^.]+$/, '')
  }
  // A component of `PRIMITIVE_COMPONENTS` is reached by upstream tests through its public entry
  // only (BN-439): a file of its `react-next` folder that the entry does not import, transitively,
  // runs in none of them.
  const primitives = existsSync(resolve(root, 'packages/ui-react/vitest.config.mts'))
    ? primitiveComponents(root)
    : new Set<string>()
  const fromEntries = new Map<string, Set<string>>()
  const reachableFromEntry = (id: string, path: string) => {
    let seen = fromEntries.get(id)
    if (!seen) {
      const start = resolve(srcOf('react-next'), id, 'index.ts')
      seen = new Set([start])
      const queue = [start]
      while (queue.length)
        for (const next of dependsOn.get(queue.pop()!) ?? [])
          if (!seen.has(next)) {
            seen.add(next)
            queue.push(next)
          }
      fromEntries.set(id, seen)
    }
    return seen.has(path)
  }
  const folderImports = new Map<string, Set<string>>()
  for (const [path, targets] of dependsOn) {
    const a = entryOf(path)
    if (!a || isTestFile(rel(path))) continue
    const pkg = pkgOf(path)!
    for (const target of targets) {
      const b = pkgOf(target) === pkg ? entryOf(target) : undefined
      if (!b || b === a) continue
      const key = `${pkg}/${a}`
      if (!folderImports.has(key)) folderImports.set(key, new Set())
      folderImports.get(key)!.add(b)
    }
  }
  /** The component folders (of `within`) `folder` of `pkg` builds on, transitively, itself too. */
  const uses = (pkg: string, folder: string, within: Set<string>) => {
    const out = new Set([folder])
    const queue = [folder]
    while (queue.length)
      for (const used of folderImports.get(`${pkg}/${queue.pop()!}`) ?? [])
        if (within.has(used) && !out.has(used)) {
          out.add(used)
          queue.push(used)
        }
    return out
  }

  /** The names a change between two versions of one file changes, and its changed exports. */
  function diff(before: Module | undefined, after: Module) {
    const locals = new Set<string>()
    const exported = new Set<string>()
    if (!before) {
      for (const name of exportNames(after)) exported.add(name)
      locals.add(EFFECT)
      return { locals, exported }
    }
    unitsOf(before)
    unitsOf(after)
    if (after.sfc) {
      if (before.raw !== after.raw) locals.add(EFFECT)
      for (const [local, b] of after.imports) {
        const old = before.imports.get(local)
        if (!old || old.file !== b.file || old.name !== b.name) locals.add(EFFECT)
      }
    }
    const [oldUnits, newUnits] = [unitKeys(unitsOf(before)), unitKeys(unitsOf(after))]
    for (const [k, text] of newUnits)
      if (oldUnits.get(k) !== text) for (const name of namesOfKey(k)) locals.add(name)
    for (const k of oldUnits.keys())
      if (!newUnits.has(k)) for (const name of namesOfKey(k)) locals.add(name)
    for (const [local, b] of after.imports) {
      const old = before.imports.get(local)
      if (!old || old.file !== b.file || old.name !== b.name) locals.add(local)
    }
    for (const [name, local] of after.exports)
      if (before.exports.get(name) !== local) exported.add(name)
    for (const name of before.exports.keys()) if (!after.exports.has(name)) exported.add(name)
    for (const [name, b] of after.reexports) {
      const old = before.reexports.get(name)
      if (!old || old.file !== b.file || old.name !== b.name) exported.add(name)
    }
    for (const name of before.reexports.keys()) if (!after.reexports.has(name)) exported.add(name)
    const [oldStars, newStars] = [new Set(before.stars), new Set(after.stars)]
    for (const star of [...newStars].filter((s) => !oldStars.has(s)))
      for (const name of starNames(star)) if (!ownsName(after, name)) exported.add(name)
    for (const star of [...oldStars].filter((s) => !newStars.has(s)))
      for (const name of starNames(star)) if (!ownsName(after, name)) exported.add(name)
    return { locals, exported }
  }
  const starNames = (file: string) => {
    return known.has(file)
      ? [...exportNames(moduleOf(file))].filter((name) => name !== 'default')
      : []
  }

  return {
    get size() {
      return modules.size
    },
    files: files.length,
    check() {
      for (const path of files) unitsOf(moduleOf(path))
      return unresolved
    },
    reach(file, beforeText, ids) {
      const wanted = new Set(ids)
      const path = resolve(root, file)
      const after = known.has(path) ? moduleOf(path) : undefined
      const out: Reach = { exports: [], components: [], tests: [] }
      if (!after) return out
      const before = beforeText === undefined ? undefined : read(path, beforeText)
      const start = diff(before, after)

      // Per file: the names already changed, and the chain that first reached it.
      const changedNames = new Map<string, Set<string>>()
      const fileChain = new Map<string, string[]>()
      const exportSeen = new Set<string>()
      const work: (() => void)[] = []

      /** `chain` with its last step, this module's, naming `name`. */
      const atExport = (module: Module, name: string, chain: string[]) => {
        const step = `${rel(module.path)}#${name}`
        return chain.at(-1)?.split(/[ #]/)[0] === rel(module.path)
          ? [...chain.slice(0, -1), step]
          : [...chain, step]
      }
      /** `chain` ends with this module's step. */
      const changeNames = (module: Module, names: Iterable<string>, chain: string[]) => {
        let done = changedNames.get(module.path)
        if (!done) changedNames.set(module.path, (done = new Set()))
        const fresh = [...names].filter((name) => !done!.has(name))
        if (!fresh.length) return
        if (!fileChain.has(module.path)) fileChain.set(module.path, chain)
        // Close over the units that use the fresh names.
        const users = module.sfc ? new Map<string, Set<string>>() : usersOf(module)
        const queue = [...fresh]
        for (const name of fresh) done.add(name)
        while (queue.length)
          for (const user of users.get(queue.pop()!) ?? [])
            if (!done.has(user)) {
              done.add(user)
              queue.push(user)
            }
        const all = module.sfc || done.has(EFFECT)
        if (all && !done.has('\0all')) {
          done.add('\0all')
          for (const importer of importersOf(module.path))
            if (importer.kind === 'effect') {
              const next = [...chain, `${rel(importer.from.path)} (its effect)`]
              work.push(() => changeNames(importer.from, [EFFECT], next))
            }
        }
        for (const [name, local] of module.exports)
          if (all || done.has(local)) changeExport(module, name, atExport(module, name, chain))
      }
      /** `chain` ends with `<this module>#<name>`. */
      const changeExport = (module: Module, name: string, chain: string[]) => {
        const k = `${module.path}#${name}`
        if (exportSeen.has(k)) return
        exportSeen.add(k)
        if (module === after) out.exports.push(name)
        if (!fileChain.has(module.path)) fileChain.set(module.path, chain)
        for (const importer of importersOf(module.path)) {
          const from = importer.from
          const step = (label: string) => [...chain, `${rel(from.path)}${label}`]
          if (importer.kind === 'import' && (importer.name === name || importer.name === '*')) {
            const next = step(importer.local === name ? '' : ` (as ${importer.local})`)
            work.push(() => changeNames(from, [importer.local], next))
          } else if (
            importer.kind === 'reexport' &&
            (importer.name === name || importer.name === '*')
          ) {
            const next = step(`#${importer.exported}`)
            work.push(() => changeExport(from, importer.exported, next))
          } else if (importer.kind === 'star' && name !== 'default' && !ownsName(from, name)) {
            const next = step(`#${name}`)
            work.push(() => changeExport(from, name, next))
          }
        }
      }

      changeNames(after, start.locals, [rel(path)])
      for (const name of start.exported) changeExport(after, name, [`${rel(path)}#${name}`])
      // Breadth first, so each chain is a shortest one.
      for (let i = 0; i < work.length; i++) work[i]()

      const reached = [...fileChain.keys()]
      const hits = new Map<string, Hit>()
      const folderHits = new Map<string, string[]>()
      for (const reachedPath of reached) {
        const display = fileChain.get(reachedPath)!
        if (isTestFile(rel(reachedPath))) {
          // Helpers and fixtures are steps of the chains; the test files are what runs.
          if (RUNNABLE_TEST.test(reachedPath))
            out.tests.push({ file: rel(reachedPath), chain: display })
          continue
        }
        const entry = entryOf(reachedPath)
        if (!entry) continue
        if (
          pkgOf(reachedPath) === 'react-next' &&
          primitives.has(entry) &&
          !reachableFromEntry(entry, reachedPath)
        )
          continue
        const k = `${pkgOf(reachedPath)}/${entry}`
        if (!folderHits.has(k) || folderHits.get(k)!.length > display.length)
          folderHits.set(k, display)
      }
      for (const pkg of COMPONENT_PACKAGES)
        for (const id of wanted) {
          let best: string[] | undefined
          for (const folder of uses(pkg, id, wanted)) {
            const chain = folderHits.get(`${pkg}/${folder}`)
            if (!chain) continue
            const shown = folder === id ? chain : [...chain, `(${id} uses ${folder})`]
            if (!best || shown.length < best.length) best = shown
          }
          if (best) hits.set(`${pkg}/${id}`, { pkg, id, chain: best })
        }
      out.components = [...hits.values()]
      // oxlint-disable-next-line unicorn/no-array-sort
      out.tests.sort((a, b) => (a.file < b.file ? -1 : 1))
      return out
    },
  }
}

let shared: Graph | undefined
/** The repository's graph, built once per process. */
export const graph = () => (shared ??= createGraph())

/** What each changed file reaches (only the graph's source files; others are not looked at). */
export function affected(ref: string, files: string[], ids: Iterable<string>) {
  const list = [...ids]
  const out = new Map<string, Reach>()
  // A deleted file reaches nothing: the files that imported it changed too.
  const sources = files.filter((file) => isGraphSource(file) && existsSync(resolve(ROOT, file)))
  const before = textsAt(ref, sources)
  for (const file of sources) out.set(file, graph().reach(file, before.get(file), list))
  return out
}

/** `combobox (vue, svelte)` per id, for a reason line. */
export function describeHits(hits: Hit[]) {
  const byId = new Map<string, string[]>()
  for (const hit of hits) {
    if (!byId.has(hit.id)) byId.set(hit.id, [])
    byId.get(hit.id)!.push(hit.pkg)
  }
  return [...byId].map(([id, pkgs]) =>
    pkgs.length === COMPONENT_PACKAGES.length ? id : `${id} (${pkgs.join(', ')})`,
  )
}

/** One chain per component id (the shortest), as `id: a#x -> b#y -> c`. */
export function chainLines(hits: Hit[]) {
  const best = new Map<string, Hit>()
  for (const hit of hits) {
    const seen = best.get(hit.id)
    if (!seen || hit.chain.length < seen.chain.length) best.set(hit.id, hit)
  }
  return [...best.values()].map((hit) => `${hit.id} (${hit.pkg}): ${hit.chain.join(' -> ')}`)
}

/** The component ids of `scripts/ui/reports/docs/index.json` (none when it is missing). */
export function componentIds(): string[] {
  try {
    return JSON.parse(
      readFileSync(resolve(ROOT, 'scripts/ui/reports/docs/index.json'), 'utf8'),
    ).components.map((c: { id: string }) => c.id)
  } catch {
    return []
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  const at = args.indexOf('--since')
  const ref = at === -1 ? 'HEAD' : args[at + 1]
  const named = args.filter((arg, i) => !arg.startsWith('--') && i !== at + 1)
  const started = performance.now()
  const files = named.length ? named : changedFiles(ref)
  const ids = componentIds()
  const result = affected(ref, files, ids)
  console.log(
    `affected: ${files.length} files since ${ref}, ${result.size} graph sources, ${graph().size} of ${graph().files} files parsed in ${Math.round(performance.now() - started)} ms`,
  )
  for (const [file, reach] of result) {
    const what = [...describeHits(reach.components), ...reach.tests.map((t) => t.file)]
    console.log(`${file}: ${what.join(', ') || 'nothing'}`)
    if (reach.exports.length) console.log(`  changed exports: ${reach.exports.join(', ')}`)
    for (const hit of reach.components)
      console.log(`  ${hit.pkg}/${hit.id}: ${hit.chain.join(' -> ')}`)
    for (const test of reach.tests) console.log(`  test ${test.file}: ${test.chain.join(' -> ')}`)
  }
}
