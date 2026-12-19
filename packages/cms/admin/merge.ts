import type { MdElement, MdNode, MdProps, MdRoot } from "hamur/markdown"
import { stringifyMarkdown, withoutHeadingLinks } from "hamur/markdown/internal"
import { isComponent } from "../src/body.ts"

/** The Markdown of a document, without the links the app's `markdown.headingLinks` put in the headings of a file. */
export const sourceOf = (document: MdRoot): string => stringifyMarkdown(withoutHeadingLinks(document))

/** The props Markdown has a syntax for, by element; a component and a `span` write every prop. */
const WRITTEN: Readonly<Record<string, readonly string[]>> = {
  a: ["href", "title"],
  img: ["src", "alt", "title"],
  pre: ["language", "filename", "meta", "highlights"],
  ol: ["start"],
  li: ["checked"],
  th: ["align"],
  td: ["align"],
}

const childrenOf = (node: MdElement) => node.slice(2) as MdNode[]
const tagOf = (node: MdNode) => (typeof node === "string" ? "" : node[0])

function add(places: Map<string, number[]>, key: string, place: number): void {
  const own = places.get(key)
  if (own) own.push(place)
  else places.set(key, [place])
}

/** For each node of `read` the stored one it was written from, with those before it that Markdown has no text for, such as an empty paragraph with an `id`. */
function written(stored: readonly MdNode[], read: readonly MdNode[]) {
  const textOf = (node: MdNode) => (typeof node === "string" ? node : sourceOf(["root", {}, node]))
  const keyOf = (node: MdNode, text: string) => `${tagOf(node)}\n${text}`
  const places = new Map<string, number[]>()
  for (const [index, node] of [...read.entries()].reverse()) add(places, keyOf(node, textOf(node)), index)
  const from: Array<{ node?: MdNode; before: MdNode[] }> = read.map(() => ({ before: [] }))
  let before: MdNode[] = []
  let next = 0
  for (const node of stored) {
    const text = textOf(node)
    if (text === "") {
      before.push(node)
      continue
    }
    const at = places.get(keyOf(node, text))
    while (at?.length && at.at(-1)! < next) at.pop()
    const index = at?.pop()
    if (index === undefined) continue
    from[index] = { node, before }
    before = []
    next = index + 1
  }
  return { from, end: before }
}

/** For each node of `next` the place in `read` it has: that of an equal node, else of one with the same tag right after the one before it. */
function places(read: readonly MdNode[], next: readonly MdNode[]): Array<{ at: number; isSame: boolean } | undefined> {
  const [before, after] = [read, next].map((nodes) => nodes.map((node) => JSON.stringify(node))) as [string[], string[]]
  const found: Array<{ at: number; isSame: boolean } | undefined> = next.map(() => undefined)
  let start = 0
  while (start < after.length && start < before.length && before[start] === after[start])
    found[start] = { at: start++, isSame: true }
  let end = 0
  while (end < Math.min(after.length, before.length) - start && before.at(-1 - end) === after.at(-1 - end)) {
    end++
    found[after.length - end] = { at: before.length - end, isSame: true }
  }
  const left = new Map<string, number[]>()
  for (let index = before.length - end - 1; index >= start; index--) add(left, before[index]!, index)
  const free = new Set([...left.values()].flat())
  for (let index = start; index < after.length - end; index++) {
    const at = left.get(after[index]!)?.pop()
    if (at === undefined) continue
    free.delete(at)
    found[index] = { at, isSame: true }
  }
  let last = start - 1
  for (let index = start; index < after.length - end; index++) {
    const at = last + 1
    if (!found[index] && free.has(at) && tagOf(read[at]!) === tagOf(next[index]!)) {
      free.delete(at)
      found[index] = { at, isSame: false }
    }
    last = found[index]?.at ?? last
  }
  return found
}

/** `next`, an element that was edited, with what Markdown does not write of the stored one it was. */
function mergedNode(stored: MdNode, read: MdNode, next: MdNode): MdNode {
  if (typeof stored === "string" || typeof read === "string" || typeof next === "string") return next
  const [tag, props] = next
  const isWhole = tag === "span" || isComponent(tag)
  const own: MdProps = Object.fromEntries(
    Object.entries(stored[1]).filter(([name]) => !isWhole && !WRITTEN[tag]?.includes(name)),
  )
  const children =
    tag === "pre" ? childrenOf(next) : mergedNodes(childrenOf(stored), childrenOf(read), childrenOf(next))
  return [tag, { ...own, ...props, ...("id" in own ? { id: own.id! } : {}) }, ...children]
}

function mergedNodes(stored: readonly MdNode[], read: readonly MdNode[], next: readonly MdNode[]): MdNode[] {
  if (!next.length) return []
  const { from, end } = written(stored, read)
  const found = places(read, next)
  const nodes = next.flatMap((node, index) => {
    const place = found[index]
    const was = place && from[place.at]!
    if (!was?.node) return [node]
    return [...was.before, place!.isSame ? was.node : mergedNode(was.node, read[place!.at]!, node)]
  })
  return [...nodes, ...end]
}

/**
 * `next`, the nodes of an edited source, with every node nobody edited as it is in `stored`, the document the source was written from:
 * `read` is that first source read back, so a node equal to one of it was not edited. Markdown reads some documents back in another form.
 */
export const mergedDocument = (stored: MdRoot, read: MdRoot, next: MdRoot): MdRoot => [
  "root",
  stored[1],
  ...mergedNodes(stored.slice(2) as MdNode[], read.slice(2) as MdNode[], next.slice(2) as MdNode[]),
]
