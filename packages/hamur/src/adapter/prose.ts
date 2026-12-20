import type { MdElement, MdNode, MdProps, MdRoot } from "../markdown/ast.ts"
import { textOf } from "../markdown/ast.ts"
import { isMarkdownComponent, isMarkdownNode, markdownNodes } from "../markdown/nodes.ts"
import { isProseKey, markdownView, proseKey, type MdViewElement } from "../markdown/view.ts"

/** The `style` object of a CSS declaration list for a library that takes one (React): camel-cased names, custom properties and their values kept as written. */
export function styleObject(css: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const declaration of css.split(";")) {
    const colon = declaration.indexOf(":")
    if (colon === -1) continue
    const name = declaration.slice(0, colon).trim()
    const value = declaration.slice(colon + 1).trim()
    if (name === "" || value === "") continue
    out[
      name.startsWith("--")
        ? name
        : name
            .toLowerCase()
            .replace(/^-ms-/, "ms-")
            .replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())
    ] = value
  }
  return out
}

const PROSE_NAME = /^Prose([A-Z][A-Za-z\d]*)$/

export interface MarkdownProseOptions {
  /** Tags whose element is dropped and whose children are kept. */
  drop?: ReadonlySet<string>
  /** Prop names a library spells differently from the attribute (`class` → `className`). */
  rename?: Record<string, string>
  /** Whether the renderer writes `html` nodes, as `markdownView`'s `html`: a `pre`'s `style` is given to `ProsePre` only then. */
  html?: boolean
  /** The form `ProsePre`'s `style` takes in the library, from the CSS text; the text itself without it. */
  style?: (css: string) => unknown
}

/**
 * Writes each element that has a `Prose<Tag>` in `components` as a component node of that component, with the
 * element's attributes as `markdownView` checks them as its props; a `pre` gets `code`, `language`, `filename` and `highlights` beside its own attributes (`class`, `style`, …).
 * The components come back keyed for the renderer; a value with no prose component and nothing to drop comes back as it is.
 */
export function markdownProse<Component>(
  value: MdNode | MdNode[] | { ast: MdRoot },
  components: Record<string, Component>,
  { drop = new Set(), rename = {}, html = false, style }: MarkdownProseOptions = {},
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
  return {
    value: transform(rootOf(value), tags, drop, new Map(Object.entries(rename)), html, style),
    components: mapped,
  }
}

function rootOf(value: MdNode | MdNode[] | { ast: MdRoot }): MdRoot {
  const nodes = markdownNodes(value)
  const [only] = nodes
  return nodes.length === 1 && typeof only !== "string" && only![0] === "root"
    ? (only as MdRoot)
    : ["root", {}, ...nodes]
}

/**
 * The document with its prose components. Which `template` is a slot is decided on the document as it was written: the direct child of a
 * component. Any other is its content, so one that loses the element around it fills no slot, and none replaces a checked attribute.
 */
function transform(
  root: MdRoot,
  tags: ReadonlySet<string>,
  drop: ReadonlySet<string>,
  rename: ReadonlyMap<string, string>,
  html: boolean,
  style: ((css: string) => unknown) | undefined,
): MdRoot {
  const within = (node: MdElement): MdNode[] => (node.slice(2) as MdNode[]).filter(isMarkdownNode)
  const visit = (node: MdNode, inPre: boolean): MdNode[] => {
    if (typeof node === "string") return [node]
    const [tag, props] = node
    const children = () => within(node).flatMap((child) => visit(child, inPre))
    if (drop.has(tag) || tag === "template" || isProseKey(tag)) return children()
    if (isMarkdownComponent(tag))
      return [
        [
          tag,
          props,
          ...within(node).flatMap((child): MdNode[] =>
            typeof child !== "string" && child[0] === "template" && typeof child[1].slot === "string"
              ? [["template", child[1], ...within(child).flatMap((inner) => visit(inner, inPre))]]
              : visit(child, inPre),
          ),
        ],
      ]
    if (tag === "pre") return [pre(props, within(node))]
    if (!tags.has(tag) || (inPre && tag === "code") || (tag === "li" && typeof props.checked === "boolean"))
      return [[tag, props, ...children()]]
    const [view] = markdownView([tag, props] as MdElement) as MdViewElement[]
    if (!view || !("tag" in view)) return [[tag, props, ...children()]]
    const attrs: MdProps = {}
    for (const [name, value] of Object.entries(view.attrs)) attrs[rename.get(name) ?? name] = value
    return [[proseKey(tag), attrs, ...children()]]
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
    const [view] = markdownView(["pre", props] as MdElement, { html }) as MdViewElement[]
    const own: MdProps = {}
    for (const [name, value] of Object.entries(view?.attrs ?? {}))
      own[rename.get(name) ?? name] = (name === "style" && style ? style(value as string) : value) as MdProps[string]
    own.code = children.map(textOf).join("")
    if (language) own.language = language
    if (typeof props.filename === "string") own.filename = props.filename
    if (Array.isArray(props.highlights)) own.highlights = props.highlights
    return [proseKey("pre"), own, ...kept]
  }
  return ["root", root[1], ...within(root).flatMap((child) => visit(child, false))]
}
