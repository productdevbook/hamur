/**
 * Writes the styled layer's shadcn registry (docs/design/10-ui.md, Versions and updates):
 * `dist/r/<fw>/<name>.json` per ready framework and entry of `registry.ts`, `<name>@<version>.json`
 * beside it, `<name>.versions.json`, and the index `dist/r/<fw>/registry.json`.
 *
 *   bun packages/ui/scripts/build-registry.ts [--base-url <origin>]   # writes dist/r and the lock
 *   bun packages/ui/scripts/build-registry.ts --check                  # writes nothing
 *
 * Each emitted file is the framework file with its imports rewritten to the app's aliases
 * (`@/lib/utils`, `@/components/ui/button`) and the style module it imports written into the file
 * where that framework's shadcn port keeps its variants (React: the importing file; Vue: the
 * component's `index.ts`; Svelte: the `<script module>` of the one component that imports it). Every item carries `meta.hamur` (version, hash, per-file hashes);
 * every file carries the comment `hamur/ui <name>@<version>` (first line of a `.vue` file,
 * end of a script's first `import` line, where the shadcn CLI keeps it), left out of the hashes.
 * `registry-lock.json` records version and hash per framework and item: a hash that changed under
 * the same version fails the build and `--check`. `--check` also fails on a stale lock, a schema
 * error or two builds that differ. The Svelte items are also written in shadcn-svelte's schema to
 * `dist/r/shadcn-svelte/` (`shadcnSvelteItem`), for `npx shadcn-svelte add`.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import {
  frameworks,
  registry,
  type Framework,
  type RegistryEntry,
  type RegistryFile,
} from '../registry.ts'
import { schemaErrors } from './registry-schema.ts'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
export const LOCK_FILE = join(ROOT, 'registry-lock.json')
export const OUT_DIR = join(ROOT, 'dist/r')
/** The docs site's dev server, which serves `/r` (BN-313). */
export const DEFAULT_BASE_URL = 'http://localhost:5210'

const ITEM_SCHEMA = 'https://ui.shadcn.com/schema/registry-item.json'
const INDEX_SCHEMA = 'https://ui.shadcn.com/schema/registry.json'
/** npm packages an emitted file may import without listing them: the framework itself. */
const PEERS: Record<Framework, string[]> = {
  react: ['react', 'react-dom'],
  vue: ['vue'],
  svelte: ['svelte'],
  angular: ['@angular/core', '@angular/common'],
  // Solid 2 splits the framework in two: `solid-js` and `@solidjs/web` (JSX types, `render`).
  solid: ['solid-js', '@solidjs/web'],
}

export interface ItemFile {
  path: string
  content: string
  type: string
  target: string
}

export interface Item {
  $schema: string
  name: string
  type: string
  title: string
  dependencies?: string[]
  registryDependencies?: string[]
  files?: ItemFile[]
  cssVars?: Record<string, Record<string, string>>
  css?: CssObject
  meta: { hamur: { version: string; hash: string; files: Record<string, string> } }
}

export interface LockEntry {
  version: string
  hash: string
  /** Every version this item was built at, with its hash. */
  versions: Record<string, string>
}

export type Lock = Partial<Record<Framework, Record<string, LockEntry>>>

export interface BuildOptions {
  baseUrl?: string
  entries?: RegistryEntry[]
  /** Reads a source file by its path relative to `packages/ui`. */
  read?: (path: string) => string
}

export interface Build {
  /** Item per framework and name. */
  items: Partial<Record<Framework, Record<string, Item>>>
  /** Output files by path relative to `dist/r`, each a JSON string. */
  output: Map<string, string>
  /** What the lock records for this build (history not merged). */
  current: Partial<Record<Framework, Record<string, { version: string; hash: string }>>>
  /** The Svelte items in shadcn-svelte's schema (`r/shadcn-svelte/`), by name. */
  shadcnSvelte: Record<string, ShadcnSvelteItem>
}

// ---------------------------------------------------------------------------------------------
// Hashes and the header comment

export function sha256(text: string) {
  return createHash('sha256').update(text).digest('hex')
}

const SCRIPT = /\.[cm]?[jt]sx?$/

/**
 * `body` with the comment `hamur/ui <name>@<version>`. A markup or CSS file gets it as its
 * first line. A script gets it at the end of the line of its first `import` or `export … from`:
 * the shadcn CLI drops every comment before a script's first statement (`@shadcn/registry` 0.2.1,
 * the last step of its transforms) and, with `rsc: false`, a leading `'use client'` with what is on
 * its line, so a first-line comment never reaches the app (BN-312).
 */
export function withHeader(name: string, version: string, target: string, body: string) {
  const text = `hamur/ui ${name}@${version}`
  if (/\.(vue|svelte|html)$/.test(target)) return `<!-- ${text} -->\n${body}`
  if (target.endsWith('.css')) return `/* ${text} */\n${body}`
  if (!SCRIPT.test(target)) throw new Error(`build-registry: no header comment for ${target}.`)
  const file = parse(body, target.endsWith('x') ? 'tsx' : 'ts')
  const first = moduleStatements(file)[0]
  if (!first) {
    throw new Error(
      `build-registry: ${target} has no import or export … from to carry the comment ` +
        `'${text}'; the shadcn CLI drops a comment above a file's first statement.`,
    )
  }
  return `${body.slice(0, first.end)} // ${text}${body.slice(first.end)}`
}

const HEADER = /^(?:<!-- |\/\* )hamur\/ui ([\w-]+)@(\d+\.\d+\.\d+)(?: -->| \*\/)\n/
const INLINE_HEADER = / \/\/ hamur\/ui ([\w-]+)@(\d+\.\d+\.\d+)$/m

/** The `name@version` an emitted (or installed) file names in its comment, if any. */
export function readHeader(content: string) {
  const match = HEADER.exec(content) ?? INLINE_HEADER.exec(content)
  return match ? { name: match[1], version: match[2] } : undefined
}

/** An emitted file without its header comment: what its hash covers. */
export function stripHeader(content: string) {
  return HEADER.test(content) ? content.replace(HEADER, '') : content.replace(INLINE_HEADER, '')
}

// ---------------------------------------------------------------------------------------------
// Style modules

const STYLE_MODULE = /^styles\/([a-z0-9-]+)\.ts$/

interface Declaration {
  name: string
  /** The statement with its `/** … *\/` doc comment, starting with `export`. */
  text: string
}

interface StyleModule {
  path: string
  imports: ImportSpec[]
  declarations: Declaration[]
}

interface ImportSpec {
  module: string
  names: { name: string; typeOnly: boolean }[]
}

function camel(name: string) {
  return name.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase())
}

/**
 * Reads a style module (10 · Markup rules): it imports only from `class-variance-authority` and
 * exports only `<name>Variants` or `<name><Part>Variants` (a `cva` call, `emptyMediaVariants`; also
 * `<name><Part>Style`, base-vega's `navigationMenuTriggerStyle`) or `<name>ClassName` and
 * `<name><Part>ClassName` string constants.
 * Anything else throws, since the module is written into each framework's file.
 */
export function parseStyleModule(path: string, source: string): StyleModule {
  const name = camel(STYLE_MODULE.exec(path)![1])
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const fail = (node: ts.Node, why: string): never => {
    const { line } = file.getLineAndCharacterOfPosition(node.getStart())
    throw new Error(
      `build-registry: ${path}:${line + 1}: ${why}. A style module imports only ` +
        `class-variance-authority and exports only \`${name}[<Part>]Variants\` or \`${name}<Part>Style\` (cva calls) ` +
        `or \`${name}[<Part>]ClassName\` strings, so it can be written into each framework's file ` +
        '(docs/design/10-ui.md, Markup rules).',
    )
  }
  const imports: ImportSpec[] = []
  const declarations: Declaration[] = []
  for (const statement of file.statements) {
    if (ts.isImportDeclaration(statement)) {
      const module = (statement.moduleSpecifier as ts.StringLiteral).text
      if (module !== 'class-variance-authority') fail(statement, `it imports '${module}'`)
      imports.push(namedImports(statement, fail))
      continue
    }
    if (!ts.isVariableStatement(statement)) {
      fail(statement, `it has a ${ts.SyntaxKind[statement.kind]}`)
    }
    const variable = statement as ts.VariableStatement
    const exported = variable.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    const isConst = (variable.declarationList.flags & ts.NodeFlags.Const) !== 0
    if (!exported || !isConst || variable.declarationList.declarations.length !== 1) {
      fail(statement, 'it has a statement other than one `export const`')
    }
    const declaration = variable.declarationList.declarations[0]
    const id = declaration.name.getText()
    const init = declaration.initializer
    const isVariants =
      new RegExp(`^${name}(?:[A-Z]\\w*)?(?:Variants|Style)$`).test(id) &&
      !!init &&
      ts.isCallExpression(init) &&
      init.expression.getText() === 'cva'
    const isClassName =
      new RegExp(`^${name}(?:[A-Z]\\w*)?ClassName$`).test(id) &&
      !!init &&
      (ts.isStringLiteral(init) || ts.isNoSubstitutionTemplateLiteral(init))
    if (!isVariants && !isClassName) fail(statement, `it exports \`${id}\``)
    const docs = ts
      .getLeadingCommentRanges(source, statement.pos)
      ?.filter((range) => source.startsWith('/**', range.pos))
      .map((range) => `${source.slice(range.pos, range.end)}\n`)
      .join('')
    declarations.push({ name: id, text: `${docs ?? ''}${statement.getText()}` })
  }
  return { path, imports, declarations }
}

function namedImports(
  statement: ts.ImportDeclaration,
  fail: (node: ts.Node, why: string) => never,
): ImportSpec {
  const clause = statement.importClause
  const bindings = clause?.namedBindings
  if (!clause || clause.name || !bindings || !ts.isNamedImports(bindings)) {
    fail(statement, 'it has an import that is not `import { … }`')
  }
  const names = (bindings as ts.NamedImports).elements.map((element) => {
    if (element.propertyName) fail(element, 'it renames an import')
    return { name: element.name.text, typeOnly: clause!.isTypeOnly || element.isTypeOnly }
  })
  return { module: (statement.moduleSpecifier as ts.StringLiteral).text, names }
}

function printImport({ module, names }: ImportSpec) {
  const sorted = names.toSorted((a, b) => a.name.localeCompare(b.name, 'en'))
  const allTypes = sorted.every((n) => n.typeOnly)
  const list = sorted.map((n) => (n.typeOnly && !allTypes ? `type ${n.name}` : n.name))
  return `import ${allTypes ? 'type ' : ''}{ ${list.join(', ')} } from '${module}'`
}

// ---------------------------------------------------------------------------------------------
// Emitting one framework file

interface Owner {
  entry: RegistryEntry
  file: RegistryFile
}

interface Context {
  fw: Framework
  entry: RegistryEntry
  file: RegistryFile
  /** Every file of the framework's ready items, by source path. */
  owners: Map<string, Owner>
  /** The ready entries of this framework, by name. */
  entries: Map<string, RegistryEntry>
  read: (path: string) => string
  styles: Map<string, StyleModule>
}

/** `@ui/button/index.ts` → `@/components/ui/button`; `@lib/utils.ts` → `@/lib/utils`. */
export function aliasOf(target: string) {
  return target
    .replace(/^@ui\//, '@/components/ui/')
    .replace(/^@components\//, '@/components/')
    .replace(/^@lib\//, '@/lib/')
    .replace(/^@hooks\//, '@/hooks/')
    .replace(/\/index\.ts$/, '')
    .replace(/\.tsx?$/, '')
}

function relativeTarget(from: string, to: string) {
  const path = posix.relative(posix.dirname(from), to)
  const bare = path.replace(/(^|\/)index\.ts$/, '$1').replace(/\.tsx?$/, '')
  if (bare === '') return '.'
  return bare.startsWith('.') ? bare.replace(/\/$/, '') : `./${bare}`
}

function resolveSource(ctx: Context, from: string, specifier: string) {
  const base = posix.join(posix.dirname(from), specifier)
  for (const path of [base, `${base}/index.ts`, `${base}.ts`, `${base}.tsx`]) {
    if (ctx.owners.has(path) || (STYLE_MODULE.test(path) && existsSync(join(ROOT, path)))) {
      return path
    }
  }
  throw new Error(
    `build-registry: ${from} imports '${specifier}', which is neither a file of a ready ` +
      `${ctx.fw} item nor a style module; list the file in registry.ts.`,
  )
}

function styleModule(ctx: Context, path: string) {
  let module = ctx.styles.get(path)
  if (!module) {
    module = parseStyleModule(path, ctx.read(path))
    ctx.styles.set(path, module)
  }
  return module
}

/**
 * The file of `entry` that holds the style module `path` in this framework: in Svelte the one
 * component that imports it (the `<script module>` of `button.svelte`, where shadcn-svelte keeps
 * `buttonVariants`); else the item's `index.ts` (Vue, and Svelte when several components import
 * it); else the one file that imports it (React).
 */
function styleHost(ctx: Context, entry: RegistryEntry, path: string): RegistryFile {
  const files = entry.files[ctx.fw] ?? []
  const importers = files.filter((file) =>
    sourceImports(ctx, file).some((spec) => resolveSource(ctx, file.path, spec) === path),
  )
  if (ctx.fw === 'svelte') {
    const components = importers.filter((file) => file.path.endsWith('.svelte'))
    if (components.length === 1) return components[0]
  }
  const index = files.find((file) => posix.basename(file.target) === 'index.ts')
  if (index) return index
  if (importers.length !== 1) {
    throw new Error(
      `build-registry: ${path} must be imported by exactly one ${ctx.fw} file of ` +
        `'${entry.name}' to be written into it; ${importers.length} import it.`,
    )
  }
  return importers[0]
}

/**
 * The names of the style module `path` that its host file `host` exports once emitted: all of
 * them from an `index.ts` or a file that re-exports the module, else those its own `export { … }`
 * names (React's `button.tsx` exports `buttonVariants`). A host that only imports a name writes
 * it as a module-local `const`, which another item cannot import.
 */
function hostExports(ctx: Context, host: RegistryFile, path: string): Set<string> | 'all' {
  if (posix.basename(host.target) === 'index.ts') return 'all'
  const source = ctx.read(host.path)
  const names = new Set<string>()
  for (const { start, end, kind } of scripts(host.path, source)) {
    for (const statement of parse(source.slice(start, end), kind).statements) {
      if (!ts.isExportDeclaration(statement)) continue
      if (statement.moduleSpecifier) {
        const spec = (statement.moduleSpecifier as ts.StringLiteral).text
        if (spec.startsWith('.') && resolveSource(ctx, host.path, spec) === path) return 'all'
        continue
      }
      const clause = statement.exportClause
      if (clause && ts.isNamedExports(clause)) {
        for (const element of clause.elements) {
          names.add((element.propertyName ?? element.name).text)
        }
      }
    }
  }
  return names
}

interface ScriptBlock {
  start: number
  end: number
  kind: 'ts' | 'tsx'
  /** A Svelte `<script module>`, which runs once per module, not once per component. */
  module: boolean
}

/** The scripts of a file: the whole of a `.ts`/`.tsx` file, the `<script>` blocks of a component. */
function scripts(path: string, source: string): ScriptBlock[] {
  if (!/\.(vue|svelte)$/.test(path)) {
    return [{ start: 0, end: source.length, kind: path.endsWith('x') ? 'tsx' : 'ts', module: true }]
  }
  return [...source.matchAll(/(<script\b([^>]*)>)([\s\S]*?)<\/script>/g)].map((match) => {
    const start = match.index + match[1].length
    const module = path.endsWith('.svelte') && /\smodule\b/.test(match[2])
    return { start, end: start + match[3].length, kind: 'ts', module }
  })
}

function parse(code: string, kind: 'ts' | 'tsx') {
  return ts.createSourceFile(
    'x',
    code,
    ts.ScriptTarget.Latest,
    true,
    kind === 'tsx' ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
}

function moduleStatements(file: ts.SourceFile) {
  return file.statements.filter(
    (s): s is ts.ImportDeclaration | ts.ExportDeclaration =>
      (ts.isImportDeclaration(s) || ts.isExportDeclaration(s)) && !!s.moduleSpecifier,
  )
}

function sourceImports(ctx: Context, file: RegistryFile) {
  const source = ctx.read(file.path)
  return scripts(file.path, source).flatMap(({ start, end, kind }) =>
    moduleStatements(parse(source.slice(start, end), kind))
      .map((s) => (s.moduleSpecifier as ts.StringLiteral).text)
      .filter((spec) => spec.startsWith('.')),
  )
}

function packageName(specifier: string) {
  const parts = specifier.split('/')
  return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]
}

interface Edit {
  start: number
  end: number
  text: string
  /** Of two insertions at one offset, the higher `order` lands later in the text. */
  order?: number
}

function applyEdits(text: string, edits: Edit[]) {
  let out = text
  const sorted = edits.toSorted(
    (a, b) => b.start - a.start || (b.order ?? 0) - (a.order ?? 0) || b.end - a.end,
  )
  for (const edit of sorted) {
    out = out.slice(0, edit.start) + edit.text + out.slice(edit.end)
  }
  return out
}

/**
 * One script (a whole `.ts`/`.tsx` file or a `.vue` file's `<script>`), rewritten. `hosted` are
 * the style modules written into it whole, whether it imports them or not (Vue's `index.ts`).
 */
function emitScript(
  ctx: Context,
  code: string,
  { kind, module: isModule }: ScriptBlock,
  hosted: string[],
) {
  const file = parse(code, kind)
  // A component's `<script>` is indented; what is written into it takes the same indent.
  const indent = lineIndent(code, firstStatementStart(file))
  const indented = (text: string) => text.replace(/^(?=.)/gm, indent)
  const edits: Edit[] = []
  const inlined: StyleModule[] = hosted.map((path) => styleModule(ctx, path))
  const inlinedNames = new Map<string, Set<string> | 'all'>(hosted.map((path) => [path, 'all']))
  // A dependency may pin its version (`@unovis/react@1.7.1`); the import names the package.
  const allowed = new Set([
    ...(ctx.entry.dependencies[ctx.fw] ?? []).map((dependency) =>
      dependency.replace(/(?<=.)@[^/]*$/, ''),
    ),
    ...PEERS[ctx.fw],
  ])
  const isHostIndex = posix.basename(ctx.file.target) === 'index.ts'
  const removed = new Set<ts.Statement>()
  /** Where the last removed import ended. */
  let removedEnd: number | undefined

  for (const statement of moduleStatements(file)) {
    const literal = statement.moduleSpecifier as ts.StringLiteral
    const spec = literal.text
    if (!spec.startsWith('.')) {
      if (!allowed.has(packageName(spec))) {
        throw new Error(
          `build-registry: ${ctx.file.path} imports '${spec}', which '${ctx.entry.name}' does ` +
            `not list in its ${ctx.fw} dependencies in registry.ts.`,
        )
      }
      continue
    }
    const path = resolveSource(ctx, ctx.file.path, spec)
    let replacement: string
    const style = STYLE_MODULE.exec(path)
    if (style && !ctx.owners.has(path)) {
      const owner = ctx.entries.get(style[1])
      if (!owner) {
        throw new Error(
          `build-registry: ${ctx.file.path} imports ${path}, but '${style[1]}' is not a ready ` +
            `${ctx.fw} item of registry.ts.`,
        )
      }
      const host = styleHost(ctx, owner, path)
      // Another item's style module whose host keeps the imported names to itself (Angular's
      // `sheet.ts` exports no class string) is written into this file as well, as its own module.
      let foreign = false
      if (owner !== ctx.entry && ts.isImportDeclaration(statement)) {
        const exported = hostExports(ctx, host, path)
        const imported = statement.importClause?.namedBindings
        foreign =
          exported !== 'all' &&
          !!imported &&
          ts.isNamedImports(imported) &&
          imported.elements.some((e) => !exported.has((e.propertyName ?? e.name).text))
        if (foreign) requireDependency(ctx, owner)
      }
      if (host === ctx.file || foreign) {
        if (ctx.file.path.endsWith('.vue') || !isModule) {
          throw new Error(
            `build-registry: ${ctx.file.path} cannot hold a style module` +
              (ctx.file.path.endsWith('.svelte')
                ? '; import it in the `<script module>` block.'
                : '.'),
          )
        }
        const module = styleModule(ctx, path)
        if (!inlined.includes(module)) inlined.push(module)
        const names = inlinedNames.get(path)
        if (isHostIndex || ts.isExportDeclaration(statement)) {
          inlinedNames.set(path, 'all')
        } else {
          const imported = statement.importClause?.namedBindings
          if (!imported || !ts.isNamedImports(imported) || statement.importClause?.name) {
            throw new Error(`build-registry: ${ctx.file.path} must import ${path} by name.`)
          }
          const set = names === 'all' ? names : (names ?? new Set<string>())
          if (set !== 'all') for (const element of imported.elements) set.add(element.name.text)
          inlinedNames.set(path, set)
        }
        removed.add(statement)
        const end = code[statement.end] === '\n' ? statement.end + 1 : statement.end
        const start = statement.getStart() - lineIndent(code, statement.getStart()).length
        edits.push({ start, end, text: '' })
        removedEnd = Math.max(removedEnd ?? end, end)
        continue
      }
      replacement =
        owner === ctx.entry ? relativeTarget(ctx.file.target, host.target) : aliasOf(host.target)
      if (owner !== ctx.entry) requireDependency(ctx, owner)
    } else {
      const owner = ctx.owners.get(path)!
      if (owner.entry === ctx.entry) {
        replacement = relativeTarget(ctx.file.target, owner.file.target)
      } else {
        requireDependency(ctx, owner.entry)
        replacement = aliasOf(owner.file.target)
      }
    }
    edits.push({ start: literal.getStart(), end: literal.end, text: `'${replacement}'` })
  }

  if (inlined.length > 0) {
    // The style modules' imports join the file's own import of the same module, if any.
    const extra = new Map<string, ImportSpec>()
    for (const module of inlined) {
      for (const spec of module.imports) {
        const merged = extra.get(spec.module) ?? { module: spec.module, names: [] }
        for (const name of spec.names) {
          const known = merged.names.find((n) => n.name === name.name)
          if (known) known.typeOnly &&= name.typeOnly
          else merged.names.push({ ...name })
        }
        extra.set(spec.module, merged)
      }
    }
    const imports = file.statements.filter(ts.isImportDeclaration).filter((s) => !removed.has(s))
    for (const statement of imports) {
      const module = (statement.moduleSpecifier as ts.StringLiteral).text
      const add = extra.get(module)
      if (!add) continue
      const own = namedImports(statement, () => {
        throw new Error(`build-registry: ${ctx.file.path} imports '${module}' by default.`)
      })
      for (const name of own.names) {
        const known = add.names.find((n) => n.name === name.name)
        if (known) known.typeOnly &&= name.typeOnly
        else add.names.push(name)
      }
      edits.push({ start: statement.getStart(), end: statement.end, text: printImport(add) })
      extra.delete(module)
    }
    const added = [...extra.values()].map((spec) => indented(printImport(spec)))
    const lastImport = imports.at(-1)
    if (added.length > 0) {
      const at = lastImport ? lastImport.end : firstStatementStart(file)
      edits.push(
        lastImport
          ? { start: at, end: at, text: `\n${added.join('\n')}` }
          : { start: at, end: at, text: `${added.join('\n')}\n\n` },
      )
    }

    const body = inlined
      .flatMap((module) => {
        const names = inlinedNames.get(module.path)!
        return module.declarations
          .filter((d) => names === 'all' || names.has(d.name))
          .map((d) =>
            names === 'all' ? d.text : d.text.replace(/(^|\n)export const /, '$1const '),
          )
      })
      .join('\n\n')
    const kept = moduleStatements(file).filter((s) => !removed.has(s))
    const anchor = kept.at(-1)
    // With no import left (a Svelte `<script module>` that held only the style import), the body
    // goes where the removed imports ended, so it does not land inside a removed range.
    const at = anchor ? anchor.end : (removedEnd ?? firstStatementStart(file))
    const after = removedEnd !== undefined && code.slice(at).trim() === '' ? '\n' : '\n\n'
    const text = anchor ? `\n\n${indented(body)}` : `${indented(body)}${after}`
    edits.push({ start: at, end: at, text, order: 1 })
  }
  return applyEdits(code, edits)
}

/** The whitespace before `at` on its line, or '' when other text precedes it there. */
function lineIndent(code: string, at: number) {
  const prefix = code.slice(code.lastIndexOf('\n', at - 1) + 1, at)
  return /^[ \t]*$/.test(prefix) ? prefix : ''
}

function firstStatementStart(file: ts.SourceFile) {
  const first = file.statements.find(
    (s) => !(ts.isExpressionStatement(s) && ts.isStringLiteral(s.expression)),
  )
  return first ? first.getStart() : file.end
}

function requireDependency(ctx: Context, owner: RegistryEntry) {
  if (!ctx.entry.registryDependencies.includes(owner.name)) {
    throw new Error(
      `build-registry: ${ctx.file.path} imports a file of '${owner.name}', which ` +
        `'${ctx.entry.name}' does not list in registryDependencies in registry.ts.`,
    )
  }
}

/**
 * The style modules of `ctx.entry` that its files import and `ctx.file`, an `index.ts`, holds and
 * exports. A file that holds a module it imports (React's `button.tsx`) gets the names it imports.
 */
function hostedStyles(ctx: Context) {
  if (posix.basename(ctx.file.target) !== 'index.ts') return []
  const paths = new Set<string>()
  for (const file of ctx.entry.files[ctx.fw] ?? []) {
    for (const spec of sourceImports(ctx, file)) {
      const path = resolveSource(ctx, file.path, spec)
      const style = STYLE_MODULE.exec(path)
      if (style && style[1] === ctx.entry.name && !ctx.owners.has(path)) paths.add(path)
    }
  }
  return [...paths].toSorted().filter((path) => styleHost(ctx, ctx.entry, path) === ctx.file)
}

function emitFile(ctx: Context) {
  const source = ctx.read(ctx.file.path)
  const blocks = scripts(ctx.file.path, source)
  const hosted = hostedStyles(ctx)
  const edits = blocks.map((block) => ({
    start: block.start,
    end: block.end,
    text: emitScript(ctx, source.slice(block.start, block.end), block, hosted),
  }))
  return applyEdits(source, edits)
}

// ---------------------------------------------------------------------------------------------
// Themes

export type CssObject = { [key: string]: string | CssObject }

/** A small CSS reader for the tokens: rules, at-rules and declarations, comments dropped. */
export function parseCss(text: string): CssObject {
  const source = text.replace(/\/\*[\s\S]*?\*\//g, '')
  let i = 0
  function block(): CssObject {
    const out: CssObject = {}
    let buffer = ''
    while (i < source.length) {
      const c = source[i++]
      if (c === '{') {
        const key = buffer.trim()
        buffer = ''
        out[key] = block()
      } else if (c === '}') {
        break
      } else if (c === ';') {
        const statement = buffer.trim()
        buffer = ''
        if (statement.startsWith('@')) out[statement] = {}
        else {
          const colon = statement.indexOf(':')
          out[statement.slice(0, colon).trim()] = statement.slice(colon + 1).trim()
        }
      } else {
        buffer += c
      }
    }
    if (buffer.trim()) throw new Error(`build-registry: unterminated CSS: ${buffer.trim()}`)
    return out
  }
  return block()
}

function themeItem(entry: RegistryEntry, read: (path: string) => string) {
  const { base, colors, imports } = entry.theme!
  const baseCss = parseCss(read(base))
  const colorCss = parseCss(read(colors))
  const strip = (block: CssObject | string | undefined, where: string) => {
    if (!block || typeof block === 'string') {
      throw new Error(`build-registry: '${entry.name}' needs ${where}.`)
    }
    return Object.fromEntries(
      Object.entries(block).map(([key, value]) => [key.replace(/^--/, ''), value as string]),
    )
  }
  const themeBlock = baseCss['@theme inline']
  if (!themeBlock || typeof themeBlock === 'string') {
    throw new Error(`build-registry: ${base} needs an @theme inline block.`)
  }
  // The block's variables are `cssVars.theme`; its at-rules (the accordion keyframes) stay in
  // `css` under `@theme inline`, which the shadcn CLI merges into the app's own block.
  const variables = Object.entries(themeBlock).filter(([, value]) => typeof value === 'string')
  const atRules = Object.entries(themeBlock).filter(([, value]) => typeof value !== 'string')
  const cssVars = {
    // shadcn's own items name the `@theme` variables with their dashes (`--font-heading`).
    theme: Object.fromEntries(variables) as Record<string, string>,
    light: strip(colorCss[':root'], `${colors} :root`),
    dark: strip(colorCss['.dark'], `${colors} .dark`),
  }
  const css: CssObject = {}
  for (const name of imports) css[`@import "${name}"`] = {}
  for (const [key, value] of Object.entries(baseCss)) {
    if (key !== '@theme inline') css[key] = value
    else if (atRules.length > 0) css[key] = Object.fromEntries(atRules)
  }
  return { cssVars, css }
}

// ---------------------------------------------------------------------------------------------
// The build

function urlOf(baseUrl: string, dir: Framework | typeof SHADCN_SVELTE, file: string) {
  return `${baseUrl.replace(/\/+$/, '')}/r/${dir}/${file}`
}

// ---------------------------------------------------------------------------------------------
// The Svelte items for shadcn-svelte

/** The folder of `dist/r` that serves the Svelte items in shadcn-svelte's schema. */
export const SHADCN_SVELTE = 'shadcn-svelte'
const SHADCN_SVELTE_SCHEMA = 'https://shadcn-svelte.com/schema/registry-item.json'

export interface ShadcnSvelteItem {
  $schema: string
  name: string
  type: string
  title: string
  dependencies?: string[]
  devDependencies?: string[]
  registryDependencies?: string[]
  files?: { content: string; type: string; target: string }[]
  cssVars?: Item['cssVars']
  css?: CssObject
  meta: Item['meta']
}

/** `clsx` → `clsx@*`; a dependency that names a version keeps it. */
function anyVersion(dependency: string) {
  return /.@/.test(dependency) ? dependency : `${dependency}@*`
}

/**
 * A Svelte item in shadcn-svelte's schema, for `npx shadcn-svelte add` (docs/design/10-ui.md,
 * BN-331 question 7). The shadcn CLI (4.23.0) places the Svelte files but copies a `.svelte` file
 * as it is, so its `@/lib/utils` and `@/components/ui/button` reach the app unchanged, and a
 * SvelteKit app has no `@/` alias (SvelteKit 3 imports `#lib`). shadcn-svelte's CLI replaces its
 * placeholders in every file with the app's aliases: `@/lib/utils` becomes `$UTILS$.js` and
 * `@/components/ui/<name>` becomes `$UI$/<name>/index.js` (a directory behind a `#lib/*` import
 * does not resolve in TypeScript). Its CLI installs a dependency at `@latest` unless the version
 * the app has satisfies the item's range, so each dependency is `<name>@*`, which keeps the app's
 * own, as the shadcn CLI does. An item with CSS gets `shadcn-svelte` as a dev dependency: the CLI
 * adds `@import "shadcn-svelte/tailwind.css"` to the stylesheet whenever it writes CSS.
 * Targets are relative to the `ui` alias (`button/button.svelte`); `utils` lands at the `utils`
 * alias. `meta` is the Svelte item's, whose hashes cover the same files before the imports differ.
 */
export function shadcnSvelteItem(item: Item, baseUrl = DEFAULT_BASE_URL): ShadcnSvelteItem {
  const next: ShadcnSvelteItem = {
    $schema: SHADCN_SVELTE_SCHEMA,
    name: item.name,
    type: item.type,
    title: item.title,
  } as ShadcnSvelteItem
  if (item.dependencies) next.dependencies = item.dependencies.map(anyVersion)
  if (item.css || item.cssVars) next.devDependencies = [anyVersion('shadcn-svelte')]
  if (item.registryDependencies) {
    next.registryDependencies = item.registryDependencies.map((url) =>
      urlOf(baseUrl, SHADCN_SVELTE, url.slice(url.lastIndexOf('/') + 1)),
    )
  }
  if (item.cssVars) next.cssVars = item.cssVars
  if (item.css) next.css = item.css
  if (item.files) {
    next.files = item.files.map((file) => {
      const ui = /^@ui\/(.+)$/.exec(file.target)
      const lib = /^@lib\/(.+)$/.exec(file.target)
      if (!ui && !lib) {
        throw new Error(
          `build-registry: svelte/${item.name}: ${file.target} is neither @ui/ nor @lib/, the ` +
            'targets shadcn-svelte can place.',
        )
      }
      const content = file.content
        .replace(/(['"])@\/lib\/utils\1/g, '$1$UTILS$.js$1')
        .replace(/(['"])@\/components\/ui\/([\w-]+)\1/g, '$1$UI$/$2/index.js$1')
      const left = /(['"])@\/[^'"]*\1/.exec(content)
      if (left) {
        throw new Error(
          `build-registry: svelte/${item.name}: ${file.target} imports ${left[0]}, which has ` +
            'no shadcn-svelte placeholder.',
        )
      }
      return {
        content,
        type: ui ? 'registry:ui' : 'registry:lib',
        target: (ui ?? lib)![1],
      }
    })
  }
  next.meta = item.meta
  const errors = schemaErrors('shadcn-svelte-item', next)
  if (errors.length > 0) {
    throw new Error(
      `build-registry: ${SHADCN_SVELTE}/${item.name} is not a valid shadcn-svelte item:\n` +
        errors.join('\n'),
    )
  }
  return next
}

export function buildRegistry(options: BuildOptions = {}): Build {
  const baseUrl = options.baseUrl ?? DEFAULT_BASE_URL
  const entries = options.entries ?? registry
  const read = options.read ?? ((path: string) => readFileSync(join(ROOT, path), 'utf8'))
  const items: Build['items'] = {}
  const current: Build['current'] = {}
  const output = new Map<string, string>()
  const shadcnSvelte: Record<string, ShadcnSvelteItem> = {}

  for (const fw of frameworks) {
    const ready = entries.filter((entry) => entry.ready.includes(fw))
    if (ready.length === 0) continue
    const owners = new Map<string, Owner>()
    for (const entry of ready) {
      for (const file of entry.files[fw] ?? []) owners.set(file.path, { entry, file })
    }
    const byName = new Map(ready.map((entry) => [entry.name, entry]))
    const styles = new Map<string, StyleModule>()
    const fwItems: Record<string, Item> = {}
    const fwCurrent: Record<string, { version: string; hash: string }> = {}

    for (const entry of ready) {
      if (entry.browserOnly && !entry.files[fw]?.some((f) => f.path.endsWith('.client.ts'))) {
        throw new Error(
          `build-registry: '${entry.name}' names browser-only packages and lists no ` +
            `*.client.ts module among its ${fw} files in registry.ts.`,
        )
      }
      if (!/^\d+\.\d+\.\d+$/.test(entry.version)) {
        throw new Error(
          `build-registry: '${entry.name}' has version '${entry.version}', not x.y.z.`,
        )
      }
      for (const dependency of entry.registryDependencies) {
        if (!byName.has(dependency)) {
          throw new Error(
            `build-registry: '${entry.name}' depends on '${dependency}', which has no ready ` +
              `${fw} item.`,
          )
        }
      }
      const item: Item = {
        $schema: ITEM_SCHEMA,
        name: entry.name,
        type: entry.type,
        title: entry.title,
      } as Item
      const dependencies = entry.dependencies[fw] ?? []
      if (dependencies.length > 0) item.dependencies = [...dependencies]
      if (entry.registryDependencies.length > 0) {
        item.registryDependencies = entry.registryDependencies.map((name) =>
          urlOf(baseUrl, fw, `${name}.json`),
        )
      }
      const fileHashes: Record<string, string> = {}
      let hash: string
      if (entry.theme) {
        Object.assign(item, themeItem(entry, read))
        hash = sha256(JSON.stringify({ cssVars: item.cssVars, css: item.css }))
      } else {
        const files = (entry.files[fw] ?? []).map((file) => {
          const body = emitFile({ fw, entry, file, owners, entries: byName, read, styles })
          fileHashes[file.target] = sha256(body)
          return {
            path: file.path,
            content: withHeader(entry.name, entry.version, file.target, body),
            type: entry.type,
            target: file.target,
          }
        })
        if (files.length === 0)
          throw new Error(`build-registry: '${entry.name}' has no ${fw} files.`)
        item.files = files
        hash = sha256(
          Object.keys(fileHashes)
            .toSorted()
            .map((target) => `${target}\0${fileHashes[target]}\n`)
            .join(''),
        )
      }
      item.meta = { hamur: { version: entry.version, hash, files: sortKeys(fileHashes) } }
      const errors = schemaErrors('item', item)
      if (errors.length > 0) {
        throw new Error(
          `build-registry: ${fw}/${entry.name} is not a valid shadcn registry item:\n` +
            errors.join('\n'),
        )
      }
      fwItems[entry.name] = item
      fwCurrent[entry.name] = { version: entry.version, hash }
      const json = `${JSON.stringify(item, null, 2)}\n`
      output.set(`${fw}/${entry.name}.json`, json)
      output.set(`${fw}/${entry.name}@${entry.version}.json`, json)
      if (fw === 'svelte') {
        const svelteItem = shadcnSvelteItem(item, baseUrl)
        const svelteJson = `${JSON.stringify(svelteItem, null, 2)}\n`
        shadcnSvelte[entry.name] = svelteItem
        output.set(`${SHADCN_SVELTE}/${entry.name}.json`, svelteJson)
        output.set(`${SHADCN_SVELTE}/${entry.name}@${entry.version}.json`, svelteJson)
      }
    }

    const index = {
      $schema: INDEX_SCHEMA,
      name: `hamur-${fw}`,
      homepage: `${baseUrl.replace(/\/+$/, '')}/ui`,
      // The index lists the items without file contents, as shadcn's own registry.json does.
      items: Object.values(fwItems).map(({ $schema: _schema, ...item }) => ({
        ...item,
        ...(item.files && { files: item.files.map(({ content: _content, ...file }) => file) }),
      })),
    }
    const errors = schemaErrors('index', index)
    if (errors.length > 0) {
      throw new Error(`build-registry: ${fw}/registry.json is not valid:\n${errors.join('\n')}`)
    }
    output.set(`${fw}/registry.json`, `${JSON.stringify(index, null, 2)}\n`)
    items[fw] = fwItems
    current[fw] = fwCurrent
  }
  return { items, output, current, shadcnSvelte }
}

function sortKeys<T>(record: Record<string, T>) {
  return Object.fromEntries(Object.entries(record).toSorted(([a], [b]) => (a < b ? -1 : 1)))
}

// ---------------------------------------------------------------------------------------------
// The lock

function compareVersions(a: string, b: string) {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < 3; i += 1) if (pa[i] !== pb[i]) return pa[i] - pb[i]
  return 0
}

export interface LockResult {
  lock: Lock
  /** Hashes that changed under the same version, or versions that did not rise. */
  errors: string[]
  /** What differs from the committed lock (new, bumped or removed items). */
  changes: string[]
}

/** Compares a build with the committed lock and gives the lock it should become. */
export function reconcileLock(build: Build, old: Lock): LockResult {
  const lock: Lock = {}
  const errors: string[] = []
  const changes: string[] = []
  for (const fw of frameworks) {
    const now = build.current[fw]
    if (!now) continue
    const out: Record<string, LockEntry> = {}
    for (const name of Object.keys(now).toSorted()) {
      const { version, hash } = now[name]
      const before = old[fw]?.[name]
      if (!before) {
        changes.push(`${fw}/${name}: new at ${version}`)
        out[name] = { version, hash, versions: { [version]: hash } }
      } else if (before.version === version) {
        if (before.hash !== hash) {
          errors.push(
            `${fw}/${name}: the content changed but the version is still ${version}; raise ` +
              `'${name}' version in packages/ui/registry.ts`,
          )
        }
        out[name] = before
      } else {
        const latest = Object.keys(before.versions).toSorted(compareVersions).at(-1)!
        if (compareVersions(version, latest) <= 0) {
          errors.push(`${fw}/${name}: version ${version} is not above ${latest}`)
        }
        changes.push(`${fw}/${name}: ${before.version} -> ${version}`)
        out[name] = {
          version,
          hash,
          versions: sortVersions({ ...before.versions, [version]: hash }),
        }
      }
    }
    for (const name of Object.keys(old[fw] ?? {})) {
      if (!now[name]) changes.push(`${fw}/${name}: no longer built`)
    }
    lock[fw] = out
  }
  for (const fw of Object.keys(old) as Framework[]) {
    if (!build.current[fw]) changes.push(`${fw}: no longer built`)
  }
  return { lock, errors, changes }
}

function sortVersions(versions: Record<string, string>) {
  return Object.fromEntries(Object.entries(versions).toSorted(([a], [b]) => compareVersions(a, b)))
}

/** `dist/r/<fw>/<name>.versions.json` for each item, from the lock's history. */
export function versionFiles(lock: Lock, baseUrl = DEFAULT_BASE_URL) {
  const files = new Map<string, string>()
  for (const fw of frameworks) {
    for (const [name, entry] of Object.entries(lock[fw] ?? {})) {
      const versions = Object.entries(entry.versions).map(([version, hash]) => ({
        version,
        hash,
        url: urlOf(baseUrl, fw, `${name}@${version}.json`),
      }))
      files.set(
        `${fw}/${name}.versions.json`,
        `${JSON.stringify({ name, latest: entry.version, versions }, null, 2)}\n`,
      )
    }
  }
  return files
}

export function readLock(): Lock {
  return existsSync(LOCK_FILE) ? JSON.parse(readFileSync(LOCK_FILE, 'utf8')) : {}
}

// ---------------------------------------------------------------------------------------------
// CLI

function main() {
  const args = process.argv.slice(2)
  const at = args.indexOf('--base-url')
  const baseUrl = at === -1 ? DEFAULT_BASE_URL : args[at + 1]
  if (!baseUrl || !/^https?:\/\//.test(baseUrl)) {
    console.error('build-registry: --base-url takes an origin such as https://example.com')
    process.exit(1)
  }
  const check = args.includes('--check')
  const started = performance.now()
  const build = buildRegistry({ baseUrl })
  const { lock, errors, changes } = reconcileLock(build, readLock())
  if (errors.length > 0) {
    console.error(`build-registry: ${errors.length} item(s) changed without a new version:`)
    for (const error of errors) console.error(`  ${error}`)
    process.exit(1)
  }
  const output = new Map([...build.output, ...versionFiles(lock, baseUrl)])
  const count = Object.values(build.items).reduce((n, items) => n + Object.keys(items!).length, 0)

  if (check) {
    const again = buildRegistry({ baseUrl })
    const differs = [...again.output].filter(([path, json]) => build.output.get(path) !== json)
    if (differs.length > 0 || again.output.size !== build.output.size) {
      console.error(`build-registry: two builds differ in ${differs.map(([p]) => p).join(', ')}`)
      process.exit(1)
    }
    if (changes.length > 0) {
      console.error('build-registry: registry-lock.json is out of date; run build-registry:')
      for (const change of changes) console.error(`  ${change}`)
      process.exit(1)
    }
    console.log(
      `build-registry --check: ${count} items valid, deterministic, locked ` +
        `(${Math.round(performance.now() - started)} ms)`,
    )
    return
  }

  rmSync(OUT_DIR, { recursive: true, force: true })
  for (const [path, json] of [...output].toSorted(([a], [b]) => (a < b ? -1 : 1))) {
    const file = join(OUT_DIR, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, json)
  }
  if (changes.length > 0) writeFileSync(LOCK_FILE, `${JSON.stringify(lock, null, 2)}\n`)
  for (const change of changes) console.log(`  lock: ${change}`)
  console.log(
    `build-registry: ${count} items, ${output.size} files in dist/r ` +
      `(${Math.round(performance.now() - started)} ms)`,
  )
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main()
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (!message.startsWith('build-registry:')) throw error
    console.error(message)
    process.exit(1)
  }
}
