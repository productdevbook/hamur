import type { MdElement, MdNode } from "./ast.ts"

/** Every tag of bun-types' `markdown.ComponentOverrides`; each gets one marker function. */
export const MARKER_TAGS = [
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "p",
  "blockquote",
  "ul",
  "ol",
  "li",
  "pre",
  "hr",
  "html",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "em",
  "strong",
  "a",
  "img",
  "code",
  "del",
  "math",
  "u",
  "br",
] as const

/** The Markdown elements and the pre-pass's own `span` and `template`; any other tag is a component. */
export const MARKDOWN_TAGS: ReadonlySet<string> = new Set<string>([...MARKER_TAGS, "root", "span", "template"])

const COMPONENT = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/

/** Whether `tag` names a component: kebab case and no Markdown element, the only tags a renderer looks up in its components. */
export const isMarkdownComponent = (tag: string): boolean => COMPONENT.test(tag) && !MARKDOWN_TAGS.has(tag)

export const isMdElement = (value: unknown): value is MdElement =>
  Array.isArray(value) &&
  typeof value[0] === "string" &&
  typeof value[1] === "object" &&
  value[1] !== null &&
  !Array.isArray(value[1])

/** Whether `value` is a node of the Markdown AST: text, or `[tag, props, ...children]` with an object of props. A renderer writes nothing for another value. */
export const isMarkdownNode = (value: unknown): value is MdNode => typeof value === "string" || isMdElement(value)

/**
 * The nodes a renderer writes for `value`: a node itself, the `ast` of a document, or the nodes of a list. Nothing for any other value, an
 * element whose props are no object among them.
 */
export function markdownNodes(value: unknown): MdNode[] {
  if (isMarkdownNode(value)) return [value]
  if (Array.isArray(value))
    return typeof value[0] === "string" && value.length > 1 && !isMarkdownNode(value[1])
      ? []
      : value.filter(isMarkdownNode)
  const { ast } = (value ?? {}) as { ast?: unknown }
  return Array.isArray(ast) ? markdownNodes(ast) : []
}
