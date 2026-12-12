import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, resolve } from "node:path"
import type * as Compiler from "@angular/compiler"
import type { IslandUses, KeptUse } from "hamur/adapter/build"
import type ts from "typescript"

const ADAPTER = "@hamur/adapter-angular"
const CORE = "@angular/core"
const TAG = "hamur-island"
const ONLY = /^\s*(["'`])only\1\s*$/
const LITERAL = /^\s*(?:(["'`])[^"'`$]*\1|\{[\s\S]*\})\s*$/
const escape = (text: string) => text.replace(/[\\^$.*+?()[\]{}|/-]/g, "\\$&")
const identifier = (name: string) => new RegExp(`(?<![\\w$])${escape(name)}(?![\\w$])`, "g")

interface Readers {
  ts: typeof ts
  compiler: typeof Compiler
}

interface Range {
  start: number
  end: number
}

type Kept = Omit<KeptUse, "binding" | "offset">

interface Use {
  component: Range | undefined
  /** `undefined` when the `hamur-island` renders in the browser alone. */
  kept: Kept | undefined
}

interface Template {
  /** The text the template is read from: the whole file for an inline template, whose offsets are the file's. */
  text: string
  /** The file offset a use found anywhere in an external template is reported at. */
  at: number | undefined
  /** The part of the file the class scan leaves out: an inline template. */
  inline: Range | undefined
  uses: Use[]
  statics: Range[]
}

const load = createRequire(import.meta.url)
const readers = new Map<string, Readers | undefined>()

/** The app's own `@angular/compiler` and the `typescript` the Angular compiler runs on, loaded once, only when a file is read. */
function readersOf(file: string): Readers | undefined {
  const from = dirname(resolve(file))
  if (readers.has(from)) return readers.get(from)
  let found: Readers | undefined
  try {
    const cli = dirname(Bun.resolveSync("@angular/compiler-cli/package.json", from))
    const compiler = Bun.resolveSync("@angular/compiler", from)
    let typescript: string
    try {
      typescript = Bun.resolveSync("typescript", cli)
    } catch {
      typescript = Bun.resolveSync("typescript", from)
    }
    found = { ts: load(typescript) as typeof ts, compiler: load(compiler) as typeof Compiler }
  } catch {}
  readers.set(from, found)
  return found
}

const spanOf = (span: { start: { offset: number }; end: { offset: number } }): Range => ({
  start: span.start.offset,
  end: span.end.offset,
})

/** What an `on` attribute's text says: `only`, another literal, or a value the build cannot read. */
const onOf = (text: string): "only" | "other" | "unread" =>
  ONLY.test(text) ? "only" : LITERAL.test(text) ? "other" : "unread"

/** What `element`, a `hamur-island`, says: its `[component]` expression, and why it keeps its island, if it does. */
function islandUse(compiler: typeof Compiler, element: Compiler.TmplAstElement, text: string): Use {
  const { BindingType } = compiler
  let component: Range | undefined
  let components = 0
  let ons = 0
  let on: { text: string; value: "only" | "other" | "unread" } | undefined
  let spread = false
  for (const attribute of element.attributes) {
    if (attribute.name === "component") spread = true
    else if (attribute.name === "on") {
      ons++
      on = {
        text: text.slice(attribute.sourceSpan.start.offset, attribute.sourceSpan.end.offset),
        value: attribute.value === "only" ? "only" : "other",
      }
    }
  }
  for (const input of element.inputs) {
    if (input.name !== "component" && input.name !== "on") continue
    const written = input.valueSpan ? text.slice(input.valueSpan.start.offset, input.valueSpan.end.offset) : ""
    if (input.type !== BindingType.Property) spread = true
    else if (input.name === "on") {
      ons++
      on = { text: text.slice(input.sourceSpan.start.offset, input.sourceSpan.end.offset), value: onOf(written) }
    } else {
      components++
      if (input.valueSpan) component = spanOf(input.valueSpan)
    }
  }
  if (components > 1 || ons > 1) spread = true
  if (spread) return { component, kept: { kind: "spread" } }
  if (!on || on.value === "other" || element.children.length) return { component, kept: { kind: "renders" } }
  if (on.value === "unread") return { component, kept: { kind: "on", on: on.text } }
  return { component, kept: undefined }
}

/** The `hamur-island` elements of `nodes` and the static text a name in it does not use. */
function walk(
  compiler: typeof Compiler,
  nodes: Compiler.TmplAstNode[],
  text: string,
): { uses: Use[]; statics: Range[] } {
  const uses: Use[] = []
  const statics: Range[] = []
  class Walker extends compiler.TmplAstRecursiveVisitor {
    override visitElement(element: Compiler.TmplAstElement): void {
      if (element.name === TAG) uses.push(islandUse(compiler, element, text))
      for (const attribute of element.attributes) if (attribute.valueSpan) statics.push(spanOf(attribute.valueSpan))
      super.visitElement(element)
    }
    override visitText(node: Compiler.TmplAstText): void {
      statics.push(spanOf(node.sourceSpan))
    }
  }
  compiler.tmplAstVisitAll(new Walker(), nodes)
  return { uses, statics }
}

/**
 * Where the class reads or names the field `declaration`: an identifier or a string element access of its name, and a
 * `host` binding that uses it. A string that is not one of those, such as a `templateUrl`, is not a use.
 */
function classUses(
  ts: Readers["ts"],
  sourceFile: ts.SourceFile,
  cls: ts.ClassLikeDeclaration,
  declaration: ts.Identifier,
): number[] {
  const name = declaration.text
  const pattern = identifier(name)
  const found: number[] = []
  const strings = (node: ts.Node): void => {
    if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && node.text.search(pattern) !== -1)
      found.push(node.getStart(sourceFile))
    ts.forEachChild(node, strings)
  }
  const visit = (node: ts.Node): void => {
    if (ts.isIdentifier(node) && node.text === name && node !== declaration) found.push(node.getStart(sourceFile))
    else if (
      ts.isElementAccessExpression(node) &&
      (ts.isStringLiteral(node.argumentExpression) || ts.isNoSubstitutionTemplateLiteral(node.argumentExpression)) &&
      node.argumentExpression.text === name
    )
      found.push(node.argumentExpression.getStart(sourceFile))
    else if (
      ts.isPropertyAssignment(node) &&
      (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) &&
      node.name.text === "host"
    )
      strings(node.initializer)
    ts.forEachChild(node, visit)
  }
  visit(cls)
  return found
}

/**
 * The template of `cls`, read as the Angular program reads it, when `cls` is a `@Component` that imports the adapter's
 * `Island` and gives its template as a string literal or a `templateUrl` that holds a file; `undefined` otherwise.
 */
function templateOf(
  { ts, compiler }: Readers,
  sourceFile: ts.SourceFile,
  file: string,
  cls: ts.ClassLikeDeclaration,
  components: ReadonlySet<string>,
  islands: ReadonlySet<string>,
): Template | undefined {
  const decorator = (ts.canHaveDecorators(cls) ? (ts.getDecorators(cls) ?? []) : []).find(
    ({ expression }) =>
      ts.isCallExpression(expression) &&
      ts.isIdentifier(expression.expression) &&
      components.has(expression.expression.text),
  )
  const call = decorator?.expression
  const metadata = call && ts.isCallExpression(call) ? call.arguments[0] : undefined
  if (!metadata || !ts.isObjectLiteralExpression(metadata)) return undefined
  const properties = new Map<string, ts.Expression>()
  for (const property of metadata.properties) {
    if (!ts.isPropertyAssignment(property) || !(ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)))
      return undefined
    properties.set(property.name.text, property.initializer)
  }
  const imports = properties.get("imports")
  if (!imports || !ts.isArrayLiteralExpression(imports)) return undefined
  if (!imports.elements.some((element) => ts.isIdentifier(element) && islands.has(element.text))) return undefined
  const inline = properties.get("template")
  const url = properties.get("templateUrl")
  const source = sourceFile.text
  if (inline && !url && (ts.isStringLiteral(inline) || ts.isNoSubstitutionTemplateLiteral(inline))) {
    const start = inline.getStart(sourceFile) + 1
    const end = inline.end - 1
    const position = sourceFile.getLineAndCharacterOfPosition(start)
    const parsed = compiler.parseTemplate(source, file, {
      range: { startPos: start, startLine: position.line, startCol: position.character, endPos: end },
      escapedString: true,
    })
    if (parsed.errors?.length) return undefined
    return { text: source, at: undefined, inline: { start, end }, ...walk(compiler, parsed.nodes, source) }
  }
  if (url && !inline && ts.isStringLiteral(url)) {
    const path = resolve(dirname(resolve(file)), url.text)
    let text: string
    try {
      text = readFileSync(path, "utf8")
    } catch {
      return undefined
    }
    const parsed = compiler.parseTemplate(text, path)
    if (parsed.errors?.length) return undefined
    return { text, at: url.getStart(sourceFile), inline: undefined, ...walk(compiler, parsed.nodes, text) }
  }
  return undefined
}

/**
 * The bindings of `bindings` that an Angular file uses only through a class field of a `@Component` (`readonly x = X`)
 * whose every use in the component's template, inline or `templateUrl`, is `[component]="x"` of a `hamur-island` with the
 * literal `on="only"` and no children, read from the TypeScript AST of the file and the template AST of `@angular/compiler`,
 * and the occurrences that keep the others. A name counts wherever it is written, in a comment or a string too, but in the
 * import statement and, in a template, in text and in a static attribute's value.
 */
export function angularIslandUses(source: string, file: string, bindings: readonly string[]): IslandUses {
  const none: IslandUses = { only: new Set(), kept: [] }
  const libraries = readersOf(file)
  if (!libraries) return none
  const { ts } = libraries
  const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  if ((sourceFile as { parseDiagnostics?: readonly unknown[] }).parseDiagnostics?.length) return none
  const components = new Set<string>()
  const islands = new Set<string>()
  const imports: Range[] = []
  for (const statement of sourceFile.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue
    const clause = statement.importClause
    if (!clause || clause.phaseModifier !== undefined) continue
    if (clause.name && bindings.includes(clause.name.text))
      imports.push({ start: statement.getStart(sourceFile), end: statement.end })
    const named = clause.namedBindings
    if (!named || !ts.isNamedImports(named)) continue
    for (const specifier of named.elements) {
      if (specifier.isTypeOnly) continue
      const imported = (specifier.propertyName ?? specifier.name).text
      if (statement.moduleSpecifier.text === CORE && imported === "Component") components.add(specifier.name.text)
      else if (statement.moduleSpecifier.text === ADAPTER && imported === "Island") islands.add(specifier.name.text)
    }
  }
  const fields: Array<{ name: ts.Identifier; initializer: ts.Identifier; cls: ts.ClassLikeDeclaration }> = []
  const classes: ts.ClassLikeDeclaration[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isClassLike(node)) classes.push(node)
    if (
      ts.isPropertyDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      ts.isIdentifier(node.initializer) &&
      bindings.includes(node.initializer.text) &&
      !(ts.canHaveDecorators(node) && ts.getDecorators(node)?.length) &&
      !node.modifiers?.some(({ kind }) =>
        [ts.SyntaxKind.StaticKeyword, ts.SyntaxKind.DeclareKeyword, ts.SyntaxKind.AccessorKeyword].includes(kind),
      )
    )
      fields.push({ name: node.name, initializer: node.initializer, cls: node.parent })
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  const templates = new Map<ts.ClassLikeDeclaration, Template | undefined>()
  const templateFor = (cls: ts.ClassLikeDeclaration): Template | undefined => {
    if (!templates.has(cls)) templates.set(cls, templateOf(libraries, sourceFile, file, cls, components, islands))
    return templates.get(cls)
  }
  const skipped = [...imports]
  for (const cls of classes) {
    const template = templateFor(cls)
    if (template?.inline) skipped.push(...template.statics)
  }
  const kept: KeptUse[] = []
  for (const binding of bindings) {
    const found = [...source.matchAll(identifier(binding))]
      .map(({ index }) => index)
      .filter((offset) => !skipped.some(({ start, end }) => offset >= start && offset < end))
    if (!found.length) {
      kept.push({ binding, offset: 0, kind: "unused" })
      continue
    }
    const field = fields.find(({ initializer }) => initializer.text === binding)
    for (const offset of found)
      if (!field || offset !== field.initializer.getStart(sourceFile)) kept.push({ binding, offset, kind: "value" })
    if (kept.some((use) => use.binding === binding)) continue
    const declaration = field!.initializer.getStart(sourceFile)
    const template = templateFor(field!.cls)
    if (!template) {
      kept.push({ binding, offset: declaration, kind: "value" })
      continue
    }
    const before = kept.length
    const name = field!.name.text
    const inClass = classUses(ts, sourceFile, field!.cls, field!.name)
    for (const offset of inClass) kept.push({ binding, offset, kind: "value" })
    let only = 0
    for (const found of template.text
      .slice(template.inline?.start ?? 0, template.inline?.end)
      .matchAll(identifier(name))) {
      const offset = found.index + (template.inline?.start ?? 0)
      if (template.statics.some(({ start, end }) => offset >= start && offset < end)) continue
      const holder = template.uses.find(
        ({ component }) => component && offset >= component.start && offset < component.end,
      )
      const exact =
        holder?.component && template.text.slice(holder.component.start, holder.component.end).trim() === name
      if (holder && exact && holder.kept === undefined) {
        only++
        continue
      }
      kept.push({
        binding,
        offset: template.at ?? offset,
        ...(holder && exact ? holder.kept! : { kind: "value" as const }),
      })
    }
    if (kept.length === before && only === 0) kept.push({ binding, offset: declaration, kind: "unused" })
  }
  const held = new Set(kept.map(({ binding }) => binding))
  return { only: new Set(bindings.filter((binding) => !held.has(binding))), kept }
}

interface Import {
  specifier: string
  start: number
  end: number
  typeOnly: boolean
}

/** The static imports of `text`, in order, each with the range of its specifier's literal. */
function staticImports(ts: Readers["ts"], text: string): Import[] {
  const file = ts.createSourceFile("module.ts", text, ts.ScriptTarget.Latest, false, ts.ScriptKind.TS)
  return file.statements.flatMap((statement) =>
    ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)
      ? [
          {
            specifier: statement.moduleSpecifier.text,
            start: statement.moduleSpecifier.getStart(file),
            end: statement.moduleSpecifier.end,
            typeOnly: statement.importClause?.phaseModifier !== undefined,
          },
        ]
      : [],
  )
}

/**
 * `emitted`, the compiled `original`, with the import specifiers that `edited` (`original` after an earlier step) changed
 * changed the same way. A specifier that the edit changed in one import and kept in another is left as it was.
 */
export function carrySpecifiers(ts: Readers["ts"], original: string, edited: string, emitted: string): string {
  if (original === edited) return emitted
  const before = staticImports(ts, original)
  const after = staticImports(ts, edited)
  if (before.length !== after.length) return emitted
  const renamed = new Map<string, string | null>()
  before.forEach(({ specifier, typeOnly }, index) => {
    if (typeOnly) return
    const next = after[index]!.specifier
    const seen = renamed.get(specifier)
    renamed.set(specifier, seen === undefined || seen === next ? next : null)
  })
  let result = emitted
  for (const { specifier, start, end } of staticImports(ts, emitted).reverse()) {
    const next = renamed.get(specifier)
    if (typeof next === "string" && next !== specifier)
      result = `${result.slice(0, start)}${JSON.stringify(next)}${result.slice(end)}`
  }
  return result
}
