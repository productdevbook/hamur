import { parse, type SFCDescriptor } from "vue/compiler-sfc"

const ELEMENT = 1
const TEXT = 2
const COMMENT = 3
const ATTRIBUTE = 6
const DIRECTIVE = 7
const ONLY = /^\s*(["'`])only\1\s*$/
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
  value?: { content: string }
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

/** The local names under which a script imports `Island` from this adapter. */
function islandNames(script: string): Set<string> {
  const names = new Set<string>()
  for (const found of script.matchAll(/import\s*\{([^}]*)\}\s*from\s*["']@hamur\/adapter-vue["']/g)) {
    for (const part of found[1]!.split(",")) {
      const [imported, local = imported] = part
        .trim()
        .split(/\s+as\s+/)
        .map((name) => name.trim())
      if (imported === "Island" && local) names.add(local)
    }
  }
  return names
}

const isFallback = (node: Node): boolean =>
  node.type === ELEMENT &&
  node.tag === "template" &&
  (node.props ?? []).some((prop) => prop.type === DIRECTIVE && prop.name === "slot" && prop.arg?.content === "fallback")

const staticArg = (prop: Prop): string | undefined => (prop.arg?.isStatic ? prop.arg.content : undefined)

/** What `element`, an `Island`, says: the range of its `component` expression when it is an island that renders only in the browser. */
function onlyComponent(element: Node, source: string): Range | undefined {
  let component: Range | undefined
  let components = 0
  let ons = 0
  let only = false
  for (const prop of element.props ?? []) {
    if (prop.type === ATTRIBUTE) {
      if (prop.name === "on") {
        ons++
        only = prop.value?.content === "only"
      } else if (prop.name === "component") components++
      continue
    }
    if (prop.type !== DIRECTIVE) return undefined
    if (prop.name === "bind") {
      const arg = staticArg(prop)
      if (arg === undefined) return undefined
      if (arg === "on") {
        ons++
        only = prop.exp !== undefined && ONLY.test(prop.exp.content)
      } else if (arg === "component" && prop.exp) {
        components++
        const { start, end } = { start: prop.exp.loc.start.offset, end: prop.exp.loc.end.offset }
        if (source.slice(start, end) !== prop.exp.loc.source) return undefined
        component = { start, end }
      }
      continue
    }
    if (!PLAIN_DIRECTIVES.has(prop.name)) return undefined
  }
  if (!component || components !== 1 || ons !== 1 || !only) return undefined
  const children = (element.children ?? []).some(
    (child) =>
      !(child.type === COMMENT || (child.type === TEXT && (child.content ?? "").trim() === "") || isFallback(child)),
  )
  return children ? undefined : component
}

/**
 * The bindings of `bindings` that a Vue file uses only as `:component` of an `Island` imported from this adapter, with the
 * literal `on="only"` and no children besides the `fallback` slot, read from the template's AST. Any other occurrence of the
 * name, in a script, another expression, a comment or a string, or as a tag, keeps it out.
 */
export function vueIslandUses(source: string, file: string, bindings: readonly string[]): ReadonlySet<string> {
  const none = new Set<string>()
  let descriptor: SFCDescriptor
  try {
    const parsed = parse(source, { filename: file })
    if (parsed.errors.length) return none
    descriptor = parsed.descriptor
  } catch {
    return none
  }
  const root = descriptor.template?.ast as unknown as Node | undefined
  if (!root) return none
  const scripts = [descriptor.script, descriptor.scriptSetup].filter((block) => block !== null)
  const islands = new Set<string>()
  for (const script of scripts) for (const name of islandNames(script.content)) islands.add(name)
  if (!islands.size) return none
  const tags = new Set<string>()
  for (const name of islands) {
    tags.add(name)
    tags.add(capitalize(camelize(name)))
  }
  const allowed: Range[] = []
  const tagged = new Set<string>()
  const visit = (node: Node): void => {
    if (node.type === ELEMENT && node.tag !== undefined) {
      const resolved = [node.tag, camelize(node.tag), capitalize(camelize(node.tag))]
      for (const name of resolved) tagged.add(name)
      if (resolved.some((name) => tags.has(name))) {
        const range = onlyComponent(node, source)
        if (range) allowed.push(range)
      }
    }
    for (const child of node.children ?? []) visit(child)
  }
  visit(root)
  const imports: Range[] = []
  for (const script of scripts) {
    const base = script.loc.start.offset
    if (source.slice(base, base + script.content.length) !== script.content) return none
    for (const binding of bindings)
      for (const found of script.content.matchAll(
        new RegExp(`import\\s+${escape(binding)}\\s*(?=,|from\\b)[\\s\\S]*?from\\s*(["'])[^"']*\\1`, "g"),
      ))
        imports.push({ start: base + found.index, end: base + found.index + found[0].length })
  }
  const only = new Set<string>()
  for (const binding of bindings) {
    if (tagged.has(binding)) continue
    let used = false
    let kept = false
    for (const found of source.matchAll(new RegExp(`(?<![\\w$])${escape(binding)}(?![\\w$])`, "g"))) {
      const at = found.index
      if (imports.some(({ start, end }) => at >= start && at < end)) continue
      if (allowed.some(({ start, end }) => at >= start && at < end)) used = true
      else kept = true
    }
    if (used && !kept) only.add(binding)
  }
  return only
}
