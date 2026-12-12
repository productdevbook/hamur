import type { IslandUses, KeptUse } from "hamur/adapter/build"
import { babelParse, parse, type SFCDescriptor, type SFCScriptBlock } from "vue/compiler-sfc"

const ADAPTER = "@hamur/adapter-vue"
const ELEMENT = 1
const TEXT = 2
const COMMENT = 3
const ATTRIBUTE = 6
const DIRECTIVE = 7
const ONLY = /^\s*(["'`])only\1\s*$/
const LITERAL = /^\s*(?:(["'`])[^"'`$]*\1|\{[\s\S]*\})\s*$/
const PLAIN_DIRECTIVES = new Set(["if", "else-if", "else", "for", "show", "on"])
const escape = (text: string) => text.replace(/[\\^$.*+?()[\]{}|/-]/g, "\\$&")
const camelize = (text: string) => text.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

interface Located {
  loc: { start: { offset: number }; end: { offset: number }; source: string }
}

interface Expression extends Located {
  content: string
  isStatic: boolean
}

interface Prop extends Located {
  type: number
  name: string
  arg?: Expression
  exp?: Expression
  value?: Partial<Located> & { content: string }
}

interface Node extends Partial<Located> {
  type: number
  tag?: string
  props?: Prop[]
  children?: Node[]
  content?: string
}

interface Range {
  start: number
  end: number
}

type Kept = Omit<KeptUse, "binding" | "offset">

interface Use {
  component: Range | undefined
  /** `undefined` when the `Island` renders in the browser alone. */
  kept: Kept | undefined
}

/**
 * The local names under which `script` imports `Island` from this adapter, and the ranges in the file of the import
 * statements of `bindings`, read from the script's AST; `undefined` when it does not parse.
 */
function scriptImports(
  script: SFCScriptBlock,
  bindings: readonly string[],
): { islands: string[]; ranges: Range[] } | undefined {
  const lang = script.lang ?? "js"
  const plugins = [
    ...(lang === "ts" || lang === "tsx" ? (["typescript"] as const) : []),
    ...(lang === "tsx" || lang === "jsx" ? (["jsx"] as const) : []),
  ]
  const program = (() => {
    try {
      return babelParse(script.content, { sourceType: "module", plugins }).program
    } catch {
      return undefined
    }
  })()
  if (!program) return undefined
  const base = script.loc.start.offset
  const islands: string[] = []
  const ranges: Range[] = []
  for (const statement of program.body) {
    if (statement.type !== "ImportDeclaration" || statement.importKind === "type") continue
    for (const specifier of statement.specifiers) {
      if (specifier.type === "ImportSpecifier") {
        if (specifier.importKind === "type" || statement.source.value !== ADAPTER) continue
        const imported = specifier.imported.type === "Identifier" ? specifier.imported.name : specifier.imported.value
        if (imported === "Island") islands.push(specifier.local.name)
      } else if (specifier.type === "ImportDefaultSpecifier" && bindings.includes(specifier.local.name))
        ranges.push({ start: base + statement.start!, end: base + statement.end! })
    }
  }
  return { islands, ranges }
}

const isFallback = (node: Node): boolean =>
  node.type === ELEMENT &&
  node.tag === "template" &&
  (node.props ?? []).some((prop) => prop.type === DIRECTIVE && prop.name === "slot" && prop.arg?.content === "fallback")

const staticArg = (prop: Prop): string | undefined => (prop.arg?.isStatic ? prop.arg.content : undefined)

/** The range of `node` in `source`, when the parser's offsets point at its text. */
function rangeOf(node: Partial<Located> | undefined, source: string): Range | undefined {
  if (!node?.loc) return undefined
  const { start, end } = { start: node.loc.start.offset, end: node.loc.end.offset }
  return source.slice(start, end) === node.loc.source ? { start, end } : undefined
}

/** What `element`, an `Island`, says: its `component` expression, and why it keeps its island, if it does. */
function islandUse(element: Node, source: string): Use {
  let component: Range | undefined
  let components = 0
  let ons = 0
  let on: { text: string; value: "only" | "other" | "unread" } | undefined
  let spread = false
  for (const prop of element.props ?? []) {
    if (prop.type === ATTRIBUTE) {
      if (prop.name === "on") {
        ons++
        on = { text: prop.loc.source, value: prop.value?.content === "only" ? "only" : "other" }
      } else if (prop.name === "component") components++
      continue
    }
    if (prop.type !== DIRECTIVE) {
      spread = true
      continue
    }
    if (prop.name === "bind") {
      const arg = staticArg(prop)
      if (arg === undefined) {
        spread = true
        continue
      }
      if (arg === "on") {
        ons++
        const text = prop.exp?.content ?? ""
        on = { text: prop.loc.source, value: ONLY.test(text) ? "only" : LITERAL.test(text) ? "other" : "unread" }
      } else if (arg === "component") {
        components++
        component = rangeOf(prop.exp, source)
      }
      continue
    }
    if (!PLAIN_DIRECTIVES.has(prop.name)) spread = true
  }
  if (components > 1 || ons > 1) spread = true
  const children = (element.children ?? []).some(
    (child) =>
      !(child.type === COMMENT || (child.type === TEXT && (child.content ?? "").trim() === "") || isFallback(child)),
  )
  if (spread) return { component, kept: { kind: "spread" } }
  if (!on || on.value === "other" || children) return { component, kept: { kind: "renders" } }
  if (on.value === "unread") return { component, kept: { kind: "on", on: on.text } }
  return { component, kept: undefined }
}

/**
 * The bindings of `bindings` that a Vue file uses only as `:component` of an `Island` imported from this adapter, with the
 * literal `on="only"` and no children besides the `fallback` slot, read from the template's AST, and the occurrences that
 * keep the others. A name counts where it is code: in a script, an expression, a directive or a tag; the template's text and
 * a static attribute's value do not count.
 */
export function vueIslandUses(source: string, file: string, bindings: readonly string[]): IslandUses {
  const none: IslandUses = { only: new Set(), kept: [] }
  let descriptor: SFCDescriptor
  try {
    const parsed = parse(source, { filename: file })
    if (parsed.errors.length) return none
    descriptor = parsed.descriptor
  } catch {
    return none
  }
  const scripts = [descriptor.script, descriptor.scriptSetup].filter((block) => block !== null)
  const islands = new Set<string>()
  const imports: Range[] = []
  for (const script of scripts) {
    const base = script.loc.start.offset
    if (source.slice(base, base + script.content.length) !== script.content) return none
    const read = scriptImports(script, bindings)
    if (!read) return none
    for (const name of read.islands) islands.add(name)
    imports.push(...read.ranges)
  }
  const tags = new Set<string>()
  for (const name of islands) {
    tags.add(name)
    tags.add(capitalize(camelize(name)))
  }
  const uses: Use[] = []
  const text: Range[] = []
  const tagged = new Map<string, number>()
  const visit = (node: Node): void => {
    if (node.type === TEXT) {
      const range = rangeOf(node, source)
      if (range) text.push(range)
    }
    if (node.type === ELEMENT && node.tag !== undefined) {
      const resolved = [node.tag, camelize(node.tag), capitalize(camelize(node.tag))]
      for (const name of resolved) if (!tagged.has(name)) tagged.set(name, node.loc?.start.offset ?? 0)
      for (const prop of node.props ?? []) {
        const range = prop.type === ATTRIBUTE ? rangeOf(prop.value, source) : undefined
        if (range) text.push(range)
      }
      if (resolved.some((name) => tags.has(name))) uses.push(islandUse(node, source))
    }
    for (const child of node.children ?? []) visit(child)
  }
  const root = descriptor.template?.ast as unknown as Node | undefined
  if (root) visit(root)
  const skipped = [...imports, ...text]
  const kept: KeptUse[] = []
  for (const binding of bindings) {
    let seen = false
    if (tagged.has(binding)) {
      seen = true
      kept.push({ binding, offset: tagged.get(binding)!, kind: "value" })
    }
    for (const found of source.matchAll(new RegExp(`(?<![\\w$])${escape(binding)}(?![\\w$])`, "g"))) {
      const offset = found.index
      if (skipped.some(({ start, end }) => offset >= start && offset < end)) continue
      seen = true
      const holders = uses.filter(({ component }) => component && offset >= component.start && offset < component.end)
      if (holders.some((use) => use.kept === undefined)) continue
      kept.push({ binding, offset, ...(holders.at(-1)?.kept ?? { kind: "value" }) })
    }
    if (!seen) kept.push({ binding, offset: 0, kind: "unused" })
  }
  const held = new Set(kept.map(({ binding }) => binding))
  return { only: new Set(bindings.filter((binding) => !held.has(binding))), kept }
}
