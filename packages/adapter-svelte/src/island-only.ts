import type { IslandUses, KeptUse } from "hamur/adapter/build"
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

type Kept = Omit<KeptUse, "binding" | "offset">

interface Use {
  component: Range | undefined
  /** `undefined` when the `Island` renders in the browser alone. */
  kept: Kept | undefined
}

const isFallback = (node: MarkupNode): boolean => node.type === "SnippetBlock" && node.expression?.name === "fallback"
const insignificant = (node: MarkupNode): boolean =>
  node.type === "Comment" || (node.type === "Text" && (node.data ?? "").trim() === "") || isFallback(node)

/** What an `on` attribute's value is: `"only"`, `{"only"}` and `{'only'}` are only, another literal is other. */
function onOf(attribute: MarkupNode): "only" | "other" | "unread" {
  const { value } = attribute
  if (value === true) return "other"
  if (Array.isArray(value)) {
    if (value.every((part) => part.type === "Text"))
      return value.length === 1 && value[0]!.data === "only" ? "only" : "other"
    return "unread"
  }
  if (value?.type !== "ExpressionTag") return "unread"
  const expression = value.expression
  if (expression?.type === "Literal") return expression.value === "only" ? "only" : "other"
  return expression?.type === "ObjectExpression" ? "other" : "unread"
}

/** What `element`, an `Island`, says: its `component` expression, and why it keeps its island, if it does. */
function islandUse(element: MarkupNode, source: string): Use {
  let component: Range | undefined
  let components = 0
  let ons = 0
  let on: { text: string; value: "only" | "other" | "unread" } | undefined
  let spread = false
  for (const attribute of element.attributes ?? []) {
    if (attribute.type !== "Attribute") {
      spread = true
      continue
    }
    if (attribute.name === "on") {
      ons++
      on = { text: source.slice(attribute.start, attribute.end), value: onOf(attribute) }
    } else if (attribute.name === "component") {
      components++
      const { value } = attribute
      if (value && value !== true && !Array.isArray(value) && value.type === "ExpressionTag")
        component = { start: value.start + 1, end: value.end - 1 }
    }
  }
  if (components > 1 || ons > 1) spread = true
  const children = !(element.fragment?.nodes ?? []).every(insignificant)
  if (spread) return { component, kept: { kind: "spread" } }
  if (!on || on.value === "other" || children) return { component, kept: { kind: "renders" } }
  if (on.value === "unread") return { component, kept: { kind: "on", on: on.text } }
  return { component, kept: undefined }
}

/**
 * The bindings of `bindings` that a Svelte file uses only as `component={…}` of an `Island` imported from this adapter, with
 * the literal `on="only"` and no children besides the `fallback` snippet, read from the markup `svelte/compiler`'s `parse`
 * gives, and the occurrences that keep the others. A name counts where it is code: in a script, an expression or a tag; the
 * markup's text and a static attribute's value do not count.
 */
export function svelteIslandUses(source: string, file: string, bindings: readonly string[]): IslandUses {
  let root: { fragment: { nodes: MarkupNode[] }; instance: ScriptNode | null; module: ScriptNode | null }
  try {
    root = parse(source, { filename: file, modern: true }) as unknown as typeof root
  } catch {
    return { only: new Set(), kept: [] }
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
  const uses: Use[] = []
  const text: Range[] = []
  const seen = new Set<object>()
  const visit = (node: unknown): void => {
    if (typeof node !== "object" || node === null || seen.has(node)) return
    seen.add(node)
    if (Array.isArray(node)) return node.forEach(visit)
    const element = node as MarkupNode
    if (element.type === "Text") text.push(element)
    if (element.type === "Component" && element.name !== undefined && islands.has(element.name))
      uses.push(islandUse(element, source))
    for (const [key, value] of Object.entries(node)) if (key !== "metadata" && key !== "parent") visit(value)
  }
  visit(root.fragment)
  const skipped = [...imports, ...text]
  const kept: KeptUse[] = []
  for (const binding of bindings) {
    let used = false
    for (const found of source.matchAll(new RegExp(`(?<![\\w$])${escape(binding)}(?![\\w$])`, "g"))) {
      const offset = found.index
      if (skipped.some(({ start, end }) => offset >= start && offset < end)) continue
      used = true
      const holders = uses.filter(({ component }) => component && offset >= component.start && offset < component.end)
      if (holders.some((use) => use.kept === undefined)) continue
      kept.push({ binding, offset, ...(holders.at(-1)?.kept ?? { kind: "value" }) })
    }
    if (!used) kept.push({ binding, offset: 0, kind: "unused" })
  }
  const held = new Set(kept.map(({ binding }) => binding))
  return { only: new Set(bindings.filter((binding) => !held.has(binding))), kept }
}
