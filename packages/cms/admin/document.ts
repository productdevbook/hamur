import type { MdElement, MdNode, MdProps, MdRoot } from "hamur/markdown"
import { CRDT_BASE, CrdtDocument, type CrdtDraft, type CrdtSpan } from "hamur/markdown/internal"
import { allowedBlock, ELEMENTS, isComponent } from "../src/body.ts"
import { normalized, replaceRange, slice, widthOfNodes } from "../src/inline.ts"
import {
  bodyAttributes,
  bodyView,
  documentFrom,
  editText,
  inlineOf,
  leavesOf,
  nodesOf as storedNodes,
  partOf,
  spansOf,
  type BodyBlock,
} from "../src/shared-body.ts"

/**
 * A block of the body as the editor shows it. Each has an id, so its place can change while a control of it is open: text has `inline`, code
 * `code`, a list, an item, a quote, a table and its parts, a component and a slot have `blocks`, and `kept` is a node shown as it is.
 */
export interface Block {
  id: number
  tag: string
  props: MdProps
  inline?: MdNode[]
  code?: string
  blocks?: Block[]
  kept?: MdNode
  /** The props of the paragraph around an image that is alone in it. */
  around?: MdProps
  /** Text or an image without a paragraph around it, as in the item of a tight list. */
  bare?: true
  /** The code node it was read from, kept while its text is the same: its highlighted children stay. */
  source?: MdElement
  /** Its block or frame in the document; none for one that is not there yet, such as the text of an empty body. */
  of?: string
  /** Its text there. */
  text?: readonly CrdtSpan[]
  /** The blocks there of a component that is shown as it is. */
  parts?: readonly string[]
  /** Its props there, when its component does not declare all of them. */
  stored?: MdProps
  /** What the cells of one column share there. */
  column?: string
  /** A paragraph that is stored without any text. */
  blank?: true
}

/** The components the editor has a form for: the names of the props each declares. */
export type Declared = ReadonlyMap<string, readonly string[]>
/** The id the editor gave each block of a document. */
export type Keys = Map<string, number>

/** Where the caret goes after a change: `"end"` is the end of the text. */
export interface Focus {
  id: number
  at: number | "end"
}

export interface Change {
  root: Block
  focus?: Focus
  /** The text `to` is what `id` had from `end`; what it had from `start` to there is gone. */
  split?: { id: number; start: number; end: number; to: number }
  /** The text of `id` went on that of `into`. */
  join?: { id: number; into: number }
}

let ids = 0
export const block = (tag: string, props: MdProps = {}, rest: Omit<Block, "id" | "tag" | "props"> = {}): Block => ({
  id: ++ids,
  tag,
  props,
  ...rest,
})
export const paragraph = (inline: MdNode[] = []): Block => block("p", {}, { inline })
const bare = (inline: MdNode[] = []): Block => block("p", {}, { inline, bare: true })

const TEXT = /^(?:p|h[1-6])$/
/** The Markdown elements that stand in a text. */
export const INLINE: ReadonlySet<string> = new Set([
  "em",
  "strong",
  "del",
  "u",
  "a",
  "img",
  "code",
  "br",
  "span",
  "math",
])
export const isList = (one: Block | undefined): one is Block => one?.tag === "ul" || one?.tag === "ol"
export const isCell = (one: Block | undefined): boolean => one?.tag === "th" || one?.tag === "td"
/** A container that holds a text of its own while it has nothing else. */
const isFlow = (one: Block): boolean =>
  one.blocks !== undefined && (["root", "li", "blockquote", "template"].includes(one.tag) || isComponent(one.tag))

const childrenOf = (node: MdElement) => node.slice(2) as MdNode[]
const codeOf = (node: MdNode): string =>
  typeof node === "string"
    ? node
    : node[0] === "html" && typeof node[1].text === "string"
      ? node[1].text
      : childrenOf(node).map(codeOf).join("")

/** The blocks of a document; a component is one when `known` has its name, and is kept as it is otherwise. */
export function blocksOf(nodes: readonly MdNode[], known: ReadonlySet<string>): Block[] {
  const out: Block[] = []
  let run: MdNode[] = []
  const flush = () => {
    if (run.some((node) => typeof node === "string" || INLINE.has(node[0]))) {
      const [only] = run
      if (run.length === 1 && typeof only !== "string" && only![0] === "img")
        out.push(block("img", only![1], { bare: true }))
      else out.push(bare(run))
    } else out.push(...run.map((node) => blockOf(node as MdElement, known)))
    run = []
  }
  for (const node of nodes)
    if (typeof node === "string" || INLINE.has(node[0]) || node[0] === "html" || isComponent(node[0])) run.push(node)
    else {
      flush()
      out.push(blockOf(node, known))
    }
  flush()
  return out
}

function blockOf(node: MdElement, known: ReadonlySet<string>): Block {
  const [tag, props] = node
  const children = childrenOf(node)
  if (TEXT.test(tag)) {
    const [only] = children
    if (tag === "p" && children.length === 1 && typeof only !== "string" && only![0] === "img")
      return block("img", only![1], Object.keys(props).length ? { around: props } : {})
    return block(tag, props, { inline: children })
  }
  if (tag === "th" || tag === "td") return block(tag, props, { inline: children })
  if (tag === "pre") return block(tag, props, { code: codeOf(node).replace(/\n$/, ""), source: node })
  if (tag === "hr") return block(tag, props)
  if (tag === "html" || (isComponent(tag) ? !known.has(tag) : !ELEMENTS.has(tag)))
    return block(tag, props, { kept: node })
  return block(tag, props, { blocks: blocksOf(children, known) })
}

/** The block whose node holds `path` of the AST of `root`, and the path left in that node; a text without a paragraph has the one it stands in. */
export function holderOf(
  root: Block,
  path: ReadonlyArray<string | number>,
): { id: number; path: Array<string | number> } {
  let one = root
  let rest = [...path]
  while (rest[0] === "children" && one.blocks) {
    let index = Number(rest[1])
    const child = one.blocks.find((each) => {
      const { length } = nodesOf(each)
      if (index < length) return true
      index -= length
      return false
    })
    if (!child) break
    one = child
    if (one.bare) break
    rest = rest.slice(2)
  }
  return { id: one.id, path: rest }
}

const isSame = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)

/** The blocks the editor shows of `view`, whose ids `keys` holds; one that `before` has the same is the same object. */
export function treeOf(view: BodyBlock, known: Declared, keys: Keys, before?: Block): Block {
  const olds = new Map<number, Block>()
  const index = (one: Block) => {
    olds.set(one.id, one)
    one.blocks?.forEach(index)
  }
  if (before) index(before)
  const made = (key: string, one: Omit<Block, "id">): Block => {
    if (!keys.has(key)) keys.set(key, ++ids)
    const id = keys.get(key)!
    const old = olds.get(id)
    if (!old) return { id, ...one }
    const isText = old.inline !== undefined && one.inline !== undefined && isSame(old.inline, one.inline)
    const next: Block = { id, ...one, ...(isText ? { inline: old.inline! } : {}) }
    const { blocks: own = [], ...rest } = next
    const { blocks = [], ...was } = old
    const isKept = own.length === blocks.length && own.every((child, at) => child === blocks[at])
    return isKept && isSame(rest, was) ? old : next
  }
  const times = new Map<string, number>()
  const rowOf = (row: BodyBlock): Block =>
    made(row.id, {
      tag: row.tag,
      props: row.props,
      blocks: row.blocks!.map(({ id, tag, props, text = [], column, isMissing }) =>
        made(`${row.id}|${column}`, {
          tag,
          props,
          inline: inlineOf(text),
          column: column!,
          ...(isMissing ? {} : { of: id, text }),
        }),
      ),
      of: row.id,
    })
  const read = (one: BodyBlock): Block[] => {
    const { kind, id: of, tag, props, text = [] } = one
    const time = times.get(of) ?? 0
    times.set(of, time + 1)
    const key = time ? `${of}~${time}` : of
    const marks = { ...(one.bare ? { bare: true as const } : {}), ...(one.blank ? { blank: true as const } : {}) }
    const inside = () => {
      const blocks = (one.blocks ?? []).flatMap(read)
      return blocks.length ? blocks : [made(`${key}#empty`, { tag: "p", props: {}, inline: [] })]
    }
    switch (kind) {
      case "text":
        return [made(key, { tag, props, inline: inlineOf(text), ...marks, of, text })]
      case "code": {
        const code = text.map((span) => span.text ?? "").join("")
        const source = one.source && { source: [tag, props, ...one.source] as MdElement }
        return [made(key, { tag, props, code, ...source, of, text })]
      }
      case "kept": {
        const { node } = one
        if (node === undefined) return []
        return [made(key, { tag: typeof node === "string" ? "text" : node[0], props: {}, kept: node, of })]
      }
      case "image":
        return [made(key, { tag, props, ...marks, ...(one.around ? { around: one.around } : {}), of })]
      case "rule":
        return [made(key, { tag, props, of })]
      case "table": {
        const part = (name: string, rows: readonly BodyBlock[]) =>
          rows.length ? [made(`${key}#${name}`, { tag: name, props: {}, blocks: rows.map(rowOf) })] : []
        const [head, rest] = [true, undefined].map((which) => one.blocks!.filter((row) => row.head === which))
        return [made(key, { tag, props, blocks: [...part("thead", head!), ...part("tbody", rest!)], of })]
      }
      case "component": {
        const declared = known.get(tag)
        if (!declared) {
          const parts = leavesOf(one).map(({ id }) => id)
          return [made(key, { tag, props: {}, kept: storedNodes(one)[0]!, parts, of })]
        }
        const [, own] = allowedBlock([tag, props], declared).node
        const stored = Object.keys(own).length === Object.keys(props).length ? {} : { stored: props }
        return [made(key, { tag, props: own, ...stored, blocks: inside(), of })]
      }
      default:
        return [made(key, { tag, props, blocks: inside(), of })]
    }
  }
  return read(view)[0]!
}

/** The blocks of a body that is in no document yet. */
export function rootOf(value: MdRoot | undefined, known: Declared): Block {
  const document = new CrdtDocument(CRDT_BASE)
  document.apply(documentFrom(value ?? ["root", {}]))
  return treeOf(bodyView(document), known, new Map())
}

/** Text with nothing in it but spaces has no Markdown. */
const isBlank = (inline: readonly MdNode[]) => inline.every((node) => typeof node === "string" && node.trim() === "")

/** A paragraph that holds its props alone, such as the `id` a link goes to. */
const isAnchor = (one: Block): boolean =>
  one.tag === "p" && one.inline !== undefined && isBlank(one.inline) && !one.bare && Object.keys(one.props).length > 0

function nodesOf(one: Block): MdNode[] {
  if (one.kept !== undefined) return [one.kept]
  if (one.inline) {
    if (one.tag === "p" && isBlank(one.inline) && !one.blank && !isAnchor(one)) return []
    return one.bare ? one.inline : [[one.tag, one.props, ...one.inline]]
  }
  if (one.code !== undefined) {
    if (one.source && codeOf(one.source).replace(/\n$/, "") === one.code)
      return [[one.tag, one.props, ...childrenOf(one.source)]]
    return [[one.tag, one.props, one.code === "" ? ["code", {}] : ["code", {}, `${one.code}\n`]]]
  }
  if (one.tag === "img" && one.props.src === "") return []
  if (one.tag === "img") return one.bare ? [["img", one.props]] : [["p", one.around ?? {}, ["img", one.props]]]
  return [[one.tag, one.props, ...(one.blocks ?? []).flatMap(nodesOf)]]
}

/** The AST of the document; a paragraph without text and props is left out, as Markdown has none, and so is an image no URL was given. */
export const astOf = (root: Block): MdRoot => nodesOf(root)[0] as MdRoot

/** `root` with a text in every container that has nothing, so the caret has a place there, and without lists that lost their items. */
function filled(one: Block): Block {
  if (!one.blocks) return one
  let blocks = one.blocks.map(filled).filter((child) => !(isList(child) && !child.blocks!.length))
  if (!blocks.length && isFlow(one)) blocks = [one.tag === "li" ? bare() : paragraph()]
  return blocks.length === one.blocks.length && blocks.every((child, index) => child === one.blocks![index])
    ? one
    : { ...one, blocks }
}

/** The blocks from the root to `id`, both in; empty when the document does not have it. */
export function pathTo(root: Block, id: number): Block[] {
  if (root.id === id) return [root]
  for (const child of root.blocks ?? []) {
    const path = pathTo(child, id)
    if (path.length) return [root, ...path]
  }
  return []
}

/** `root` with the block `id` replaced by what `run` gives for it. */
export function change(root: Block, id: number, run: (one: Block) => Block[]): Block {
  if (!root.blocks) return root
  const index = root.blocks.findIndex((child) => child.id === id)
  if (index !== -1) return { ...root, blocks: root.blocks.toSpliced(index, 1, ...run(root.blocks[index]!)) }
  for (const [at, child] of root.blocks.entries()) {
    const next = change(child, id, run)
    if (next !== child) return { ...root, blocks: root.blocks.with(at, next) }
  }
  return root
}

/** The texts of the document, cells too, in order. */
export const textsOf = (root: Block): Block[] => (root.inline ? [root] : (root.blocks ?? []).flatMap(textsOf))

const changed = (root: Block, focus?: Focus, texts: Pick<Change, "split" | "join"> = {}): Change => ({
  root: filled(root),
  ...(focus ? { focus } : {}),
  ...texts,
})

/** The item and its list when `path` ends in the first block of an item. */
function itemOf(path: readonly Block[]): { item: Block; list: Block } | undefined {
  const [list, item, one] = path.slice(-3)
  return item?.tag === "li" && item.blocks![0] === one && isList(list) ? { item, list } : undefined
}

/** A block as it stands outside a list item, or where it was left: an empty one is stored only where it was. */
const unwrapped = (one: Block): Block => {
  if (!one.bare && !one.blank) return one
  const { bare: _, blank: __, ...rest } = one
  return rest
}

const withStart = (list: Block, blocks: Block[], from: number): Block =>
  block(list.tag, list.tag === "ol" ? { ...list.props, start: Number(list.props.start ?? 1) + from } : list.props, {
    blocks,
  })

/** The item `id` one level out: into the list around its list, or, at the outermost level, its blocks between the two halves of the list. */
export function outdent(root: Block, id: number, focus?: Focus): Change {
  const [holder, list, item] = pathTo(root, id).slice(-3)
  if (!isList(list) || item?.tag !== "li") return changed(root, focus)
  const index = list.blocks!.indexOf(item)
  const after = list.blocks!.slice(index + 1)
  const before: Block = { ...list, blocks: list.blocks!.slice(0, index) }
  if (holder!.tag === "li") {
    const moved = after.length ? { ...item, blocks: [...item.blocks!, withStart(list, after, 0)] } : item
    return changed(
      change(root, holder!.id, (outer) => [
        { ...outer, blocks: outer.blocks!.map((one) => (one === list ? before : one)) },
        moved,
      ]),
      focus,
    )
  }
  return changed(
    change(root, list.id, () => [
      before,
      ...item.blocks!.map(unwrapped),
      ...(after.length ? [withStart(list, after, index)] : []),
    ]),
    focus,
  )
}

/** The item `id` one level in: into a list of the item before it. */
export function indent(root: Block, id: number, focus?: Focus): Change {
  const [list, item] = pathTo(root, id).slice(-2)
  const index = isList(list) ? list.blocks!.indexOf(item!) : 0
  if (index < 1) return changed(root, focus)
  const before = list!.blocks![index - 1]!
  const last = before.blocks!.at(-1)
  const nested = isList(last)
    ? { ...last, blocks: [...last.blocks!, item!] }
    : block(list!.tag, list!.tag === "ol" ? { start: 1 } : {}, { blocks: [item!] })
  const blocks = [...(isList(last) ? before.blocks!.slice(0, -1) : before.blocks!), nested]
  return changed(
    change(root, list!.id, (one) => [{ ...one, blocks: one.blocks!.toSpliced(index - 1, 2, { ...before, blocks }) }]),
    focus,
  )
}

/** Enter in the text `id`: two paragraphs or items; an empty last item or quoted line leaves its list or quote. */
export function split(root: Block, id: number, start: number, end: number): Change {
  const path = pathTo(root, id)
  const [parent, text] = path.slice(-2) as [Block, Block]
  const head = slice(text.inline!, 0, start)
  const tail = slice(text.inline!, end)
  const isEmpty = !text.inline!.length
  if (isCell(text)) return cellBelow(root, path)
  if (parent.tag === "li") {
    if (isEmpty && parent.blocks!.length === 1) return outdent(root, parent.id, { id, at: 0 })
    const index = parent.blocks!.indexOf(text)
    const next = block("p", {}, { inline: tail, ...(text.bare ? { bare: true as const } : {}) })
    const props: MdProps = typeof parent.props.checked === "boolean" ? { checked: false } : {}
    return changed(
      change(root, parent.id, (item) => [
        { ...item, blocks: [...item.blocks!.slice(0, index), { ...text, inline: head }] },
        block("li", props, { blocks: [next, ...item.blocks!.slice(index + 1)] }),
      ]),
      { id: next.id, at: 0 },
      { split: { id, start, end, to: next.id } },
    )
  }
  if (isEmpty && parent.tag === "blockquote" && parent.blocks!.at(-1) === text)
    return changed(
      change(root, parent.id, (quote) => [
        ...(quote.blocks!.length > 1 ? [{ ...quote, blocks: quote.blocks!.slice(0, -1) }] : []),
        unwrapped(text),
      ]),
      { id, at: 0 },
    )
  if (start === 0 && end === 0 && !isEmpty)
    return changed(
      change(root, id, (one) => [paragraph(), unwrapped(one)]),
      { id, at: 0 },
    )
  const next = paragraph(tail)
  return changed(
    change(root, id, (one) => [{ ...unwrapped(one), inline: head }, next]),
    { id: next.id, at: 0 },
    { split: { id, start, end, to: next.id } },
  )
}

/** The last block in `one` when it is a list, an item or a quote, else `one`. */
const lastOf = (one: Block): Block =>
  ["ul", "ol", "li", "blockquote"].includes(one.tag) && one.blocks?.length ? lastOf(one.blocks.at(-1)!) : one

/** Backspace at the start of the text `id`: a heading becomes a paragraph, an item or quoted line leaves its place, a paragraph joins the text right before it. */
export function join(root: Block, id: number): Change {
  const path = pathTo(root, id)
  const [holder, parent, text] = [path.at(-3), path.at(-2)!, path.at(-1)!]
  if (isCell(text)) return { root }
  if (text.tag !== "p") return retag(root, id, "p")
  const item = itemOf(path)
  if (item) return outdent(root, item.item.id, { id, at: 0 })
  const index = parent.blocks!.indexOf(text)
  if (index === 0) {
    if (parent.tag === "blockquote" && holder)
      return changed(
        change(root, parent.id, (quote) => [
          unwrapped(text),
          ...(quote.blocks!.length > 1 ? [{ ...quote, blocks: quote.blocks!.slice(1) }] : []),
        ]),
        { id, at: 0 },
      )
    if (isBlank(text.inline!) && parent.blocks!.length > 1)
      return changed(
        change(root, id, () => []),
        { id: parent.blocks![1]!.id, at: 0 },
      )
    return { root }
  }
  const last = lastOf(parent.blocks![index - 1]!)
  if (!last.inline) {
    const focus: Focus = { id: last.id, at: 0 }
    return isBlank(text.inline!)
      ? changed(
          change(root, id, () => []),
          focus,
        )
      : { root, focus }
  }
  const at = widthOfNodes(last.inline!)
  const joined = change(root, last.id, (one) => [{ ...one, inline: normalized([...one.inline!, ...text.inline!]) }])
  return changed(
    change(joined, id, () => []),
    { id: last.id, at },
    { join: { id, into: last.id } },
  )
}

/** Makes the text `id` a paragraph or a heading; a heading keeps its id while it is one. */
export function retag(root: Block, id: number, tag: string): Change {
  return changed(
    change(root, id, (one) => {
      const { id: anchor, ...props } = one.props
      return [{ ...unwrapped(one), tag, props: tag === "p" || anchor === undefined ? props : { ...props, id: anchor } }]
    }),
    { id, at: "end" },
  )
}

/** The text `id` in a list of `tag`, its list made one, or out of its list when it is one already. */
export function toggleList(root: Block, id: number, tag: "ul" | "ol", checked?: boolean): Change {
  const path = pathTo(root, id)
  const text = path.at(-1)!
  const at = path.findLastIndex((one) => one.tag === "li")
  const focus: Focus = { id, at: "end" }
  if (at > 0) {
    const [list, item] = [path[at - 1]!, path[at]!]
    const isTask = typeof item.props.checked === "boolean"
    const listProps: MdProps = tag === "ol" ? { start: 1 } : {}
    if (list.tag === tag && isTask === (checked !== undefined)) return outdent(root, item.id, focus)
    return changed(
      change(root, list.id, (one) => [
        {
          ...one,
          tag,
          props: listProps,
          blocks: one.blocks!.map((each) => {
            const { checked: was, ...props } = each.props
            return { ...each, props: checked === undefined ? props : { ...props, checked: was ?? checked } }
          }),
        },
      ]),
      focus,
    )
  }
  if (!text.inline || isCell(text)) return { root }
  const { id: _, ...props } = text.props
  const item = block("li", checked === undefined ? {} : { checked }, {
    blocks: [{ ...text, tag: "p", props, bare: true }],
  })
  return changed(
    change(root, id, () => [block(tag, tag === "ol" ? { start: 1 } : {}, { blocks: [item] })]),
    focus,
  )
}

/** The block `id` in a quote, or out of the one it is in. */
export function toggleQuote(root: Block, id: number): Change {
  const focus: Focus = { id, at: "end" }
  const quote = pathTo(root, id).findLast((one) => one.tag === "blockquote")
  if (quote)
    return changed(
      change(root, quote.id, (one) => one.blocks!.map(unwrapped)),
      focus,
    )
  const outer = topOf(root, id)
  return changed(
    change(root, outer.id, (one) => [block("blockquote", {}, { blocks: [unwrapped(one)] })]),
    focus,
  )
}

/** What moves with `id`: its table, its item when it is the first block of one, else the block itself. */
export function unitOf(root: Block, id: number): Block {
  const path = pathTo(root, id)
  const table = path.find((one) => one.tag === "table")
  return table ?? itemOf(path)?.item ?? path.at(-1) ?? root
}

/** The block around `id`, or itself, that stands beside others in the document or in a component. */
export function topOf(root: Block, id: number): Block {
  const path = pathTo(root, id)
  const at = path.findLastIndex(
    (one, index) =>
      index < path.length - 1 &&
      (one.tag === "root" || one.tag === "template" || (one.blocks !== undefined && isComponent(one.tag))),
  )
  return path[at + 1] ?? root
}

/** The unit of `id` one place up or down among the blocks beside it. */
export function move(root: Block, id: number, by: -1 | 1, focus: Focus): Change {
  const unit = unitOf(root, id)
  const parent = pathTo(root, unit.id).at(-2)
  const index = parent?.blocks?.indexOf(unit) ?? -1
  const other = parent?.blocks?.[index + by]
  if (!parent || !other || other.tag === "template") return { root, focus }
  const blocks = parent.blocks!.with(index, other).with(index + by, unit)
  if (parent === root) return changed({ ...root, blocks }, focus)
  return changed(
    change(root, parent.id, (one) => [{ ...one, blocks }]),
    focus,
  )
}

/** What goes with the block `id`: its table, and each item, list and quote it leaves with nothing. */
function removedWith(root: Block, id: number): Block {
  const path = pathTo(root, id)
  const table = path.findIndex((one) => one.tag === "table")
  let at = table < 0 ? path.length - 1 : table
  while (at > 1 && EMPTIED.has(path[at - 1]!.tag) && path[at - 1]!.blocks!.length === 1) at--
  return path[at] ?? root
}

const EMPTIED = new Set(["li", "ul", "ol", "blockquote"])

/** The document without the block `id`, with the caret in the text before it, else the one after. */
export function remove(root: Block, id: number): Change {
  const unit = removedWith(root, id)
  if (unit === root) return { root }
  const texts = textsOf(root)
  const own = new Set(textsOf(unit).map((one) => one.id))
  const order = orderOf(root)
  const at = order.indexOf(unit.id)
  const rest = texts.filter((one) => !own.has(one.id))
  const near = rest.findLast((one) => order.indexOf(one.id) < at) ?? rest[0]
  const next = changed(change(root, unit.id, () => []))
  const first = near ?? textsOf(next.root)[0]
  return first ? { ...next, focus: { id: first.id, at: "end" } } : next
}

const orderOf = (one: Block): number[] => [one.id, ...(one.blocks ?? []).flatMap(orderOf)]

/** `blocks` after the block `id` stands in, at the end without one; a paragraph without text there makes way. */
export function insert(root: Block, id: number | undefined, blocks: Block[]): Change {
  const after = id === undefined || !pathTo(root, id).length ? root.blocks!.at(-1)! : topOf(root, id)
  const isFree = after.tag === "p" && after.inline !== undefined && isBlank(after.inline) && !isAnchor(after)
  const [first] = blocks
  const focus = first && { id: (textsOf(first)[0] ?? first).id, at: 0 as const }
  return changed(
    change(root, after.id, (one) => (isFree ? blocks : [one, ...blocks])),
    focus,
  )
}

/** `nodes`, the blocks of a paste, in place of `start` to `end` of the text `id`, whose halves stand around them. */
export function insertNodes(root: Block, id: number, start: number, end: number, nodes: readonly MdNode[]): Change {
  const path = pathTo(root, id)
  const text = path.at(-1)!
  const item = itemOf(path)
  const [only] = nodes
  if (item && nodes.length === 1 && typeof only !== "string" && (only![0] === "ul" || only![0] === "ol")) {
    const items = blocksOf(nodes, new Set())[0]!.blocks!
    const tail = slice(text.inline!, end)
    const last = textsOf(items.at(-1)!).at(-1)
    const head = { ...text, inline: slice(text.inline!, 0, start) }
    // The blocks under the item's text stay under the half of it they followed.
    const rest = item.item.blocks!.slice(1)
    const own = { ...item.item, blocks: isBlank(tail) ? [head, ...rest] : [head] }
    const isFree = isBlank(head.inline) && own.blocks.length === 1
    const half = block(text.tag, text.props, { inline: tail, ...(text.bare ? { bare: true as const } : {}) })
    const tailProps = isFree ? item.item.props : typeof item.item.props.checked === "boolean" ? { checked: false } : {}
    return changed(
      change(root, item.item.id, () => [
        ...(isFree ? [] : [own]),
        ...items,
        ...(isBlank(tail) ? [] : [block("li", tailProps, { blocks: [half, ...rest] })]),
      ]),
      last && { id: last.id, at: "end" },
      isBlank(tail) ? {} : { split: { id, start, end, to: half.id } },
    )
  }
  const pasted = blocksOf(nodes, new Set())
  const last = pasted.at(-1)
  if (!last) return { root }
  const head = slice(text.inline!, 0, start)
  const tail = slice(text.inline!, end)
  const halves = (one: Block, inline: MdNode[]) =>
    isBlank(inline) && !isAnchor(one) ? [] : [{ ...unwrapped(one), inline }]
  const focus: Focus = { id: (textsOf(last).at(-1) ?? last).id, at: "end" }
  const after = paragraph()
  return changed(
    change(root, id, (one) => [...halves(one, head), ...pasted, ...halves(after, tail)]),
    focus,
    isBlank(tail) ? {} : { split: { id, start, end, to: after.id } },
  )
}

/** `nodes` in place of `start` to `end` of the text `id`. */
export function insertInline(root: Block, id: number, start: number, end: number, nodes: readonly MdNode[]): Change {
  return changed(
    change(root, id, (one) => [{ ...one, inline: replaceRange(one.inline!, start, end, nodes) }]),
    { id, at: start + widthOfNodes(nodes) },
  )
}

export function newTable(): Block {
  const row = (tag: string) => block("tr", {}, { blocks: [0, 1].map(() => block(tag, {}, { inline: [] })) })
  return block(
    "table",
    {},
    {
      blocks: [block("thead", {}, { blocks: [row("th")] }), block("tbody", {}, { blocks: [row("td")] })],
    },
  )
}

const rowsOf = (table: Block) => table.blocks!.flatMap((part) => part.blocks ?? [])

function cellBelow(root: Block, path: readonly Block[]): Change {
  const table = path.findLast((one) => one.tag === "table")
  if (!table) return { root }
  const rows = rowsOf(table)
  const [row, cell] = path.slice(-2) as [Block, Block]
  const below = rows[rows.indexOf(row) + 1]?.blocks?.[row.blocks!.indexOf(cell)]
  return below ? { root, focus: { id: below.id, at: "end" } } : changeTable(root, cell.id, "row", 1)
}

/** Adds a row below or a column after the cell `id`, or takes its row or column away; the header row and the last column stay. */
export function changeTable(root: Block, id: number, what: "row" | "column", by: -1 | 1): Change {
  const path = pathTo(root, id)
  const table = path.findLast((one) => one.tag === "table")
  const [row, cell] = path.slice(-2) as [Block, Block]
  if (!table || !isCell(cell)) return { root }
  const column = row.blocks!.indexOf(cell)
  const rows = rowsOf(table)
  const at = rows.indexOf(row)
  if (what === "column") {
    if (by === -1 && row.blocks!.length === 1) return { root, focus: { id, at: "end" } }
    const next = {
      ...table,
      blocks: table.blocks!.map((part) => ({
        ...part,
        blocks: part.blocks!.map((one) => ({
          ...one,
          blocks: one.blocks!.toSpliced(
            by === 1 ? column + 1 : column,
            by === 1 || one.blocks!.length === 1 ? 0 : 1,
            ...(by === 1 ? [block(one.blocks![0]?.tag ?? "td", {}, { inline: [] })] : []),
          ),
        })),
      })),
    }
    const cells = rowsOf(next)[at]!.blocks!
    const to = cells[by === 1 ? column + 1 : Math.min(column, cells.length - 1)]!
    return changed(
      change(root, table.id, () => [next]),
      { id: to.id, at: "end" },
    )
  }
  if (by === -1) {
    if (at === 0) return { root, focus: { id, at: "end" } }
    const next = change(table, row.id, () => [])
    const left = { ...next, blocks: next.blocks!.filter((part) => part.tag === "thead" || part.blocks!.length) }
    return changed(
      change(root, table.id, () => [left]),
      { id: rows[at - 1]!.blocks![Math.min(column, rows[at - 1]!.blocks!.length - 1)]!.id, at: "end" },
    )
  }
  const head = rows[0]!.blocks!
  const added = block(
    "tr",
    {},
    {
      blocks: head.map(({ props }) =>
        block("td", props.align === undefined ? {} : { align: props.align }, { inline: [] }),
      ),
    },
  )
  const focus: Focus = { id: added.blocks![Math.min(column, head.length - 1)]!.id, at: 0 }
  const body = table.blocks!.find((part) => part.tag === "tbody")
  const next = !body
    ? { ...table, blocks: [...table.blocks!, block("tbody", {}, { blocks: [added] })] }
    : at === 0
      ? change(table, body.id, (one) => [{ ...one, blocks: [added, ...one.blocks!] }])
      : change(table, row.id, (one) => [one, added])
  return changed(
    change(root, table.id, () => [next]),
    focus,
  )
}

type Kind = BodyBlock["kind"]
const KINDS: Readonly<Record<string, Kind>> = {
  ul: "list",
  ol: "list",
  li: "item",
  blockquote: "quote",
  table: "table",
  tr: "row",
  template: "slot",
  img: "image",
  hr: "rule",
}
const kindOf = (one: Block): Kind => {
  if (one.kept !== undefined) return "kept"
  if (one.code !== undefined) return "code"
  if (one.inline) return isCell(one) ? "cell" : "text"
  return KINDS[one.tag] ?? "component"
}
/** What the document holds of `one` beside its text and its place. */
function attributesOf(one: Block, props: MdProps, isHead: boolean, column = one.column): Record<string, unknown> {
  const { tag, kept, source, around, bare, blank } = one
  return bodyAttributes({
    id: "",
    kind: kindOf(one),
    tag,
    props,
    ...(bare ? { bare } : {}),
    ...(blank ? { blank } : {}),
    ...(around ? { around } : {}),
    ...(kept === undefined ? {} : { node: kept }),
    ...(source ? { source: childrenOf(source) } : {}),
    ...(isHead && tag === "tr" ? { head: true as const } : {}),
    ...(column === undefined ? {} : { column }),
  })
}
const isFrame = (one: Block) => one.blocks !== undefined || one.parts !== undefined

/** A place among the units of a text of the document for one among what its inline nodes show: a mark around nothing is a unit and shows nothing. */
export function placeIn(text: readonly CrdtSpan[], at: number): number {
  let shown = 0
  let place = 0
  for (const span of text) {
    const width = widthIn(span)
    if (shown >= at) break
    if (span.text !== undefined && shown + width >= at) return place + at - shown
    shown += width
    place += span.text?.length ?? 1
  }
  return place
}
/** The other way round. */
export function shownAt(text: readonly CrdtSpan[], place: number): number {
  return partOf(text, 0, place).reduce((sum, span) => sum + widthIn(span), 0)
}
const widthIn = ({ text, atom }: CrdtSpan) => text?.length ?? widthOfNodes([atom as MdNode])

/** The places of the longest part of `items` that rises. */
function rising(items: readonly number[]): Set<number> {
  const ends: number[] = []
  const before = items.map((item, at) => {
    let low = 0
    let high = ends.length
    while (low < high) {
      const middle = (low + high) >> 1
      if (items[ends[middle]!]! < item) low = middle + 1
      else high = middle
    }
    ends[low] = at
    return low ? ends[low - 1]! : -1
  })
  const places = new Set<number>()
  for (let at = ends.at(-1) ?? -1; at !== -1; at = before[at]!) places.add(at)
  return places
}

/** Makes the blocks `now`, in this order, what the document has of `old`, those that are in both; as few as can be move. */
function reorder(draft: CrdtDraft, old: readonly string[], now: readonly string[]): void {
  const places = new Map(old.map((id, at) => [id, at]))
  const standing = rising(now.map((id) => places.get(id)!))
  let before: string | undefined
  let moved: string[] = []
  const flush = () => {
    if (moved.length) draft.move(moved.reverse(), before)
    moved = []
  }
  for (let at = now.length - 1; at >= 0; at--) {
    if (!standing.has(at)) {
      moved.push(now[at]!)
      continue
    }
    flush()
    before = now[at]
  }
  if (moved.length) draft.move(moved.reverse(), before)
}

interface Placed {
  one: Block
  within: string
  isHead: boolean
}

/**
 * Writes what `change` did to `before`, which shows the document, into it: the text two texts shared goes with them, and no more than differs
 * is written. The columns it adds are named after `name`, which no other edit has; `caret` is where typing ended. Gives the keys of the blocks
 * it added.
 */
export function writeChange(
  draft: CrdtDraft,
  before: Block,
  { root, split: parted, join: joined }: Change,
  name: string,
  caret?: { id: number; at: number },
): Keys {
  const was = new Map<number, Placed>()
  let order: string[] = []
  const index = (one: Block, within: string, isHead: boolean): void => {
    was.set(one.id, { one, within, isHead })
    if (one.parts) order.push(...one.parts)
    else if (!one.blocks && one.of !== undefined) order.push(one.of)
    for (const child of one.blocks ?? []) index(child, one.of ?? within, isHead || one.tag === "thead")
  }
  index(before, "", false)

  const places = new Map<number, string>()
  for (const [id, { one }] of was) if (one.of !== undefined) places.set(id, one.of)
  const texts = new Map<number, readonly CrdtSpan[]>()
  const keys: Keys = new Map()
  const gone = new Set<string>()
  if (parted && places.has(parted.id)) {
    const { one, within } = was.get(parted.id)!
    const text = one.text!
    const [start, end] = [placeIn(text, parted.start), placeIn(text, parted.end)]
    if (end > start) draft.cut(one.of!, start, end)
    const to = pathTo(root, parted.to).at(-1)!
    const id = draft.split(one.of!, start, { attrs: attributesOf(to, to.props, false) })
    keys.set(id, to.id)
    places.set(to.id, id)
    texts.set(parted.id, partOf(text, 0, start))
    texts.set(to.id, partOf(text, end))
    was.set(to.id, { one: { ...to, inline: [] }, within, isHead: false })
    order = order.flatMap((each) => (each === one.of ? [each, id] : [each]))
  }
  if (joined && places.has(joined.id) && places.has(joined.into)) {
    const [from, into] = [was.get(joined.id)!.one, was.get(joined.into)!.one]
    draft.join(from.of!, into.of!)
    texts.set(joined.into, [...into.text!, ...from.text!])
    order = order.filter((each) => each !== from.of)
  }

  const isThere = (one: Block): boolean =>
    one.blocks ? one.blocks.some(isThere) : places.has(one.id) || was.get(one.id)?.one !== one
  const leaves: Array<
    { one: Block; ids: readonly string[] } | { one: Block; within: string; attrs: Record<string, unknown> }
  > = []
  const taken = new Map<string, string>()
  let columns = 0
  /** Puts a block that is there where it stands now, and writes what differs of it. */
  const settle = (one: Block, id: string, within: string, isHead: boolean) => {
    const old = was.get(one.id)!
    if (old.within !== within) draft.put(id, within)
    if (old.one === one) return
    const [had, has] = [
      attributesOf(old.one, old.one.stored ?? old.one.props, old.isHead),
      attributesOf(one, one.props, isHead),
    ]
    const differs = [...new Set([...Object.keys(had), ...Object.keys(has)])].filter(
      (key) => key !== "kind" && !isSame(had[key], has[key]),
    )
    if (differs.length) draft.set(id, Object.fromEntries(differs.map((key) => [key, has[key]])))
  }
  const read = (
    one: Block,
    within: string,
    isHead: boolean,
    isWanted: boolean,
    names?: readonly string[],
    at = 0,
  ): void => {
    if (one.tag === "thead" || one.tag === "tbody") {
      for (const row of one.blocks!) read(row, within, one.tag === "thead", true, names)
      return
    }
    const there = places.get(one.id)
    if (isFrame(one)) {
      let id = there
      // A list that stands in two parts is one in the document, so a part that goes elsewhere is made anew.
      if (id !== undefined && (taken.get(id) ?? within) !== within) id = undefined
      if (id === undefined) {
        id = draft.frame(attributesOf(one, one.props, isHead), within)
        keys.set(id, one.id)
      } else settle(one, id, within, isHead)
      taken.set(id, within)
      if (one.parts) return void leaves.push({ one, ids: one.parts })
      const own = one.tag === "table" ? columnsOf(one) : names
      const isEmpty = !one.blocks!.some(isThere)
      for (const [index, child] of one.blocks!.entries()) read(child, id, isHead, isEmpty && index === 0, own, index)
      return
    }
    if (there !== undefined) {
      settle(one, there, within, isHead)
      return void leaves.push({ one, ids: [there] })
    }
    if (!isWanted && !isThere(one)) return
    leaves.push({ one, within, attrs: attributesOf(one, one.props, isHead, one.column ?? names?.[at]) })
  }
  const columnsOf = (table: Block) => rowsOf(table)[0]!.blocks!.map(({ column }) => column ?? `${name}.${columns++}`)
  for (const one of root.blocks!) read(one, "", false, false)

  const kept = [...new Set(leaves.flatMap((leaf) => ("ids" in leaf ? leaf.ids : [])))]
  const isKept = new Set(kept)
  for (const id of order) if (!isKept.has(id)) gone.add(id)
  reorder(
    draft,
    order.filter((id) => isKept.has(id)),
    kept,
  )
  for (const { one } of leaves) {
    const id = places.get(one.id)
    const old = was.get(one.id)?.one
    if (id === undefined || (old === one && !texts.has(one.id))) continue
    const text = texts.get(one.id) ?? old?.text ?? []
    if (one.inline) editText(draft, id, text, one.inline, caret?.id === one.id ? caret.at : undefined)
    else if (one.code !== undefined && one.code !== old?.code)
      editText(draft, id, text, one.code === "" ? [] : [one.code], caret?.id === one.id ? caret.at : undefined)
  }
  let last: string | undefined
  let added: Array<{ one: Block; within: string; attrs: Record<string, unknown> }> = []
  const flush = () => {
    if (!added.length) return
    const made = draft.add(
      last,
      added.map(({ one, within, attrs }) => ({
        attrs,
        in: within,
        text: spansOf(one.inline ?? (one.code ? [one.code] : [])),
      })),
    )
    for (const [index, { one, within, attrs }] of added.entries())
      keys.set(attrs.kind === "cell" ? `${within}|${String(attrs.column)}` : made[index]!, one.id)
    last = made.at(-1)
    added = []
  }
  for (const leaf of leaves) {
    if (!("ids" in leaf)) {
      added.push(leaf)
      continue
    }
    flush()
    last = leaf.ids.at(-1)
  }
  flush()
  for (const id of gone) draft.remove(id)
  return keys
}
