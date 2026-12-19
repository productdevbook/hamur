import { isMdElement } from "./nodes.ts"

/** The Markdown AST: compact, JSON-serialisable arrays. A string is text, never escaped. */
export type MdNode = string | MdElement
export type MdElement = [tag: string, props: MdProps, ...children: MdNode[]]
export type MdRoot = ["root", MdProps, ...MdNode[]]
export type MdProps = Record<string, MdValue>
/** A prop is JSON: a component's `:key` and YAML props may be lists and objects. */
type MdValue = string | number | boolean | null | MdValue[] | { [key: string]: MdValue }

export interface MdHeading {
  depth: number
  id: string
  text: string
}

const BLOCKS = new Set([
  "root",
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "blockquote",
  "ul",
  "ol",
  "li",
  "pre",
  "hr",
  "br",
  "html",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
])

export function headingDepth(node: MdNode): number | undefined {
  return typeof node !== "string" && /^h[1-6]$/.test(node[0]) ? Number(node[0][1]) : undefined
}

export function childrenOf(node: MdElement): MdNode[] {
  return node.slice(2) as MdNode[]
}

/** The text of a node and its descendants, with nothing between them; an `html` node with a `text` prop stands for that text. */
export function textOf(node: MdNode): string {
  if (typeof node === "string") return node
  if (!isMdElement(node)) return ""
  if (node[0] === "html" && typeof node[1].text === "string") return node[1].text
  return childrenOf(node).map(textOf).join("")
}

/** The text outside `pre` and `html`, one space between blocks. */
export function markdownText(node: MdNode): string {
  const parts: string[] = []
  const visit = (current: MdNode): void => {
    if (typeof current === "string") return void parts.push(current)
    if (!isMdElement(current)) return
    if (current[0] === "pre" || current[0] === "html") return void parts.push(" ")
    const block = BLOCKS.has(current[0])
    if (block) parts.push(" ")
    for (const child of childrenOf(current)) visit(child)
    if (block) parts.push(" ")
  }
  visit(node)
  return parts.join("").replace(/\s+/g, " ").trim()
}
