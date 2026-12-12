import { parse } from "svelte/compiler"

const ADAPTER = "@hamur/adapter-svelte"
const escape = (text: string) => text.replace(/[\\^$.*+?()[\]{}|/-]/g, "\\$&")

interface Range {
  start: number
  end: number
}

interface MarkupNode extends Range {
  type?: string
  name?: string
  data?: string
  attributes?: MarkupNode[]
  fragment?: { nodes: MarkupNode[] }
  expression?: { type?: string; name?: string; value?: unknown; start: number; end: number }
  value?: true | MarkupNode | MarkupNode[]
}

interface ScriptNode {
  content: { body: ProgramNode[] }
}

interface ProgramNode extends Range {
  type: string
  importKind?: string
  source?: { value?: unknown }
  specifiers?: Array<
    Range & { type: string; importKind?: string; imported?: { name?: string }; local: { name: string } }
  >
}

const isFallback = (node: MarkupNode): boolean => node.type === "SnippetBlock" && node.expression?.name === "fallback"
const insignificant = (node: MarkupNode): boolean =>
  node.type === "Comment" || (node.type === "Text" && (node.data ?? "").trim() === "") || isFallback(node)

/** The literal text an attribute's value is: `"only"`, `{"only"}`, `{'only'}`. */
function literalOf(attribute: MarkupNode): string | undefined {
  const { value } = attribute
  if (Array.isArray(value)) return value.length === 1 && value[0]!.type === "Text" ? value[0]!.data : undefined
  if (value && value !== true && value.type === "ExpressionTag" && value.expression?.type === "Literal") {
    const literal = value.expression.value
    return typeof literal === "string" ? literal : undefined
  }
  return undefined
}

/** What `element`, an `Island`, says: the range of its `component` expression when it is an island that renders only in the browser. */
function onlyComponent(element: MarkupNode): Range | undefined {
  let component: Range | undefined
  let components = 0
  let ons = 0
  let only = false
  for (const attribute of element.attributes ?? []) {
    if (attribute.type !== "Attribute") return undefined
    if (attribute.name === "on") {
      ons++
      only = literalOf(attribute) === "only"
    } else if (attribute.name === "component") {
      components++
      const { value } = attribute
      if (value && value !== true && !Array.isArray(value) && value.type === "ExpressionTag")
        component = { start: value.start + 1, end: value.end - 1 }
    }
  }
  if (!component || components !== 1 || ons !== 1 || !only) return undefined
  return (element.fragment?.nodes ?? []).every(insignificant) ? component : undefined
}

/**
 * The bindings of `bindings` that a Svelte file uses only as `component={…}` of an `Island` imported from this adapter, with
 * the literal `on="only"` and no children besides the `fallback` snippet, read from the markup `svelte/compiler`'s `parse`
 * gives. Any other occurrence of the name, in a script, another expression, a comment or a string, keeps it out.
 */
export function svelteIslandUses(source: string, file: string, bindings: readonly string[]): ReadonlySet<string> {
  const none = new Set<string>()
  let root: { fragment: { nodes: MarkupNode[] }; instance: ScriptNode | null; module: ScriptNode | null }
  try {
    root = parse(source, { filename: file, modern: true }) as unknown as typeof root
  } catch {
    return none
  }
  const islands = new Set<string>()
  const imports: Range[] = []
  for (const script of [root.instance, root.module]) {
    for (const statement of script?.content.body ?? []) {
      if (statement.type !== "ImportDeclaration" || statement.importKind === "type") continue
      for (const specifier of statement.specifiers ?? []) {
        if (specifier.importKind === "type") continue
        if (
          statement.source?.value === ADAPTER &&
          specifier.type === "ImportSpecifier" &&
          specifier.imported?.name === "Island"
        )
          islands.add(specifier.local.name)
        else if (specifier.type === "ImportDefaultSpecifier" && bindings.includes(specifier.local.name))
          imports.push({ start: statement.start, end: statement.end })
      }
    }
  }
  if (!islands.size) return none
  const allowed: Range[] = []
  const seen = new Set<object>()
  const visit = (node: unknown): void => {
    if (typeof node !== "object" || node === null || seen.has(node)) return
    seen.add(node)
    if (Array.isArray(node)) return node.forEach(visit)
    const element = node as MarkupNode
    if (element.type === "Component" && element.name !== undefined && islands.has(element.name)) {
      const range = onlyComponent(element)
      if (range) allowed.push(range)
    }
    for (const [key, value] of Object.entries(node)) if (key !== "metadata" && key !== "parent") visit(value)
  }
  visit(root.fragment)
  const only = new Set<string>()
  for (const binding of bindings) {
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
