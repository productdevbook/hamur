import type { MdElement, MdNode, MdProps, MdRoot } from "../markdown/ast.ts"
import { textOf } from "../markdown/ast.ts"
import { markdownView, type MdViewElement } from "../markdown/view.ts"

const PROSE_NAME = /^Prose([A-Z][A-Za-z\d]*)$/

/** The key a prose component has in the `components` a renderer reads; a colon keeps it clear of every Markdown component name. */
const proseKey = (tag: string): string => `prose:${tag}`

export interface MarkdownProseOptions {
  /** Tags whose element is dropped and whose children are kept. */
  drop?: ReadonlySet<string>
  /** Prop names a library spells differently from the attribute (`class` → `className`). */
  rename?: Record<string, string>
}

/**
 * Writes each element that has a `Prose<Tag>` in `components` as a component node of that component, with the
 * element's attributes as `markdownView` checks them as its props; a `pre` gets `code`, `language`, `filename` and `highlights`.
 * The components come back keyed for the renderer; a value with no prose component and nothing to drop comes back as it is.
 */
export function markdownProse<Component>(
  value: MdNode | MdNode[] | { ast: MdRoot },
  components: Record<string, Component>,
  { drop = new Set(), rename = {} }: MarkdownProseOptions = {},
): { value: MdNode | MdNode[] | { ast: MdRoot }; components: Record<string, Component> } {
  const mapped: Record<string, Component> = Object.create(null)
  const tags = new Set<string>()
  for (const [name, component] of Object.entries(components)) {
    const match = PROSE_NAME.exec(name)
    if (!match) {
      mapped[name] = component
      continue
    }
    const tag = match[1]!.toLowerCase()
    tags.add(tag)
    mapped[proseKey(tag)] = component
  }
  if (tags.size === 0 && drop.size === 0) return { value, components }
  return { value: transform(rootOf(value), tags, drop, new Map(Object.entries(rename))), components: mapped }
}

const isElement = (node: MdNode | MdNode[]): node is MdElement =>
  Array.isArray(node) &&
  typeof node[0] === "string" &&
  typeof node[1] === "object" &&
  node[1] !== null &&
  !Array.isArray(node[1])

function rootOf(value: MdNode | MdNode[] | { ast: MdRoot }): MdRoot {
  if (typeof value === "object" && !Array.isArray(value)) return value.ast
  if (typeof value === "string") return ["root", {}, value]
  if (isElement(value)) return value[0] === "root" ? (value as MdRoot) : ["root", {}, value]
  return ["root", {}, ...(value as MdNode[])]
}

/** An element has no slots: a `template` in one is its children, as a prop of the prose component by its name would replace a checked attribute. */
const withoutSlots = (nodes: MdNode[]): MdNode[] =>
  nodes.flatMap((node) => (typeof node !== "string" && node[0] === "template" ? (node.slice(2) as MdNode[]) : [node]))

function transform(
  root: MdRoot,
  tags: ReadonlySet<string>,
  drop: ReadonlySet<string>,
  rename: ReadonlyMap<string, string>,
): MdRoot {
  const visit = (node: MdNode, inPre: boolean): MdNode[] => {
    if (typeof node === "string") return [node]
    const [tag, props] = node
    const children = node.slice(2) as MdNode[]
    if (drop.has(tag)) return children.flatMap((child) => visit(child, inPre))
    if (tag === "pre") return [pre(props, children)]
    const kept = children.flatMap((child) => visit(child, inPre))
    if (!tags.has(tag) || (inPre && tag === "code") || (tag === "li" && typeof props.checked === "boolean"))
      return [[tag, props, ...kept]]
    const [view] = markdownView([tag, props] as MdElement) as MdViewElement[]
    if (!view || !("tag" in view)) return [[tag, props, ...kept]]
    const attrs: MdProps = {}
    for (const [name, value] of Object.entries(view.attrs)) attrs[rename.get(name) ?? name] = value
    return [[proseKey(tag), attrs, ...withoutSlots(kept)]]
  }
  const pre = (props: MdProps, children: MdNode[]): MdElement => {
    const language = typeof props.language === "string" && props.language !== "" ? props.language : undefined
    const kept = children.flatMap((child) =>
      visit(
        language && typeof child !== "string" && child[0] === "code"
          ? (["code", { class: `language-${language}`, ...child[1] }, ...child.slice(2)] as MdElement)
          : child,
        true,
      ),
    )
    if (!tags.has("pre")) return ["pre", props, ...kept]
    const own: MdProps = { code: children.map(textOf).join("") }
    if (language) own.language = language
    if (typeof props.filename === "string") own.filename = props.filename
    if (Array.isArray(props.highlights)) own.highlights = props.highlights
    return [proseKey("pre"), own, ...withoutSlots(kept)]
  }
  return ["root", root[1], ...root.slice(2).flatMap((child) => visit(child as MdNode, false))]
}
