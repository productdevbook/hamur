import type { MdElement, MdNode, MdProps, MdRoot } from "hamur/markdown"
import { stringifyMarkdown, withoutHeadingLinks } from "hamur/markdown/internal"
import { isComponent } from "../src/body.ts"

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

const INLINE = new Set(["em", "strong", "del", "a", "img", "code", "br", "span"])
const EMPHASIS = new Set(["em", "strong", "del"])
const ONE_LINE = new Set(["p", "h1", "h2", "h3", "h4", "h5", "h6", "th", "td"])

/**
 * `nodes` as Markdown can write them: an emphasis does not close after a space, so the spaces at its edges stand beside it, and a break at
 * the end of a text, which would be a backslash there, is left out.
 */
function written(nodes: readonly MdNode[]): MdNode[] {
  return nodes.flatMap((node) => {
    if (typeof node === "string" || node[0] === "pre" || node[0] === "code") return [node]
    const [tag, props] = node
    const children = written(childrenOf(node))
    if (ONE_LINE.has(tag)) while (tagOf(children.at(-1) ?? "") === "br") children.pop()
    if (!EMPHASIS.has(tag)) return [[tag, props, ...children]]
    const [first, last] = [children[0], children.at(-1)]
    const lead = typeof first === "string" ? first.slice(0, first.length - first.trimStart().length) : ""
    if (lead) children[0] = (first as string).slice(lead.length)
    const end = children.at(-1)
    const tail = typeof last === "string" && typeof end === "string" ? end.slice(end.trimEnd().length) : ""
    if (tail) children[children.length - 1] = (end as string).slice(0, -tail.length)
    const inside = children.filter((child) => child !== "")
    return [lead, ...(inside.length ? [[tag, props, ...inside] as MdElement] : []), tail].filter((one) => one !== "")
  })
}

const writtenRoot = (document: MdRoot): MdRoot => [
  "root",
  {},
  ...written(withoutHeadingLinks(document).slice(2) as MdNode[]),
]

/** The Markdown of a document, without the links the app's `markdown.headingLinks` put in the headings of a file. */
export const sourceOf = (document: MdRoot): string => stringifyMarkdown(writtenRoot(document))

/** The text of a paragraph between two blocks, which tells where each ends when the source is read back. */
const MARK = "\uE001"
const isMark = (node: MdNode) => typeof node !== "string" && node[0] === "p" && node.length === 3 && node[2] === MARK

/** Whether the children of `node` are blocks with a blank line between them; in a list item or a quote, `isInner`, a component is inline. */
function holdsBlocks(node: MdElement, isInner: boolean): boolean {
  const [tag] = node
  if (tag === "li") return childrenOf(node).some((child) => tagOf(child) === "p")
  return tag === "root" || tag === "blockquote" || (!isInner && (tag === "template" || isComponent(tag)))
}
const isWithin = (node: MdElement, isInner: boolean) => isInner || node[0] === "li" || node[0] === "blockquote"

/** The blocks in `nodes`, the inline nodes side by side as the one paragraph they are written as. */
function blocksOf(nodes: readonly MdNode[], isInner: boolean): MdNode[][] {
  const blocks: MdNode[][] = []
  let isRun = false
  for (const node of nodes) {
    const tag = tagOf(node)
    const isInline = tag === "" || INLINE.has(tag) || (isInner && (tag === "html" || isComponent(tag)))
    if (isInline && isRun) blocks.at(-1)!.push(node)
    else blocks.push([node])
    isRun = isInline
  }
  return blocks
}

function marked(node: MdNode, isInner: boolean): MdNode {
  if (typeof node === "string") return node
  const [tag, props] = node
  const holds = holdsBlocks(node, isInner)
  if (!holds && tag !== "ul" && tag !== "ol" && tag !== "li") return node
  const within = isWithin(node, isInner)
  const children = childrenOf(node).map((child) => marked(child, within))
  if (!holds) return [tag, props, ...children]
  const blocks = blocksOf(children, within)
  return [
    tag,
    props,
    // What follows a slot in a component is written into the slot.
    ...blocks.flatMap((block, index) =>
      index === 0 || tagOf(blocks[index - 1]![0]!) === "template" ? block : [["p", {}, MARK] as MdElement, ...block],
    ),
  ]
}

/** `sourceOf` with a mark between the blocks, which `mergedDocument` takes read back. */
export const markedSource = (document: MdRoot): string =>
  stringifyMarkdown(marked(writtenRoot(document), false) as MdRoot)

/** The nodes between the marks, each slot on its own. */
function betweenMarks(nodes: readonly MdNode[]): MdNode[][] {
  const groups: MdNode[][] = [[]]
  let isSlot = false
  for (const node of nodes) {
    if (isMark(node)) groups.push([])
    else {
      if (isSlot) groups.push([])
      groups.at(-1)!.push(node)
    }
    isSlot = tagOf(node) === "template"
  }
  return groups
}

const bare = (node: MdNode): MdNode =>
  typeof node === "string"
    ? node
    : [
        node[0],
        node[1],
        ...childrenOf(node)
          .filter((child) => !isMark(child))
          .map(bare),
      ]

/** The inline nodes of a text, the strings side by side as one. */
function textsOf(nodes: readonly MdNode[]): MdNode[][] {
  const texts: MdNode[][] = []
  for (const node of nodes) {
    if (typeof node === "string" && typeof texts.at(-1)?.[0] === "string") texts.at(-1)!.push(node)
    else texts.push([node])
  }
  return texts
}

interface Part {
  stored: MdNode[]
  /** What the source of `stored` reads back as; none for a node Markdown has no text for, such as an empty paragraph with an `id`. */
  read: MdNode[]
}

/** The children of `stored` beside those of `read`, its source read back; one part when they cannot be told apart. */
function partsOf(stored: MdElement, read: MdElement, isInner: boolean): Part[] {
  const [own, back] = [childrenOf(stored), childrenOf(read)]
  const holds = holdsBlocks(stored, isInner)
  const groups = holds ? blocksOf(own, isWithin(stored, isInner)) : textsOf(own)
  const reads = holds ? betweenMarks(back) : textsOf(back)
  const isPaired =
    groups.length === reads.length &&
    (holds || groups.every((group, index) => tagOf(group[0]!) === tagOf(reads[index]![0]!)))
  return isPaired
    ? groups.map((group, index) => ({ stored: group, read: reads[index]! }))
    : [{ stored: own, read: back.filter((node) => !isMark(node)) }]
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
function mergedNode(stored: MdNode, read: MdNode, next: MdNode, isInner: boolean): MdNode {
  if (typeof stored === "string" || typeof read === "string" || typeof next === "string") return next
  const [tag, props] = next
  if (stored[0] !== tag) return next
  const isWhole = tag === "span" || isComponent(tag)
  const own: MdProps = Object.fromEntries(
    Object.entries(stored[1]).filter(([name]) => !isWhole && !WRITTEN[tag]?.includes(name)),
  )
  const children = tag === "pre" ? childrenOf(next) : mergedChildren(stored, read, next, isInner)
  return [tag, { ...own, ...props, ...("id" in own ? { id: own.id! } : {}) }, ...children]
}

function mergedChildren(stored: MdElement, read: MdElement, next: MdElement, isInner: boolean): MdNode[] {
  const nodes = childrenOf(next)
  if (!nodes.length) return []
  const parts = partsOf(stored, read, isInner)
  const starts: number[] = []
  const back: Array<{ part: number; node: MdNode }> = []
  for (const [part, { read: own }] of parts.entries()) {
    starts.push(back.length)
    for (const node of own) back.push({ part, node })
  }
  const found = places(
    back.map(({ node }) => bare(node)),
    nodes,
  )
  const merged: MdNode[] = []
  let passed = 0
  const unwrittenBefore = (part: number) => {
    for (; passed < part; passed++) if (!parts[passed]!.read.length) merged.push(...parts[passed]!.stored)
  }
  for (let index = 0; index < nodes.length; index++) {
    const place = found[index]
    if (!place) {
      merged.push(nodes[index]!)
      continue
    }
    const { part, node } = back[place.at]!
    const own = parts[part]!
    const isWhole =
      place.at === starts[part] &&
      own.read.every((_, offset) => {
        const other = found[index + offset]
        return other?.isSame === true && other.at === place.at + offset
      })
    if (isWhole) {
      unwrittenBefore(part)
      merged.push(...own.stored)
      index += own.read.length - 1
    } else if (own.stored.length === 1 && own.read.length === 1) {
      unwrittenBefore(part)
      merged.push(mergedNode(own.stored[0]!, node, nodes[index]!, isWithin(stored, isInner)))
    } else merged.push(nodes[index]!)
  }
  unwrittenBefore(parts.length)
  return merged
}

/**
 * `next`, the nodes of an edited source, with every node nobody edited as it is in `stored`, the document the source was written from.
 * Markdown reads some documents back in another form, so a node of `next` is compared with `read`, the `markedSource` of `stored` read back.
 */
export const mergedDocument = (stored: MdRoot, read: MdRoot, next: MdRoot): MdRoot => [
  "root",
  stored[1],
  ...mergedChildren(stored, read, next, false),
]
