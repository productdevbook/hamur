import type { MdElement, MdNode, MdProps, MdRoot } from "hamur/markdown"
import {
  CRDT_BASE,
  CrdtDocument,
  crdtMatched,
  type CrdtDraft,
  type CrdtNewBlock,
  type CrdtOp,
  type CrdtSpan,
  type CrdtWritten,
} from "hamur/markdown/internal"
import { DEPTH_MAX, isComponent, isElement, isSavedNode, isSavedProp, NODES_MAX } from "./body.ts"

type FrameKind = "list" | "item" | "quote" | "table" | "row" | "component" | "slot"
type LeafKind = "text" | "cell" | "code" | "rule" | "image" | "kept"

/** A block of the body as it is shown and stored: one with `blocks` is a frame, any other a block of the document. */
export interface BodyBlock {
  /** The block or the frame of the document; a list in two parts has one id for both. */
  id: string
  kind: "body" | FrameKind | LeafKind
  tag: string
  props: MdProps
  blocks?: BodyBlock[]
  /** The text of a `text`, a `cell` and a `code`. */
  text?: readonly CrdtSpan[]
  /** A text or an image without a paragraph around it. */
  bare?: true
  /** A paragraph that is stored without any text. */
  blank?: true
  /** The props of the paragraph around an image. */
  around?: MdProps
  /** A node shown as it is. */
  node?: MdNode
  /** The children of the code node it was read from, stored again while its text is the same. */
  source?: MdNode[]
  /** A row of the head. */
  head?: true
  /** What the cells of one column share. */
  column?: string
  /** A cell no one made: `id` is its row. */
  isMissing?: true
  /** Of the body, when its tables have more cells than one holds: those no one made are left out, and no save takes it. */
  isOver?: true
}

/** How deep frames nest; a deeper one is passed over. */
const FRAMES_MAX = 60
const MARKS_MAX = 32
/** The least part of their words two blocks share to be taken for one that was edited. */
const ALIKE = 0.5
/** The most pairs of blocks compared to find those. */
const PAIRS_MAX = 10_000

const TEXT = /^(?:p|h[1-6])$/
/** The inline elements that mark the text in them, from the outermost to the innermost. */
const MARKS = ["a", "span", "strong", "em", "del", "u", "code"]
const INLINE: ReadonlySet<string> = new Set([...MARKS, "math", "img", "br"])
const FLOW = ["list", "quote", "table", "component"]
const TAKES: Readonly<Record<"body" | FrameKind, readonly string[]>> = {
  body: FLOW,
  quote: FLOW,
  item: FLOW,
  slot: FLOW,
  component: [...FLOW, "slot"],
  list: ["item"],
  table: ["row"],
  row: [],
}
/** The elements a frame is in the AST. */
const DEPTHS: Readonly<Record<string, number>> = { table: 2 }
const isFlow = (kind: string | undefined) => kind === undefined || ["quote", "item", "slot", "component"].includes(kind)

type Attributes = Readonly<Record<string, unknown>>
const jsonOf = (value: unknown) => JSON.stringify(value)
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
/** JSON with the keys of each object in one order, as a database may give them in another. */
const canonical = (value: unknown): string =>
  JSON.stringify(value, (_, one: unknown) =>
    isRecord(one) ? Object.fromEntries(Object.entries(one).sort(([a], [b]) => (a < b ? -1 : 1))) : one,
  )
/** Gives what `read` makes of an object, made once: one value stands in many texts. */
function once<T>(read: (value: object) => T): (value: object) => T {
  const known = new WeakMap<object, { is: T }>()
  return (value) => {
    let own = known.get(value)
    if (!own) known.set(value, (own = { is: read(value) }))
    return own.is
  }
}
const propsKey = once(canonical)
const childrenOf = (node: MdElement) => node.slice(2) as MdNode[]
const isTag = (node: MdNode, tag: string): node is MdElement => typeof node !== "string" && node[0] === tag
/** The image that `nodes` are. */
const imageIn = ([only, ...rest]: readonly MdNode[]): MdElement | undefined =>
  only !== undefined && !rest.length && isTag(only, "img") && !childrenOf(only).length ? only : undefined
const textOf = (text: readonly CrdtSpan[] = []) => text.map((one) => one.text ?? "\uFFFC").join("")
const isEmpty = (text: readonly CrdtSpan[] = []) => textOf(text).trim() === ""
const heightOf = (node: MdNode): number => (typeof node === "string" ? 0 : elementHeight(node))
const elementHeight = once(
  (node): number => 1 + childrenOf(node as MdElement).reduce((most, child) => Math.max(most, heightOf(child)), 0),
)
const codeOf = (node: MdNode): string =>
  typeof node === "string"
    ? node
    : node[0] === "html" && typeof node[1].text === "string"
      ? node[1].text
      : childrenOf(node).map(codeOf).join("")

/** A mark as the document holds it: the element, and where it stands among those around one text, the lowest outermost. */
export const bodyMark = (tag: string, props: MdProps = {}): { name: string; value: unknown } => ({
  name: tag,
  value: [100 + MARKS.indexOf(tag), props],
})

/** Inline nodes as the text of a block. Neighbouring texts are one. */
export function spansOf(nodes: readonly MdNode[], around: Readonly<Record<string, unknown>> = {}): CrdtSpan[] {
  const depth = Object.keys(around).length
  let last: { key: string; part: number } | undefined
  return nodes.flatMap((node): CrdtSpan[] => {
    if (typeof node === "string") {
      if (node !== "") last = undefined
      return node === "" ? [] : [{ text: node, marks: around }]
    }
    const [tag, props] = node
    if (!MARKS.includes(tag) || depth >= MARKS_MAX || !childrenOf(node).some((child) => child !== "")) {
      last = undefined
      return [{ atom: node, marks: around }]
    }
    const key = canonical([tag, props])
    // Two links side by side are two, where the marks of their texts would make them one.
    const part: number = last?.key === key ? 1 - last.part : 0
    last = { key, part }
    const inside = childrenOf(node).some((child) => typeof child !== "string")
    const place = tag === "code" && !inside ? 100 + MARKS.indexOf(tag) : depth
    let name = tag
    for (let count = 1; Object.hasOwn(around, name); count++) name = `${tag}#${count}`
    return spansOf(childrenOf(node), { ...around, [name]: part ? [place, props, part] : [place, props] })
  })
}

const nodeIn = ({ text, atom }: CrdtSpan): MdNode => text ?? (atom as MdNode)
/** How many of the marks of a text its place has room for. */
const marksIn = (span: CrdtSpan): number =>
  Math.min(Object.keys(span.marks).length, MARKS_MAX, DEPTH_MAX - 1 - heightOf(nodeIn(span)))

interface Mark {
  tag: string
  props: MdProps
  key: string
}

/** The marks of a text, the outermost first. */
const marksOf = (marks: Readonly<Record<string, unknown>>): Mark[] =>
  Object.entries(marks)
    .map(([name, value]) => {
      const tag = name.split("#")[0]!
      const [place, props, part] = value as [number, MdProps, number?]
      return { tag, props, place, key: `${part ?? 0} ${name} ${propsKey(props)}` }
    })
    .sort((a, b) => a.place - b.place || MARKS.indexOf(a.tag) - MARKS.indexOf(b.tag) || (a.key < b.key ? -1 : 1))

/** The text of a block as inline nodes. */
export function inlineOf(text: readonly CrdtSpan[]): MdNode[] {
  const nodesOf = (runs: ReadonlyArray<{ node: MdNode; marks: Mark[] }>): MdNode[] => {
    const nodes: MdNode[] = []
    for (let index = 0; index < runs.length;) {
      const { node, marks } = runs[index]!
      const [mark] = marks
      if (!mark) {
        const last = nodes.at(-1)
        if (typeof node === "string" && typeof last === "string") nodes[nodes.length - 1] = last + node
        else nodes.push(node)
        index++
        continue
      }
      let end = index + 1
      while (runs[end]?.marks[0]?.key === mark.key) end++
      nodes.push([
        mark.tag,
        mark.props,
        ...nodesOf(runs.slice(index, end).map((run) => ({ node: run.node, marks: run.marks.slice(1) }))),
      ])
      index = end
    }
    return nodes
  }
  return nodesOf(text.map((span) => ({ node: nodeIn(span), marks: marksOf(span.marks).slice(0, marksIn(span)) })))
}

/** What the document holds of a block or a frame beside its text and its place. */
export function bodyAttributes(one: BodyBlock): Record<string, unknown> {
  const { kind, tag, props, bare, blank, around, node, source, head, column } = one
  return {
    kind,
    ...(["list", "component", "text"].includes(kind) ? { tag } : {}),
    ...Object.fromEntries(Object.entries(props).map(([name, value]) => [`p.${name}`, value])),
    ...(bare ? { bare } : {}),
    ...(blank ? { blank } : {}),
    ...(around ? { around } : {}),
    ...(node === undefined ? {} : { node }),
    ...(source ? { source } : {}),
    ...(head ? { head } : {}),
    ...(column === undefined ? {} : { column }),
  }
}
const propsOf = (attrs: Attributes): MdProps =>
  Object.fromEntries(
    Object.entries(attrs).flatMap(([key, value]) => (key.startsWith("p.") ? [[key.slice(2), value]] : [])),
  ) as MdProps

const made = (kind: BodyBlock["kind"], tag: string, props: MdProps = {}, rest: Partial<BodyBlock> = {}): BodyBlock => ({
  id: "",
  kind,
  tag,
  props,
  ...rest,
})
/** The text of a frame that holds nothing, so that it is there. */
const filler = (kind: FrameKind) => made("text", "p", {}, kind === "item" ? { text: [], bare: true } : { text: [] })

/** Nodes of an AST as blocks without ids. */
export function blocksOf(nodes: readonly MdNode[], around: "body" | FrameKind = "body", depth = 0): BodyBlock[] {
  const blocks: BodyBlock[] = []
  let run: MdNode[] = []
  const flush = () => {
    if (!run.some((node) => typeof node === "string" || INLINE.has(node[0])))
      blocks.push(...run.map((node) => blockOf(node as MdElement, around, depth)))
    else if (around === "body" || around === "quote") blocks.push(...run.map((node) => made("kept", "", {}, { node })))
    else {
      const image = imageIn(run)
      const text = spansOf(run)
      blocks.push(
        image
          ? made("image", "img", image[1], { bare: true })
          : made("text", "p", {}, { text, bare: true, ...(isEmpty(text) ? { blank: true } : {}) }),
      )
    }
    run = []
  }
  for (const node of nodes) {
    if (typeof node === "string" || INLINE.has(node[0]) || node[0] === "html" || isComponent(node[0])) {
      run.push(node)
      continue
    }
    flush()
    blocks.push(blockOf(node, around, depth))
  }
  flush()
  return blocks
}

function blockOf(node: MdElement, around: "body" | FrameKind, depth: number): BodyBlock {
  const [tag, props] = node
  const children = childrenOf(node)
  const kept = () => made("kept", "", {}, { node })
  const frame = (kind: FrameKind, name: string, own: MdProps, nodes: readonly MdNode[], at: number) => {
    const blocks = blocksOf(nodes, kind, at)
    return made(kind, name, own, { blocks: blocks.length ? blocks : [filler(kind)] })
  }
  if (TEXT.test(tag)) {
    const image = tag === "p" ? imageIn(children) : undefined
    if (image) return made("image", "img", image[1], Object.keys(props).length ? { around: props } : {})
    const text = spansOf(children)
    const isBlank = tag === "p" && isEmpty(text) && !Object.keys(props).length
    return made("text", tag, props, { text, ...(isBlank ? { blank: true } : {}) })
  }
  if (tag === "pre") {
    const text = codeOf(node).replace(/\n$/, "")
    const isPlain = canonical(children) === canonical(codeNodes(text))
    return made("code", tag, props, {
      text: text === "" ? [] : [{ text, marks: {} }],
      ...(isPlain ? {} : { source: children }),
    })
  }
  if (tag === "hr" && !children.length) return made("rule", tag, props)
  if (isComponent(tag) && depth < FRAMES_MAX) return frame("component", tag, props, children, depth + 1)
  if (tag === "template" && around === "component" && depth < FRAMES_MAX)
    return frame("slot", tag, props, children, depth + 1)
  if (tag === "blockquote" && depth < FRAMES_MAX) return frame("quote", tag, props, children, depth + 1)
  if ((tag === "ul" || tag === "ol") && depth + 1 < FRAMES_MAX && children.length) {
    const items = children.filter((child) => isTag(child, "li")) as MdElement[]
    if (items.length === children.length)
      return made("list", tag, props, {
        blocks: items.map((item) => frame("item", "li", item[1], childrenOf(item), depth + 2)),
      })
  }
  return (tag === "table" && depth + 2 < FRAMES_MAX && tableOf(node)) || kept()
}

/** A table whose rows have the same columns and whose parts have no props; `undefined` for any other. */
function tableOf(node: MdElement): BodyBlock | undefined {
  const parts = childrenOf(node) as MdElement[]
  const rows = parts.flatMap((part) =>
    (childrenOf(part) as MdElement[]).map((row) => ({ isHead: part[0] === "thead", row })),
  )
  const width = rows[0]?.row.length
  const isRegular =
    parts
      .map(([tag]) => tag)
      .join(" ")
      .match(/^(?:thead)?(?: ?tbody)?$/) &&
    parts.every(([, props]) => !Object.keys(props).length) &&
    rows.every(
      ({ row, isHead }) => row.length === width && childrenOf(row).every((cell) => isTag(cell, isHead ? "th" : "td")),
    )
  if (!isRegular) return undefined
  return made("table", "table", node[1], {
    blocks: rows.map(({ row, isHead }) =>
      made("row", "tr", row[1], {
        ...(isHead ? { head: true } : {}),
        blocks: (childrenOf(row) as MdElement[]).map(([tag, props, ...children], index) =>
          made("cell", tag, props, { column: `c${index}`, text: spansOf(children as MdNode[]) }),
        ),
      }),
    ),
  })
}

const codeNodes = (text: string): MdNode[] => [text === "" ? ["code", {}] : ["code", {}, `${text}\n`]]

/** The nodes of a block; Markdown has no paragraph without text and props, and no image without an address. */
export function nodesOf(one: BodyBlock): MdNode[] {
  const { kind, tag, props, text = [], blocks = [], bare } = one
  switch (kind) {
    case "kept":
      return one.node === undefined ? [] : [one.node]
    case "rule":
      return [[tag, props]]
    case "image":
      if (props.src === undefined || props.src === "") return []
      return bare ? [[tag, props]] : [["p", one.around ?? {}, [tag, props]]]
    case "code": {
      const code = textOf(text)
      const isSame = one.source && codeOf([tag, props, ...one.source]).replace(/\n$/, "") === code
      return [[tag, props, ...(isSame ? one.source! : codeNodes(code))]]
    }
    case "text":
      if (tag === "p" && isEmpty(text) && !one.blank && !Object.keys(props).length) return []
      return bare ? inlineOf(text) : [[tag, props, ...inlineOf(text)]]
    case "cell":
      return [[tag, props, ...inlineOf(text)]]
    case "table": {
      const part = (name: string, rows: BodyBlock[]): MdNode[] =>
        rows.length ? [[name, {}, ...rows.flatMap(nodesOf)]] : []
      return [
        [
          tag,
          props,
          ...part(
            "thead",
            blocks.filter(({ head }) => head),
          ),
          ...part(
            "tbody",
            blocks.filter(({ head }) => !head),
          ),
        ],
      ]
    }
    default:
      return [[tag, props, ...blocks.flatMap(nodesOf)]]
  }
}

/** The changes a document of `body` starts with, the same wherever they are made. */
export function documentFrom(body: MdRoot): CrdtOp[] {
  return new CrdtDocument(CRDT_BASE).edit((draft) => {
    if (Object.keys(body[1]).length) draft.set("", bodyPropsOf(body))
    const leaves: Array<{ attrs: Attributes; in: string; text: readonly CrdtSpan[] }> = []
    const read = (one: BodyBlock, within: string): void => {
      if (!one.blocks) return void leaves.push({ attrs: bodyAttributes(one), in: within, text: one.text ?? [] })
      const id = draft.frame(bodyAttributes(one), within)
      for (const child of one.blocks) read(child, id)
    }
    for (const one of blocksOf(childrenOf(body))) read(one, "")
    draft.add(undefined, leaves)
  }).ops
}
const bodyPropsOf = ([, props]: MdRoot) =>
  Object.fromEntries(Object.entries(props).map(([name, value]) => [`p.${name}`, value]))

interface Frame {
  id: string
  kind: FrameKind
  attrs: Attributes
}

const FRAME_TAGS: Readonly<Record<string, string>> = {
  item: "li",
  quote: "blockquote",
  table: "table",
  row: "tr",
  slot: "template",
}
const LEAF_TAGS: Readonly<Record<string, string>> = { cell: "td", code: "pre", rule: "hr", image: "img", kept: "" }

/** The element of a block or a frame; a tag of another kind is none, and `undefined` is a component without a name. */
function tagOf({ kind, tag }: Attributes): string | undefined {
  if (kind === "list") return tag === "ol" ? "ol" : "ul"
  if (kind === "component") return typeof tag === "string" && isComponent(tag) ? tag : undefined
  return FRAME_TAGS[String(kind)] ?? LEAF_TAGS[String(kind)] ?? (typeof tag === "string" && TEXT.test(tag) ? tag : "p")
}

/** Whether a site is the server's own: what it wrote was in a stored body. */
const isServer = (site: string) => !site.includes(".")

/** Says of each value a member wrote whether a save takes it. */
function savedValues(document: CrdtDocument): (one: CrdtWritten) => boolean {
  const tags = new Map<string, string | undefined>()
  for (const { id, attrs } of document.blocks()) tags.set(id, tagOf(attrs))
  for (const [id, { attrs }] of document.frames()) if (id !== "") tags.set(id, tagOf(attrs))
  const known = new Map<unknown, boolean>()
  const isSaved = ({ what, id, key, value }: CrdtWritten): boolean => {
    if (what === "mark") {
      const tag = key.split("#")[0]!
      if (!MARKS.includes(tag) || !Array.isArray(value) || typeof value[0] !== "number" || !isRecord(value[1]))
        return false
      return isSavedNode([tag, value[1] as MdProps])
    }
    if (what === "atom")
      return isElement(value) && isInlineNode(value) && isSavedNode(value) && heightOf(value) <= MARKS_MAX
    const tag = tags.get(id) ?? ""
    if (key.startsWith("p.")) return isSavedProp(tag, key.slice(2), value)
    if (key === "around")
      return isRecord(value) && Object.entries(value).every(([name, one]) => isSavedProp("p", name, one))
    if (key === "node") return isElement(value) && isSavedNode(value) && heightOf(value) <= MARKS_MAX
    if (key === "bare" || key === "head") return value === true
    if (key === "column") return typeof value === "string"
    return key !== "source" && key !== "blank"
  }
  return (one) => {
    if (isServer(one.site)) return true
    // One value stands in each letter of the text it was written for.
    const isShared = typeof one.value === "object" && one.value !== null && one.what !== "start" && one.what !== "frame"
    const before = isShared ? known.get(one.value) : undefined
    if (before !== undefined) return before
    const is = isSaved(one)
    if (isShared) known.set(one.value, is)
    return is
  }
}
const isInlineNode = ([tag]: MdElement) => tag === "img" || tag === "br" || MARKS.includes(tag) || isComponent(tag)

/**
 * The body a document holds, with everything mended that changes made at once can leave behind: it has the shape a save takes, whatever the
 * document is, and is the same for two copies of it. It reads the document alone, so the editor and the server see one body.
 */
export function bodyView(document: CrdtDocument): BodyBlock {
  const takes = savedValues(document)
  const frames = document.frames(takes)
  const root = made("body", "root", propsOf(frames.get("")!.attrs), { blocks: [] })

  const chains = new Map<string, readonly Frame[]>([["", []]])
  const depthOf = (chain: readonly Frame[]) => chain.reduce((depth, { kind }) => depth + (DEPTHS[kind] ?? 1), 0)
  /** The frames `id` stands in and itself, the outermost first, without those in a place that does not take them. */
  const chainOf = (id: string): readonly Frame[] => {
    const path: string[] = []
    let one = id
    while (!chains.has(one)) {
      const frame = frames.get(one)
      if (!frame) chains.set(one, [])
      else {
        path.push(one)
        one = frame.in
      }
    }
    let chain = chains.get(one)!
    for (const each of path.toReversed()) {
      const { attrs, isOver } = frames.get(each)!
      const kind = attrs.kind as FrameKind
      const isTaken =
        !isOver &&
        TAKES[chain.at(-1)?.kind ?? "body"].includes(kind) &&
        tagOf(attrs) !== undefined &&
        depthOf(chain) + (DEPTHS[kind] ?? 1) <= FRAMES_MAX
      if (isTaken) chain = [...chain, { id: each, kind, attrs }]
      chains.set(each, chain)
    }
    return chain
  }

  const shown = new Map<string, BodyBlock>()
  const last: Last = new Map([[root, undefined]])
  for (const { id, in: within, attrs, text } of document.blocks(takes)) {
    const kind = (Object.hasOwn(LEAF_TAGS, String(attrs.kind)) ? attrs.kind : "text") as LeafKind
    const tag = tagOf({ ...attrs, kind })!
    const typed = text.reduce((most, span) => Math.max(most, 1 + heightOf(nodeIn(span)) + marksIn(span)), 2)
    const height =
      kind === "kept"
        ? Math.max(heightOf((attrs.node as MdNode | undefined) ?? ""), text.length ? typed : 0)
        : kind === "code" && Array.isArray(attrs.source)
          ? heightOf([tag, {}, ...(attrs.source as MdNode[])])
          : typed
    let chain = chainOf(within)
    while (chain.length && depthOf(chain) + height > DEPTH_MAX) chain = chain.slice(0, -1)
    const isCell = kind === "cell" && chain.at(-1)?.kind === "row"
    if (!isCell) while (chain.length && !isFlow(chain.at(-1)!.kind)) chain = chain.slice(0, -1)

    let from = chain.length
    while (from && !shown.has(chain[from - 1]!.id)) from--
    let at = from ? shown.get(chain[from - 1]!.id)! : root
    for (const frame of chain.slice(from)) {
      const before = at.blocks!.at(-1)
      const isPart = frame.kind === "list" || frame.kind === "quote"
      if (isPart && before?.id === frame.id && before.blocks) {
        at = before
        continue
      }
      const own: BodyBlock = {
        id: frame.id,
        kind: frame.kind,
        tag: tagOf(frame.attrs)!,
        props: propsOf(frame.attrs),
        blocks: [],
        ...(frame.kind === "row" && frame.attrs.head ? { head: true } : {}),
      }
      at.blocks!.push(own)
      last.set(at, own)
      if (!isPart) shown.set(frame.id, own)
      at = own
    }
    const leaf = { id, kind: kind === "cell" && !isCell ? ("text" as const) : kind, tag, attrs, text }
    for (const one of looseIn(leaf, at, last.get(at), document)) {
      at.blocks!.push(one)
      if (nodesOf(one).length) last.set(at, one)
    }
  }
  const left = { cells: NODES_MAX }
  shaped(root, new Map(), left)
  return left.cells < 0 ? { ...root, isOver: true } : root
}

/** The last block in each frame that is stored as something. */
type Last = Map<BodyBlock, BodyBlock | undefined>

/** A block as it is shown in `at`, and behind one that holds no text the text somebody typed in it. */
function looseIn(
  {
    id,
    kind,
    tag,
    attrs,
    text,
  }: { id: string; kind: LeafKind; tag: string; attrs: Attributes; text: readonly CrdtSpan[] },
  at: BodyBlock,
  before: BodyBlock | undefined,
  document: CrdtDocument,
): BodyBlock[] {
  const props = propsOf(attrs)
  const isBare = attrs.bare === true && ["item", "component", "slot"].includes(at.kind) && !before?.bare
  const bare = isBare ? { bare: true as const } : {}
  if (kind === "text") {
    const isText = TEXT.test(tag)
    const own = isText ? props : {}
    const isBlank = attrs.blank === true && isEmpty(text) && [...document.sitesIn(id)].every(isServer)
    return [{ id, kind, tag: isText ? tag : "p", props: own, text, ...bare, ...(isBlank ? { blank: true } : {}) }]
  }
  if (kind === "cell") {
    const column = typeof attrs.column === "string" ? attrs.column : id
    return [{ id, kind, tag: at.head ? "th" : "td", props, text, column }]
  }
  if (kind === "code") {
    const plain = text.filter((one) => one.text !== undefined).map((one) => ({ text: one.text!, marks: {} }))
    return [
      {
        id,
        kind,
        tag,
        props,
        text: plain,
        ...(Array.isArray(attrs.source) ? { source: attrs.source as MdNode[] } : {}),
      },
    ]
  }
  // A slot that is kept as it is stands in a component alone.
  const isLost = kind === "kept" && isElement(attrs.node) && attrs.node[0] === "template" && at.kind !== "component"
  const one: BodyBlock =
    kind === "kept"
      ? { id, kind, tag, props: {}, ...(attrs.node === undefined || isLost ? {} : { node: attrs.node as MdNode }) }
      : kind === "image"
        ? { id, kind, tag, props, ...bare, ...(attrs.around ? { around: attrs.around as MdProps } : {}) }
        : { id, kind, tag, props }
  return isEmpty(text) ? [one] : [one, { id, kind: "text", tag: "p", props: {}, text }]
}

/** Gives the tables in `one` their columns, and the later parts of a numbered list their first number. */
function shaped(one: BodyBlock, counts: Map<string, number>, left: { cells: number }): void {
  if (one.kind === "table") return columned(one, left)
  if (one.kind === "list" && one.tag === "ol") {
    const before = counts.get(one.id) ?? 0
    if (before) one.props = { ...one.props, start: (Number(one.props.start ?? 1) || 0) + before }
    counts.set(one.id, before + one.blocks!.length)
  }
  for (const child of one.blocks ?? []) shaped(child, counts, left)
}

/**
 * A table has the columns of its first row, and behind them one for each other column that still has text. `left` is how many cells the body
 * has room for; past it none is made.
 */
function columned(table: BodyBlock, left: { cells: number }): void {
  const rows = [...table.blocks!.filter(({ head }) => head), ...table.blocks!.filter(({ head }) => !head)]
  const byRow = rows.map((row) => {
    const cells = new Map<string, BodyBlock>()
    const counts = new Map<string, number>()
    for (const cell of row.blocks!) {
      let column = cell.column!
      let count = counts.get(column) ?? 0
      while (cells.has(column)) column = `${cell.column}#${++count}`
      counts.set(cell.column!, count)
      cells.set(column, { ...cell, column })
    }
    return cells
  })
  const first = new Set(rows[0]!.blocks!.map((cell) => cell.column!))
  const columns = [...first]
  for (const cells of byRow)
    for (const [column, { text }] of cells)
      if (!first.has(column) && !isEmpty(text)) {
        first.add(column)
        columns.push(column)
      }
  const heads = byRow[0]!
  left.cells -= rows.length * columns.length
  if (left.cells < 0) return
  table.blocks = rows.map((row, index) => ({
    ...row,
    blocks: columns.map((column) => {
      const cell = byRow[index]!.get(column)
      if (cell) return cell
      const align = heads.get(column)?.props.align
      const props: MdProps = align === undefined ? {} : { align }
      return { id: row.id, kind: "cell", tag: row.head ? "th" : "td", props, text: [], column, isMissing: true }
    }),
  }))
}

/** The AST of the body a document holds. */
export function bodyOf(document: CrdtDocument): MdRoot {
  return nodesOf(bodyView(document))[0] as MdRoot
}

/** How long a body is at least as it is stored, told without writing it out: one long value may stand in many of its texts. */
export function bodySize(node: MdNode): number {
  return typeof node === "string"
    ? node.length
    : childrenOf(node).reduce((size: number, child) => size + bodySize(child), propsLength(node[1]))
}
const propsLength = once((props) => jsonOf(props).length)

function whole(node: MdNode): MdNode {
  if (typeof node === "string") return node
  const children: MdNode[] = []
  for (const child of childrenOf(node).map(whole)) {
    const last = children.at(-1)
    if (typeof child === "string" && typeof last === "string") children[children.length - 1] = last + child
    else if (child !== "") children.push(child)
  }
  return [node[0], node[1], ...children]
}
const saidBy = once((node) => canonical(whole(node as MdElement)))
const said = (node: MdNode) => (typeof node === "string" ? node : saidBy(node))

/** Whether two bodies say the same, whatever the order of their keys and the parts of their texts. */
export const isSameBody = (a: MdRoot, b: MdRoot): boolean => said(a) === said(b)

/** `body` with each node of `known` in place of the one that says the same, so what nobody changed stays as it is written there. */
export function withNodesOf(body: MdRoot, known: readonly MdNode[]): MdRoot {
  const own = new Map(known.map((node) => [said(node), node]))
  return ["root", body[1], ...childrenOf(body).map((node) => own.get(said(node)) ?? node)]
}

const WORDS = /[\p{L}\p{N}\p{M}_]+/gu
const allText = (one: BodyBlock): string => (one.blocks ? one.blocks.map(allText).join(" ") : textOf(one.text))
const keyOf = (one: BodyBlock) => `${one.kind} ${canonical(nodesOf(one))}`

/** For each of `news` the one of `olds` it is: the equal ones in their order, and between them the most alike of one kind. */
function aligned(olds: readonly BodyBlock[], news: readonly BodyBlock[], isAny = false): Array<BodyBlock | undefined> {
  const found = crdtMatched(olds.map(keyOf), news.map(keyOf), () => undefined)
  const words = new Map<BodyBlock, Set<string>>()
  const wordsOf = (one: BodyBlock) => {
    let own = words.get(one)
    if (!own) words.set(one, (own = new Set(allText(one).match(WORDS))))
    return own
  }
  const likeness = (a: BodyBlock, b: BodyBlock): number => {
    if (a.kind !== b.kind || a.kind === "kept" || a.kind === "rule") return 0
    if (a.kind === "component" && a.tag !== b.tag) return 0
    if (isAny || a.kind === "image") return ALIKE
    const [own, other] = [wordsOf(a), wordsOf(b)]
    const most = Math.max(own.size, other.size)
    return most ? [...own].filter((word) => other.has(word)).length / most : ALIKE
  }
  let from = 0
  let last = 0
  for (let index = 0; index <= news.length; index++) {
    if (index < news.length && found[index] === undefined) continue
    const [gap, to] = [news.slice(from, index), found[index] ?? olds.length]
    const old = olds.slice(last, to)
    if (gap.length && old.length && gap.length * old.length <= PAIRS_MAX) {
      const row = gap.length + 1
      const best = new Float64Array((old.length + 1) * row)
      const like = old.map((a) => gap.map((b) => likeness(a, b)))
      for (let x = old.length - 1; x >= 0; x--)
        for (let y = gap.length - 1; y >= 0; y--)
          best[x * row + y] = Math.max(
            best[(x + 1) * row + y]!,
            best[x * row + y + 1]!,
            like[x]![y]! >= ALIKE ? best[(x + 1) * row + y + 1]! + like[x]![y]! : 0,
          )
      for (let x = 0, y = 0; x < old.length && y < gap.length;) {
        const now = best[x * row + y]!
        if (like[x]![y]! >= ALIKE && now === best[(x + 1) * row + y + 1]! + like[x]![y]!) found[from + y++] = last + x++
        else if (now === best[(x + 1) * row + y]!) x++
        else y++
      }
    }
    from = index + 1
    last = to + 1
  }
  return found.map((index) => (index === undefined ? undefined : olds[index]))
}

/** The blocks of the document in `one`, in order. */
const leavesIn = (one: BodyBlock): string[] =>
  one.blocks ? one.blocks.flatMap(leavesIn) : one.isMissing ? [] : [one.id]

/**
 * Writes the difference between `body`, which somebody saved without the document, and the body `document` holds, as changes of its site:
 * block by block and word by word, so what others typed and did not save yet stays beside it.
 */
export function mergeBody(document: CrdtDocument, body: MdRoot): CrdtOp[] {
  const view = bodyView(document)
  return document.edit((draft) => mergeInto(draft, view, body, document.site)).ops
}

/** `mergeBody` as part of an edit of the document whose body is `view`; the columns it adds are named after `name`, which no other edit has. */
export function mergeInto(draft: CrdtDraft, view: BodyBlock, body: MdRoot, name: string): void {
  const before = Object.fromEntries(Object.keys(view.props).map((key) => [`p.${key}`, undefined]))
  draft.set("", { ...before, ...bodyPropsOf(body) })
  new Merge(draft, name).blocks(view.blocks!, blocksOf(childrenOf(body)), "")
}

/** The blocks in `one` that are no frame, in order. */
export const leavesOf = (one: BodyBlock): BodyBlock[] => (one.blocks ? one.blocks.flatMap(leavesOf) : [one])

/**
 * Adds `blocks`, without ids, behind the block `after` of the document, or before every other, in the frame `within`. The columns of their tables
 * are named after `name`, which no other edit has. Gives the id of each of their `leavesOf`.
 */
export function addBlocks(
  draft: CrdtDraft,
  blocks: readonly BodyBlock[],
  { after, within, name }: { after: string | undefined; within: string; name: string },
): string[] {
  const leaves: CrdtNewBlock[] = []
  let columns = 0
  const read = (one: BodyBlock, frame: string, names?: ReadonlyMap<string | undefined, string>): void => {
    if (!one.blocks) {
      const column = one.column === undefined ? {} : { column: names?.get(one.column) ?? one.column }
      return void leaves.push({ attrs: bodyAttributes({ ...one, ...column }), in: frame, text: one.text ?? [] })
    }
    const id = draft.frame(bodyAttributes(one), frame)
    const own =
      one.kind === "table"
        ? new Map(one.blocks[0]!.blocks!.map(({ column }) => [column, `${name}.${columns++}`]))
        : names
    for (const child of one.blocks) read(child, id, own)
  }
  for (const one of blocks) read(one, within)
  return leaves.length ? draft.add(after, leaves) : []
}

/** The part of `text` from `from` to `to`. */
export function partOf(text: readonly CrdtSpan[], from: number, to = Infinity): CrdtSpan[] {
  let at = 0
  return text.flatMap((span) => {
    const start = at
    at += span.text?.length ?? 1
    if (at <= from || start >= to) return []
    return span.text === undefined
      ? [span]
      : [{ ...span, text: span.text.slice(Math.max(from - start, 0), to - start) }]
  })
}

interface LookedUnit {
  key: string
  look: string
  width: number
  span: CrdtSpan
}
/** How the marks of a text show, whatever the document calls them. */
const lookOf = (marks: Readonly<Record<string, unknown>>) =>
  marksOf(marks)
    .map(({ tag, props }) => `${tag} ${propsKey(props)}`)
    .join(" ")
const lookedUnits = (text: readonly CrdtSpan[]): LookedUnit[] =>
  text.flatMap((span): LookedUnit[] => {
    const look = lookOf(span.marks)
    if (span.text === undefined) return [{ key: `\uFFFC${propsKey(span.atom as object)}`, look, width: 1, span }]
    return [...span.text].map((one) => ({ key: one, look, width: one.length, span: { text: one, marks: span.marks } }))
  })
/** What two texts that show the same have in common, whatever the document calls their marks. */
export const lookOfText = (text: readonly CrdtSpan[]): string =>
  JSON.stringify(
    lookedUnits(text).reduce<Array<[key: string, look: string]>>((runs, { key, look }) => {
      const last = runs.at(-1)
      if (last?.[1] === look) last[0] += key
      else runs.push([key, look])
      return runs
    }, []),
  )
const isSameUnit = (a: LookedUnit, b: LookedUnit) => a.key === b.key && a.look === b.look
const widthOf = (units: readonly { width: number }[]) => units.reduce((sum, { width }) => sum + width, 0)

/** `units` with the marks of one of `beside` where they show the same, so a text goes on with those it stands in. */
const markedAs = (units: readonly LookedUnit[], beside: ReadonlyArray<LookedUnit | undefined>): LookedUnit[] =>
  units.map((unit) => {
    const like = beside.find((one) => one?.look === unit.look)
    return like ? { ...unit, span: { ...unit.span, marks: like.span.marks } } : unit
  })

/** Gives the units of a text, from `from` to `to`, the marks of `now` in place of `was`. */
function remark(draft: CrdtDraft, id: string, [from, to]: [number, number], was: CrdtSpan, now: CrdtSpan): void {
  const left = marksOf(now.marks).map(({ tag, props }) => ({ tag, props, key: `${tag} ${propsKey(props)}` }))
  for (const [name, value] of Object.entries(was.marks)) {
    const key = `${name.split("#")[0]} ${propsKey((value as [number, MdProps])[1])}`
    const at = left.findIndex((one) => one.key === key)
    if (at === -1) draft.mark(id, from, to, name, undefined)
    else left.splice(at, 1)
  }
  for (const { tag, props } of left) {
    const { name, value } = bodyMark(tag, props)
    draft.mark(id, from, to, name, value)
  }
}

/**
 * Makes the text `old` of the block `id` what `now` says: new marks on the same text, else one edit in one place, the one that ends at `caret`
 * where several would do.
 */
export function editText(
  draft: CrdtDraft,
  id: string,
  old: readonly CrdtSpan[],
  now: readonly MdNode[],
  caret?: number,
): void {
  const [was, is] = [lookedUnits(old), lookedUnits(spansOf(now))]
  if (was.length === is.length && was.every(({ key }, index) => key === is[index]!.key)) {
    for (let index = 0, at = 0; index < was.length;) {
      const [own, next] = [was[index]!, is[index]!]
      const from = at
      do at += was[index++]!.width
      while (was[index]?.span.marks === own.span.marks && is[index]?.look === next.look)
      if (own.look !== next.look) remark(draft, id, [from, at], own.span, next.span)
    }
    return
  }
  const least = Math.min(was.length, is.length)
  const isSameEnd = (count: number) => isSameUnit(was[was.length - 1 - count]!, is[is.length - 1 - count]!)
  const behind = caret === undefined ? Infinity : widthOf(is) - caret
  let end = 0
  for (let right = 0; end < least && isSameEnd(end); end++) {
    right += is[is.length - 1 - end]!.width
    if (right > behind) break
  }
  let start = 0
  while (start < least - end && isSameUnit(was[start]!, is[start]!)) start++
  while (end < least - start && isSameEnd(end)) end++
  const from = widthOf(was.slice(0, start))
  const to = from + widthOf(was.slice(start, was.length - end))
  const added = markedAs(is.slice(start, is.length - end), [was[start - 1], ...was.slice(start, was.length - end + 1)])
  if (to > from) draft.cut(id, from, to)
  if (added.length) draft.type(id, from, spansIn(added))
}

class Merge {
  readonly #draft: CrdtDraft
  /** What the columns it adds are named after. */
  readonly #name: string
  /** The block before the place that is written next. */
  #after: string | undefined
  #columns = 0

  constructor(draft: CrdtDraft, name: string) {
    this.#draft = draft
    this.#name = name
  }

  blocks(olds: readonly BodyBlock[], news: readonly BodyBlock[], within: string): void {
    // A paragraph no body stores is one somebody is about to type in.
    const stored = olds.filter((one) => nodesOf(one).length > 0)
    const own = stored.length ? stored : olds
    const pairs = aligned(own, news)
    const kept = new Set(pairs)
    for (const [index, one] of news.entries()) {
      const old = pairs[index]
      if (old) this.#one(old, one)
      else this.#add(one, within)
    }
    if (stored.length) for (const one of stored) if (!kept.has(one)) this.#remove(one)
  }

  #one(old: BodyBlock, one: BodyBlock): void {
    this.#attributes(old, one)
    if (one.kind === "table") this.#table(old, one)
    else if (one.blocks) this.blocks(old.blocks!, one.blocks, old.id)
    else {
      this.#text(old.id, old.text ?? [], one.text ?? [])
      this.#after = old.id
    }
  }

  #attributes(old: BodyBlock, one: BodyBlock): void {
    const [before, now] = [bodyAttributes(old), bodyAttributes(one)]
    const changed = [...new Set([...Object.keys(before), ...Object.keys(now)])].filter(
      (key) => key !== "kind" && key !== "column" && canonical(before[key]) !== canonical(now[key]),
    )
    this.#draft.set(old.id, Object.fromEntries(changed.map((key) => [key, now[key]])))
  }

  #add(one: BodyBlock, within: string): void {
    this.#after = addBlocks(this.#draft, [one], { after: this.#after, within, name: this.#column() }).at(-1)
  }

  #remove(one: BodyBlock): void {
    for (const id of new Set(leavesIn(one))) this.#draft.remove(id)
  }

  #column(): string {
    return `${this.#name}.${this.#columns++}`
  }

  #table(old: BodyBlock, one: BodyBlock): void {
    const columnsOf = (table: BodyBlock) =>
      table.blocks![0]!.blocks!.map(({ column, kind, tag }, index) => ({
        ...made(kind, tag, {}, { column: column! }),
        text: table.blocks!.map((row) => ({ text: `${textOf(row.blocks![index]?.text)}\n`, marks: {} })),
      }))
    const [olds, news] = [columnsOf(old), columnsOf(one)]
    const pairs = aligned(olds, news, olds.length === news.length)
    const names = pairs.map((pair) => pair?.column ?? this.#column())
    const gone = new Set(olds.filter((each) => !pairs.includes(each)).map(({ column }) => column))
    const rows = aligned(old.blocks!, one.blocks!)
    const kept = new Set(rows)
    for (const [index, row] of one.blocks!.entries()) {
      const was = rows[index]
      const cells = row.blocks!.map((cell, at) => ({ ...cell, column: names[at]! }))
      if (!was) {
        this.#add({ ...row, blocks: cells }, old.id)
        continue
      }
      this.#attributes(was, row)
      for (const cell of cells) {
        const own = was.blocks!.find(({ column }) => column === cell.column)
        if (own && !own.isMissing) this.#one(own, cell)
        else if (!own || canonical(nodesOf(own)) !== canonical(nodesOf(cell))) this.#add(cell, was.id)
      }
      for (const cell of was.blocks!) if (gone.has(cell.column) && !cell.isMissing) this.#draft.remove(cell.id)
    }
    for (const row of old.blocks!) if (!kept.has(row)) this.#remove(row)
  }

  /** Makes the text `old` of the block `id` `now`, the words both have as they are. */
  #text(id: string, old: readonly CrdtSpan[], now: readonly CrdtSpan[]): void {
    const [was, is] = [unitsOf(old), unitsOf(now)]
    const found = crdtMatched(
      was.map(({ key }) => key),
      is.map(({ key }) => key),
      (key) => (key.startsWith("\uFFFC") ? undefined : key),
    )
    const starts = was.map(() => 0)
    for (let index = 1; index < was.length; index++) starts[index] = starts[index - 1]! + was[index - 1]!.width
    const end = (was.at(-1)?.width ?? 0) + (starts.at(-1) ?? 0)
    let [from, to] = [is.length, was.length]
    for (let index = is.length - 1; index >= -1; index--) {
      const at = index < 0 ? -1 : found[index]
      if (at === undefined) continue
      const [start, stop] = [starts[at + 1] ?? end, starts[to] ?? end]
      if (stop > start) this.#draft.cut(id, start, stop)
      const added = spansIn(is.slice(index + 1, from))
      if (added.length) this.#draft.type(id, start, added)
      ;[from, to] = [index, at]
    }
    const marked = new Map<string, { from: number; to: number; value: unknown }>()
    const write = (name: string) => {
      const run = marked.get(name)
      if (run) this.#draft.mark(id, run.from, run.to, name, run.value)
      marked.delete(name)
    }
    let place = 0
    for (const [index, { span, width, marks }] of is.entries()) {
      const before = found[index] === undefined ? undefined : was[found[index]!]!
      const isOther = before !== undefined && before.marks !== marks
      const names = new Set([
        ...marked.keys(),
        ...(isOther ? Object.keys({ ...before.span.marks, ...span.marks }) : []),
      ])
      for (const name of names) {
        const run = marked.get(name)
        const value = span.marks[name]
        if (isOther && run && jsonOf(run.value) === jsonOf(value)) run.to = place + width
        else {
          write(name)
          if (isOther) marked.set(name, { from: place, to: place + width, value })
        }
      }
      if (before && span.text === undefined && canonical(before.span.atom) !== canonical(span.atom))
        this.#draft.hold(id, place, span.atom)
      place += width
    }
    for (const name of [...marked.keys()]) write(name)
  }
}

interface TextUnit {
  key: string
  width: number
  /** Its marks in their order, to compare. */
  marks: string
  span: CrdtSpan
}
const unitsOf = (text: readonly CrdtSpan[]): TextUnit[] =>
  text.flatMap((span): TextUnit[] => {
    const marks = marksOf(span.marks)
      .map(({ key }) => key)
      .join(" ")
    if (span.text === undefined) return [{ key: `\uFFFC${(span.atom as MdElement)[0]}`, width: 1, marks, span }]
    return [...span.text].map((one) => ({ key: one, width: one.length, marks, span: { text: one, marks: span.marks } }))
  })

/** Units side by side as the texts they are typed as. */
function spansIn(units: ReadonlyArray<{ span: CrdtSpan }>): CrdtSpan[] {
  const spans: CrdtSpan[] = []
  for (const { span } of units) {
    const last = spans.at(-1)
    if (span.text !== undefined && last?.text !== undefined && last.marks === span.marks) last.text += span.text
    else spans.push({ ...span })
  }
  return spans
}
