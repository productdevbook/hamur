/** Text with the same marks, or one value that stands in the text as a character does. A mark holds JSON. */
export interface CrdtSpan {
  text?: string
  atom?: unknown
  marks: Readonly<Record<string, unknown>>
}

/**
 * One node of a shared document: its attributes, its text and the nodes in it. A node that is given without the `id` of one that is there is a
 * new one, and `change` writes the id it gets into it.
 */
export interface CrdtNode {
  id?: string
  attrs: Readonly<Record<string, unknown>>
  text: readonly CrdtSpan[]
  nodes: readonly CrdtNode[]
  /** Its attributes, its text and what is in it are not read by `change`, which moves or removes the node as a whole. */
  sealed?: true
}

/** Units of a text side by side that one site made one after the other: the site, the stamp of the first and how many. */
type Range = [site: string, at: number, count: number]
/** A value that may be none: `[]`. */
type Maybe = [] | [value: unknown]

type Body =
  | { k: "node"; up: string; pos: string; a: Record<string, Maybe> }
  | { k: "place"; id: string; up: string; pos: string }
  | { k: "set"; id: string; a: Record<string, Maybe> }
  | { k: "gone"; id: string; v: boolean }
  | { k: "type"; id: string; after: string; t: string | { atom: unknown }; m?: Record<string, Maybe> }
  | { k: "cut"; id: string; r: Range[]; v: boolean }
  | { k: "mark"; id: string; r: Range[]; g: string; v: Maybe }

/**
 * A change of a shared document, as JSON. `s` is the site that made it, `l` its stamp, higher than every one the site knew, `p` the end of the
 * site's change before it, and `d` the ends of the changes of other sites it had read since.
 */
export type CrdtOp = { s: string; l: number; p: number; d?: Record<string, number> } & Body

/** How far the changes of each site are known: the stamp after its last one. */
export type CrdtVersion = Readonly<Record<string, number>>

/** What `undo` takes back. */
export type CrdtStep = ReadonlyArray<() => void>

interface Register<T> {
  l: number
  s: string
  v: T
  /** Set by an undo: which earlier value this is again, so the undo of the step before finds its own. */
  token?: string
}

interface Unit {
  l: number
  s: string
  /** One character; none for a value, which is the mark `""`. */
  text?: string
  next: Unit | undefined
  cut: Register<boolean> | undefined
  marks: Map<string, Register<Maybe>> | undefined
}

interface Item {
  id: string
  l: number
  s: string
  place: Register<{ up: string; pos: string }> | undefined
  gone: Register<boolean> | undefined
  attrs: Map<string, Register<Maybe>>
  start: Unit
  units: Map<string, Unit>
  view: CrdtNode | undefined
  isStale: boolean
}

interface Slot<T> {
  get(): Register<T> | undefined
  set(next: Register<T>): void
}

export const CRDT_ROOT = "root"
/** The site of what a document held when it was shared first, which every replica makes the same. */
const BASE = "0"
/** How deep the nodes of a document and the JSON of one value nest; what is deeper is not shown, and such a value is refused. */
const DEPTH_MAX = 100
/** The changes kept while one they follow is missing. */
const PENDING_MAX = 5000
/** The longest text one change of the log grows to as its site types on. */
const JOINED_MAX = 1000
/** The most comparisons made to find what two texts share; a longer one is replaced as a whole. */
const COMPARED_MAX = 1_000_000

const SITE = /^[\w.:-]{1,80}$/
const ID = /^(?:root|\d{1,16}@[\w.:-]{1,80})$/
const UNIT = /^(?:|\d{1,16}@[\w.:-]{1,80})$/
const DIGITS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
const POSITION = /^[0-9A-Za-z]+$/

const keyOf = ({ l, s }: { l: number; s: string }) => `${l}@${s}`
const isLater = (a: { l: number; s: string }, b: { l: number; s: string } | undefined) =>
  !b || a.l > b.l || (a.l === b.l && a.s > b.s)
const tokenOf = (register: Register<unknown> | undefined) => (register ? (register.token ?? keyOf(register)) : "")
const jsonOf = (value: unknown) => JSON.stringify(value)
const same = (a: unknown, b: unknown) => a === b || jsonOf(a) === jsonOf(b)
const widthOf = ({ text }: Unit) => text?.length ?? 1
/** The stamps a change takes: one for each unit it types, else one. */
const sizeOf = (op: CrdtOp) => (op.k === "type" && typeof op.t === "string" ? [...op.t].length : 1)
const endOf = (op: CrdtOp) => op.l + sizeOf(op)

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const isStamp = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0
const isText = (value: unknown): value is string => typeof value === "string" && value !== "" && value.isWellFormed()

function isShallow(value: unknown, left = DEPTH_MAX): boolean {
  if (typeof value !== "object" || value === null) return true
  return left > 0 && Object.values(value).every((one) => isShallow(one, left - 1))
}
const isMaybe = (value: unknown): value is Maybe => Array.isArray(value) && value.length < 2 && isShallow(value)
const isMaybes = (value: unknown) => isRecord(value) && Object.values(value).every(isMaybe)
const isRanges = (value: unknown) =>
  Array.isArray(value) &&
  value.every(
    (one) =>
      Array.isArray(one) && typeof one[0] === "string" && SITE.test(one[0]) && isStamp(one[1]) && isStamp(one[2]),
  )

/** Whether `value`, which another replica sent, is a change this code reads; one a later version made is not. */
export function isCrdtOp(value: unknown): value is CrdtOp {
  if (!isRecord(value)) return false
  const { k, s, l, p, d, id, up, pos, a, v, after, t, m, r, g } = value
  if (typeof s !== "string" || !SITE.test(s) || !isStamp(l) || !isStamp(p) || l < 1 || l < p) return false
  if (d !== undefined && !(isRecord(d) && Object.values(d).every(isStamp))) return false
  const isPlace = typeof up === "string" && ID.test(up) && typeof pos === "string" && POSITION.test(pos)
  if (k === "node") return isPlace && isMaybes(a)
  if (typeof id !== "string" || !ID.test(id)) return false
  switch (k) {
    case "place":
      return isPlace && id !== CRDT_ROOT
    case "set":
      return isMaybes(a)
    case "gone":
      return typeof v === "boolean" && id !== CRDT_ROOT
    case "type":
      return (
        typeof after === "string" &&
        UNIT.test(after) &&
        (isText(t) || (isRecord(t) && "atom" in t && isShallow(t))) &&
        (m === undefined || (isMaybes(m) && !("" in (m as object))))
      )
    case "cut":
      return isRanges(r) && typeof v === "boolean"
    case "mark":
      return isRanges(r) && typeof g === "string" && isMaybe(v) && (g !== "" || v.length === 1)
    default:
      return false
  }
}

/** The part of `op` from the stamp `from` to `to`, `undefined` for none: a site's text in one change may be known in part. */
function partOf(op: CrdtOp, from: number, to = Infinity): CrdtOp | undefined {
  const end = endOf(op)
  if (end <= from || op.l >= to) return undefined
  if ((from <= op.l && end <= to) || op.k !== "type" || typeof op.t !== "string") return op
  const start = Math.max(from - op.l, 0)
  const t = [...op.t].slice(start, to - op.l).join("")
  if (!start) return { ...op, t }
  const { d: _, ...rest } = op
  return { ...rest, l: from, p: from, after: keyOf({ l: from - 1, s: op.s }), t }
}

/** A position after `low` and before `high`; the two are positions this made, the first lower, or none. */
function between(low: string, high: string | undefined): string {
  let out = ""
  for (let index = 0; ; index++) {
    const from = index < low.length ? DIGITS.indexOf(low[index]!) : 0
    const to = high !== undefined && index < high.length ? DIGITS.indexOf(high[index]!) : DIGITS.length
    // The next digit when nothing is behind, so a list that only grows at its end keeps short positions.
    if (to - from > 1)
      return out + DIGITS[high === undefined && index < low.length ? from + 1 : from + ((to - from) >> 1)]
    out += DIGITS[from]
    if (to > from) high = undefined
  }
}

/** Two digits of a site, so two that put a node in one place at once give it two positions; never a last `0`, which nothing fits before. */
function markOf(site: string): string {
  const hash = hashOf(site)
  return DIGITS[1 + (hash % 61)]! + DIGITS[1 + (Math.floor(hash / 61) % 61)]!
}

function hashOf(text: string): number {
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index++) hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193)
  return hash >>> 0
}

/** The indexes of the longest run of `keys` that rises, `undefined` ones left out. */
function rising(keys: ReadonlyArray<string | undefined>): Set<number> {
  const ends: number[] = []
  const before: Array<number | undefined> = []
  for (const [index, key] of keys.entries()) {
    if (key === undefined) continue
    let [low, high] = [0, ends.length]
    while (low < high) {
      const middle = (low + high) >> 1
      if (keys[ends[middle]!]! < key) low = middle + 1
      else high = middle
    }
    before[index] = ends[low - 1]
    ends[low] = index
  }
  const found = new Set<number>()
  for (let at = ends.at(-1); at !== undefined; at = before[at]) found.add(at)
  return found
}

/** A unit of a text that is given: a character, or a value as JSON. */
interface Given {
  text?: string
  atom?: string
  marks: Readonly<Record<string, unknown>>
}

const atomOf = (unit: Unit) => (unit.text === undefined ? jsonOf(unit.marks?.get("")?.v[0] ?? null) : undefined)

const WORD = /[\p{L}\p{N}\p{M}_]/u
/** The words of a text and each other unit of it, as where each starts. */
function wordsOf(texts: ReadonlyArray<string | undefined>): number[] {
  return texts.flatMap((text, index) => {
    const isInner =
      index > 0 &&
      text !== undefined &&
      WORD.test(text) &&
      texts[index - 1] !== undefined &&
      WORD.test(texts[index - 1]!)
    return isInner ? [] : [index]
  })
}

/** For each of `now` the index of the unit of `old` it is, with the words both have in their order. */
function matched(old: readonly string[], now: readonly string[], isText: (key: string) => string | undefined) {
  const found: Array<number | undefined> = now.map(() => undefined)
  let start = 0
  while (start < old.length && start < now.length && old[start] === now[start]) found[start] = start++
  let end = 0
  const least = Math.min(old.length, now.length) - start
  while (end < least && old[old.length - 1 - end] === now[now.length - 1 - end]) {
    end++
    found[now.length - end] = old.length - end
  }
  const [a, b] = [old.slice(start, old.length - end), now.slice(start, now.length - end)]
  if (!a.length || !b.length) return found
  const [from, to] = [wordsOf(a.map(isText)), wordsOf(b.map(isText))]
  if (from.length * to.length > COMPARED_MAX) return found
  const wordAt = (units: readonly string[], starts: readonly number[], index: number) =>
    units.slice(starts[index], starts[index + 1] ?? units.length)
  const [olds, news] = [from.map((_, at) => wordAt(a, from, at)), to.map((_, at) => wordAt(b, to, at))]
  const [oldKeys, newKeys] = [olds.map(jsonOf), news.map(jsonOf)]
  const row = newKeys.length + 1
  const common = new Uint32Array((oldKeys.length + 1) * row)
  for (let x = oldKeys.length - 1; x >= 0; x--)
    for (let y = newKeys.length - 1; y >= 0; y--)
      common[x * row + y] =
        oldKeys[x] === newKeys[y]
          ? common[(x + 1) * row + y + 1]! + 1
          : Math.max(common[(x + 1) * row + y]!, common[x * row + y + 1]!)
  for (let x = 0, y = 0; x < oldKeys.length && y < newKeys.length;) {
    if (oldKeys[x] === newKeys[y]) {
      for (const offset of olds[x]!.keys()) found[start + to[y]! + offset] = start + from[x]! + offset
      x++
      y++
    } else if (common[(x + 1) * row + y]! >= common[x * row + y + 1]!) x++
    else y++
  }
  return found
}

function rangesOf(units: readonly Unit[]): Range[] {
  const ranges: Range[] = []
  for (const { s, l } of units) {
    const last = ranges.at(-1)
    if (last && last[0] === s && last[1] + last[2] === l) last[2]++
    else ranges.push([s, l, 1])
  }
  return ranges
}

/** Puts each of `items` under what `key` gives for it, in order. */
function grouped<T>(items: Iterable<T>, key: (item: T) => string): T[][] {
  const groups = new Map<string, T[]>()
  for (const item of items) {
    const own = key(item)
    const group = groups.get(own)
    if (group) group.push(item)
    else groups.set(own, [item])
  }
  return [...groups.values()]
}

const WORDS = /[\p{L}\p{N}\p{M}_]+/gu
/** The least part of their words two nodes share to be taken for one that was edited. */
const ALIKE = 0.5
/** The most pairs of nodes compared to find those. */
const PAIRS_MAX = 10_000

/** JSON with the keys of each object in one order, as a database may give them in another. */
const sortedJson = (value: unknown) =>
  JSON.stringify(value, (_, one: unknown) =>
    isRecord(one) ? Object.fromEntries(Object.entries(one).sort(([a], [b]) => (a < b ? -1 : 1))) : one,
  )

/** What a node holds as text, without the ids: the same for two nodes with the same content. */
export function crdtContent(node: CrdtNode): string {
  const plain = ({ attrs, text, nodes }: CrdtNode): unknown => {
    const spans: Array<[marks: string, content: unknown, isText: boolean]> = []
    for (const { text: own, atom, marks } of text) {
      const key = sortedJson(marks)
      const last = spans.at(-1)
      if (own === undefined) spans.push([key, atom ?? null, false])
      else if (last?.[2] && last[0] === key) last[1] = `${last[1] as string}${own}`
      else if (own !== "") spans.push([key, own, true])
    }
    return [attrs, spans, nodes.map(plain)]
  }
  return sortedJson(plain(node))
}

/** A short text of letters, digits and `-`, the same for the same text. */
export const crdtHash = (text: string): string => `${text.length.toString(36)}-${hashOf(text).toString(36)}`

function wordsIn(node: CrdtNode, words = new Map<string, number>()): Map<string, number> {
  const text = node.text.map((one) => one.text ?? ` ${jsonOf(one.atom ?? null)} `).join("")
  for (const [word] of text.matchAll(WORDS)) words.set(word, (words.get(word) ?? 0) + 1)
  for (const child of node.nodes) wordsIn(child, words)
  return words
}

function likeness(a: ReadonlyMap<string, number>, b: ReadonlyMap<string, number>): number {
  let [shared, all] = [0, 0]
  for (const [word, count] of a) {
    all += count
    shared += Math.min(count, b.get(word) ?? 0)
  }
  for (const count of b.values()) all += count
  return all ? (2 * shared) / all : 0
}

/** A copy of `now` with the ids of the nodes of `was` it has again: those of the same content, then those that share most of their words. */
function aligned(was: CrdtNode | undefined, now: CrdtNode): CrdtNode {
  const olds = was?.nodes ?? []
  const oldTexts = olds.map(crdtContent)
  const newTexts = now.nodes.map(crdtContent)
  const places = matched(oldTexts, newTexts, () => undefined)
  const free = new Set(olds.keys())
  for (const place of places) if (place !== undefined) free.delete(place)
  const take = (index: number, place: number) => {
    places[index] = place
    free.delete(place)
  }
  const open = () => places.flatMap((place, index) => (place === undefined ? [index] : []))
  for (const index of open()) {
    const place = [...free].find((one) => oldTexts[one] === newTexts[index])
    if (place !== undefined) take(index, place)
  }
  if (free.size * open().length <= PAIRS_MAX) {
    const words = new Map([...free].map((place) => [place, wordsIn(olds[place]!)]))
    const pairs = open().flatMap((index) => {
      const own = wordsIn(now.nodes[index]!)
      return [...words].map(([place, others]) => ({ index, place, score: likeness(others, own) }))
    })
    for (const { index, place, score } of pairs.sort((a, b) => b.score - a.score))
      if (score >= ALIKE && places[index] === undefined && free.has(place)) take(index, place)
  }
  return {
    ...(was?.id === undefined ? {} : { id: was.id }),
    attrs: now.attrs,
    text: now.text,
    nodes: now.nodes.map((node, index) => {
      const place = places[index]
      return aligned(place === undefined ? undefined : olds[place], node)
    }),
  }
}

/** Whether `version` has every change `other` has. */
export const crdtCovers = (version: CrdtVersion, other: CrdtVersion): boolean =>
  Object.entries(other).every(([site, end]) => (version[site] ?? 0) >= end)

/**
 * One copy of a document that several edit at once: nodes with attributes, a text and nodes in them. Replicas that have the same changes hold the
 * same document, in whatever order and however often those came. Every unit of a text has an id of its own and a removed one stays as a mark of its
 * place, so what is typed beside it finds where it goes; an attribute, a mark, the place of a node and whether it is removed are the
 * last one written. A removed node is shown again while something is in it that its remover did not know.
 */
export class CrdtReplica {
  readonly site: string
  readonly #items = new Map<string, Item>()
  readonly #ends = new Map<string, number>()
  #runs = 0
  #clock = 1
  #log: CrdtOp[] = []
  /** Where the last change of each site is in the log. */
  readonly #last = new Map<string, number>()
  #pending: CrdtOp[] = []
  /** The ends the site's last change was made after. */
  #read: CrdtVersion = {}
  #made: CrdtOp[] = []
  #step: Array<() => void> | undefined
  #tree: CrdtNode | undefined
  #shown = new Map<string, CrdtNode>()

  /** `site` is another one for each replica: letters, digits and `_.:-`, 80 at most. */
  constructor(site: string) {
    this.site = site
    this.#items.set(CRDT_ROOT, itemOf(CRDT_ROOT, 0, ""))
  }

  /** A replica that holds `tree`; one made from an equal tree anywhere else shares its ids. */
  static from(tree: CrdtNode, site: string): CrdtReplica {
    const base = new CrdtReplica(BASE)
    base.change(tree)
    return base.fork(site)
  }

  /** How far the changes of each site are known here. */
  get version(): CrdtVersion {
    return Object.fromEntries(this.#ends)
  }

  /** How many changes the replica keeps. */
  get length(): number {
    return this.#log.length
  }

  /** The changes `version` does not have, each after those it follows. */
  since(version: CrdtVersion = {}): CrdtOp[] {
    return this.#log.flatMap((op) => partOf(op, version[op.s] ?? 0) ?? [])
  }

  /** Another replica, `site`, with what is here, or with what `version` has of it. */
  fork(site: string, version?: CrdtVersion): CrdtReplica {
    const replica = new CrdtReplica(site)
    for (const op of this.#log) {
      const part = version ? partOf(op, 0, version[op.s] ?? 0) : op
      if (part) replica.#receive(part)
    }
    replica.#settle()
    return replica
  }

  /**
   * Takes changes another replica made, and keeps one whose forerunner is missing until that comes. What is no change is left out, so no message
   * breaks the document. Gives whether anything changed; with `step` it can be undone here as a change of one's own.
   */
  apply(ops: readonly unknown[], step?: Array<() => void>): boolean {
    const before = this.#runs
    this.#step = step
    for (const op of ops) if (isCrdtOp(op)) this.#receive(op)
    this.#settle()
    this.#step = undefined
    return this.#runs !== before
  }

  /** Makes the document `tree`, with what differs from the one `tree()` gave last, or the last `change`, as the changes of this site. */
  change(tree: CrdtNode): { ops: CrdtOp[]; step: CrdtStep } {
    if (!this.#tree) this.tree()
    return this.#record(() => {
      const there = new Set<string>()
      const read = (node: CrdtNode) => {
        const { id } = node
        if (id !== undefined && this.#items.has(id) && !there.has(id)) {
          there.add(id)
          if (node.sealed) return this.#under(id, there)
        } else {
          delete node.id
          delete node.sealed
        }
        for (const child of node.nodes) read(child)
      }
      tree.id = CRDT_ROOT
      read(tree)
      this.#put(tree)
      for (const [id] of [...this.#shown]) if (!there.has(id)) this.#remove(this.#items.get(id)!)
    })
  }

  /**
   * Takes in `tree`, a copy of the document as it was at `version` that was edited without its ids, beside what changed here since, as the
   * changes of `site`, which has made none yet. Two replicas that take in the same one as the same site make the same changes.
   */
  merge(tree: CrdtNode, version: CrdtVersion, site: string): CrdtOp[] {
    const fork = this.fork(site, version)
    const { ops } = fork.change(aligned(fork.tree(), tree))
    this.apply(ops)
    return ops
  }

  /** Takes back what is left of `step`: a change another site made since stays. The step given back takes the undo back. */
  undo(step: CrdtStep): { ops: CrdtOp[]; step: CrdtStep } {
    return this.#record(() => {
      for (const back of [...step].reverse()) back()
    })
  }

  /** The document; a node nothing has changed is the one the call before gave. */
  tree(): CrdtNode {
    if (this.#tree) return this.#tree
    const within = new Map<string, Item[]>()
    for (const item of this.#items.values()) {
      if (item.id === CRDT_ROOT) continue
      const up = this.#upOf(item)
      const own = within.get(up)
      if (own) own.push(item)
      else within.set(up, [item])
    }
    const view = (item: Item, depth: number): CrdtNode | undefined => {
      const inside = (within.get(item.id) ?? []).sort((a, b) =>
        a.place!.v.pos === b.place!.v.pos ? (isLater(a, b) ? 1 : -1) : a.place!.v.pos < b.place!.v.pos ? -1 : 1,
      )
      const nodes = depth < DEPTH_MAX ? inside.flatMap((child) => view(child, depth + 1) ?? []) : []
      const { view: last } = item
      let next = last
      if (
        !last ||
        item.isStale ||
        last.nodes.length !== nodes.length ||
        last.nodes.some((one, at) => one !== nodes[at])
      )
        next = {
          id: item.id,
          attrs: last && !item.isStale ? last.attrs : attrsOf(item),
          text: last && !item.isStale ? last.text : spansOf(item),
          nodes,
        }
      item.view = next
      item.isStale = false
      return item.gone?.v && !next!.text.length && !nodes.length ? undefined : next
    }
    this.#tree = view(this.#items.get(CRDT_ROOT)!, 0)!
    this.#shown = new Map()
    this.#show(this.#tree)
    return this.#tree
  }

  /** The unit before the place `offset` of the text of `id`, in UTF-16 units and 1 for a value: `""` at its start. */
  anchor(id: string, offset: number): string {
    let at = 0
    let left = ""
    for (const unit of liveOf(this.#items.get(id))) {
      if (at >= offset) break
      at += widthOf(unit)
      left = keyOf(unit)
    }
    return left
  }

  /** The place `anchor` gave the unit for, now; the start of the text when it has no such unit. */
  offset(id: string, unit: string): number {
    const item = this.#items.get(id)
    const until = item?.units.get(unit)
    let at = 0
    for (let one = item?.start.next; until && one; one = one.next) {
      if (!one.cut?.v) at += widthOf(one)
      if (one === until) break
    }
    return at
  }

  /** A short text that is the same for two replicas only while they hold the same document. */
  digest(): string {
    const plain = (node: CrdtNode): unknown => {
      const item = this.#items.get(node.id!)!
      return [item.id, attrsOf(item), spansOf(item), node.nodes.map(plain)]
    }
    return crdtHash(jsonOf(plain(this.tree())))
  }

  /** The node `item` stands in: the root where nodes moved into each other at once, for the one of them moved last. */
  #upOf(item: Item): string {
    const { up } = item.place!.v
    let latest = item
    const seen = new Set([item.id])
    for (let one = this.#items.get(up); one && one.id !== CRDT_ROOT; one = this.#items.get(one.place!.v.up)) {
      if (one === item) return latest === item ? CRDT_ROOT : up
      if (seen.has(one.id)) return up
      seen.add(one.id)
      if (isLater(one.place!, latest.place)) latest = one
    }
    return up
  }

  #show(node: CrdtNode): void {
    this.#shown.set(node.id!, node)
    for (const child of node.nodes) this.#show(child)
  }

  #under(id: string, found: Set<string>): void {
    const shown = this.#shown.get(id)
    for (const { id: own } of shown?.nodes ?? []) {
      found.add(own!)
      this.#under(own!, found)
    }
  }

  #record(run: () => void): { ops: CrdtOp[]; step: CrdtStep } {
    const step: Array<() => void> = []
    this.#made = []
    this.#step = step
    run()
    this.#step = undefined
    const ops = this.#made
    this.#made = []
    return { ops, step }
  }

  /** Makes a change of this site. */
  #commit(body: Body): CrdtOp {
    const d: Record<string, number> = {}
    for (const [site, end] of this.#ends) if (site !== this.site && this.#read[site] !== end) d[site] = end
    const op: CrdtOp = {
      s: this.site,
      l: this.#clock,
      p: this.#ends.get(this.site) ?? 0,
      ...(Object.keys(d).length ? { d } : {}),
      ...body,
    }
    this.#run(op)
    this.#read = this.version
    this.#made.push(op)
    return op
  }

  #put(node: CrdtNode): void {
    const item = this.#items.get(node.id!)!
    const shown = this.#shown.get(item.id)
    if (shown === node || node.sealed) return
    if (item.gone?.v) this.#commit({ k: "gone", id: item.id, v: false })
    const a: Record<string, Maybe> = {}
    for (const key of new Set([...item.attrs.keys(), ...Object.keys(node.attrs)])) {
      const now: Maybe = Object.hasOwn(node.attrs, key) ? [node.attrs[key]] : []
      if (!same(item.attrs.get(key)?.v ?? [], now)) a[key] = now
    }
    if (Object.keys(a).length) this.#commit({ k: "set", id: item.id, a })
    if (shown?.text !== node.text) this.#type(item, node.text)
    this.#order(item, node.nodes)
    item.view = node
    item.isStale = false
  }

  #order(parent: Item, nodes: readonly CrdtNode[]): void {
    const places = nodes.map(({ id }) => {
      const place = id === undefined ? undefined : this.#items.get(id)!.place!.v
      return place?.up === parent.id ? place.pos : undefined
    })
    const kept = rising(places)
    let low = ""
    for (const [index, node] of nodes.entries()) {
      if (kept.has(index)) low = places[index]!
      else {
        let next = index + 1
        while (next < nodes.length && !kept.has(next)) next++
        const pos = between(low, places[next]) + markOf(this.site)
        if (node.id === undefined) {
          const a = Object.fromEntries(
            Object.entries(node.attrs).map(([key, value]): [string, Maybe] => [key, [value]]),
          )
          node.id = keyOf(this.#commit({ k: "node", up: parent.id, pos, a }))
        } else this.#commit({ k: "place", id: node.id, up: parent.id, pos })
        low = pos
      }
      this.#put(node)
    }
  }

  #remove(item: Item): void {
    const units = [...liveOf(item)]
    if (units.length) this.#commit({ k: "cut", id: item.id, r: rangesOf(units), v: true })
    if (!item.gone?.v) this.#commit({ k: "gone", id: item.id, v: true })
  }

  #type(item: Item, spans: readonly CrdtSpan[]): void {
    const { id } = item
    const old = [...liveOf(item)]
    const now = spans.flatMap(({ text, atom, marks }): Given[] =>
      text === undefined
        ? [{ atom: jsonOf(atom ?? null), marks }]
        : [...text.toWellFormed()].map((one) => ({ text: one, marks })),
    )
    const keys = now.map(({ text, atom }) => (text === undefined ? `a${atom}` : `t${text}`))
    const places = matched(
      old.map((unit) => (unit.text === undefined ? `a${atomOf(unit)}` : `t${unit.text}`)),
      keys,
      (key) => (key[0] === "t" ? key.slice(1) : undefined),
    )
    const taken = new Set(places)
    const left = old.flatMap((_, index) => (taken.has(index) ? [] : [index]))
    const added = places.flatMap((place, index) => (place === undefined ? [index] : []))
    const [was, is] = [left[0], added[0]]
    // One value in place of another is the same one with other content, so two who change it at once leave one.
    if (left.length === 1 && added.length === 1 && old[was!]!.text === undefined && now[is!]!.text === undefined) {
      this.#commit({ k: "mark", id, r: rangesOf([old[was!]!]), g: "", v: [JSON.parse(now[is!]!.atom!)] })
      places[is!] = was
    } else if (left.length) this.#commit({ k: "cut", id, r: rangesOf(left.map((index) => old[index]!)), v: true })
    let after = ""
    for (let index = 0; index < now.length;) {
      const place = places[index]
      if (place !== undefined) {
        after = keyOf(old[place]!)
        index++
        continue
      }
      const { atom, marks } = now[index]!
      let text = now[index]!.text
      index++
      while (
        text !== undefined &&
        index < now.length &&
        places[index] === undefined &&
        now[index]!.text !== undefined &&
        same(now[index]!.marks, marks)
      )
        text += now[index++]!.text
      const m = Object.fromEntries(Object.entries(marks).map(([key, value]): [string, Maybe] => [key, [value]]))
      const op = this.#commit({
        k: "type",
        id,
        after,
        t: text ?? { atom: JSON.parse(atom!) },
        ...(Object.keys(m).length ? { m } : {}),
      })
      after = keyOf({ l: endOf(op) - 1, s: op.s })
    }
    const marked: Array<{ unit: Unit; g: string; v: Maybe }> = []
    for (const [index, place] of places.entries()) {
      if (place === undefined) continue
      const unit = old[place]!
      const { marks } = now[index]!
      for (const g of new Set([...(unit.marks?.keys() ?? []), ...Object.keys(marks)])) {
        if (g === "") continue
        const v: Maybe = Object.hasOwn(marks, g) ? [marks[g]] : []
        if (!same(unit.marks?.get(g)?.v ?? [], v)) marked.push({ unit, g, v })
      }
    }
    this.#mark(id, marked)
  }

  #mark(id: string, marked: ReadonlyArray<{ unit: Unit; g: string; v: Maybe }>): void {
    for (const group of grouped(marked, ({ g, v }) => jsonOf([g, v]))) {
      const { g, v } = group[0]!
      this.#commit({ k: "mark", id, r: rangesOf(group.map(({ unit }) => unit)), g, v })
    }
  }

  #receive(op: CrdtOp): void {
    if (endOf(op) <= (this.#ends.get(op.s) ?? 0)) return
    if (this.#isNext(op)) this.#run(partOf(op, this.#ends.get(op.s) ?? 0)!)
    else if (this.#pending.length < PENDING_MAX) this.#pending.push(op)
  }

  /** A stamp past the clock is never one of an honest site, which knew no more than what this change follows. */
  #isNext(op: CrdtOp): boolean {
    const end = this.#ends.get(op.s) ?? 0
    if (op.p !== end && !(op.l < end && op.k === "type")) return false
    if (op.l > this.#clock) return false
    return Object.entries(op.d ?? {}).every(([site, read]) => (this.#ends.get(site) ?? 0) >= read)
  }

  #settle(): void {
    for (let isMoving = true; isMoving && this.#pending.length;) {
      const waiting = this.#pending
      this.#pending = []
      for (const op of waiting) this.#receive(op)
      isMoving = this.#pending.length < waiting.length
    }
  }

  /** Writes `op` into the log and the document. A name in it that nothing has here has nothing anywhere, so it is left out everywhere. */
  #run(op: CrdtOp): void {
    this.#runs++
    this.#ends.set(op.s, endOf(op))
    this.#clock = Math.max(this.#clock, endOf(op))
    this.#keep(op)
    this.#tree = undefined
    if (op.k === "node") {
      if (!this.#items.has(op.up)) return
      const item = itemOf(keyOf(op), op.l, op.s)
      item.place = { l: op.l, s: op.s, v: { up: op.up, pos: op.pos } }
      for (const [key, v] of Object.entries(op.a)) item.attrs.set(key, { l: op.l, s: op.s, v })
      this.#items.set(item.id, item)
      this.#step?.push(() => {
        if (!item.gone?.v) this.#commit({ k: "gone", id: item.id, v: true })
      })
      return
    }
    const item = this.#items.get(op.id)
    if (!item) return
    item.isStale ||= op.k !== "place" && op.k !== "gone"
    const { id } = item
    switch (op.k) {
      case "place":
        if (this.#items.has(op.up))
          this.#write(op, [[placeSlot(item), { up: op.up, pos: op.pos }]], (backs) =>
            this.#commit({ k: "place", id, ...backs[0]!.was!.v }),
          )
        return
      case "gone":
        this.#write(op, [[goneSlot(item), op.v]], (backs) =>
          this.#commit({ k: "gone", id, v: backs[0]!.was?.v ?? false }),
        )
        return
      case "set": {
        const keys = new Map(Object.entries(op.a).map(([key, v]) => [slotIn(item.attrs, key), { key, v }]))
        this.#write(
          op,
          [...keys].map(([slot, { v }]): [Slot<Maybe>, Maybe] => [slot, v]),
          (backs) => {
            const a = Object.fromEntries(
              backs.map(({ slot, was }): [string, Maybe] => [keys.get(slot)!.key, was?.v ?? []]),
            )
            this.#commit({ k: "set", id, a })
          },
        )
        return
      }
      case "type": {
        const left = op.after === "" ? item.start : item.units.get(op.after)
        // Below the unit it follows its stamp would put it in another place on each replica.
        if (!left || op.l <= left.l) return
        this.#insert(item, left, op)
        return
      }
      case "cut": {
        const units = new Map(unitsIn(item, op.r).map((unit) => [cutSlot(unit), unit]))
        this.#write(
          op,
          [...units.keys()].map((slot): [Slot<boolean>, boolean] => [slot, op.v]),
          (backs) => {
            for (const group of grouped(backs, ({ was }) => String(was?.v ?? false)))
              this.#commit({
                k: "cut",
                id,
                r: rangesOf(group.map(({ slot }) => units.get(slot)!)),
                v: group[0]!.was?.v ?? false,
              })
          },
        )
        return
      }
      case "mark": {
        const { g } = op
        const found = unitsIn(item, op.r).filter(({ text }) => g !== "" || text === undefined)
        const units = new Map(found.map((unit) => [slotIn((unit.marks ??= new Map()), g), unit]))
        this.#write(
          op,
          [...units.keys()].map((slot): [Slot<Maybe>, Maybe] => [slot, op.v]),
          (backs) =>
            this.#mark(
              id,
              backs.map(({ slot, was }) => ({ unit: units.get(slot)!, g, v: was?.v ?? [] })),
            ),
        )
      }
    }
  }

  /** Sets each register `op` is later than; its undo writes the values before into those that still have what it wrote. */
  #write<T>(
    op: CrdtOp,
    writes: ReadonlyArray<readonly [slot: Slot<T>, v: T]>,
    back: (backs: Array<{ slot: Slot<T>; was: Register<T> | undefined }>) => unknown,
  ): void {
    const set: Array<{ slot: Slot<T>; was: Register<T> | undefined; is: Register<T> }> = []
    for (const [slot, v] of writes) {
      const was = slot.get()
      if (!isLater(op, was)) continue
      const is: Register<T> = { l: op.l, s: op.s, v }
      slot.set(is)
      set.push({ slot, was, is })
    }
    this.#step?.push(() => {
      const own = set.filter(({ slot, is }) => tokenOf(slot.get()) === tokenOf(is))
      if (!own.length) return
      back(own)
      for (const { slot, was } of own) slot.get()!.token = tokenOf(was)
    })
  }

  #insert(item: Item, after: Unit, op: CrdtOp & { k: "type" }): void {
    const units = (typeof op.t === "string" ? [...op.t] : [undefined]).map((text, index): Unit => {
      const marks = new Map(
        Object.entries(op.m ?? {}).map(([key, v]): [string, Register<Maybe>] => [key, { l: op.l, s: op.s, v }]),
      )
      if (typeof op.t !== "string") marks.set("", { l: op.l, s: op.s, v: [op.t.atom] })
      return {
        l: op.l + index,
        s: op.s,
        ...(text === undefined ? {} : { text }),
        next: undefined,
        cut: undefined,
        marks: marks.size ? marks : undefined,
      }
    })
    let left = after
    while (left.next && isLater(left.next, op)) left = left.next
    for (const unit of units) {
      unit.next = left.next
      left.next = unit
      item.units.set(keyOf(unit), unit)
      left = unit
    }
    this.#step?.push(() => {
      const live = units.filter(({ cut }) => !cut?.v)
      if (live.length) this.#commit({ k: "cut", id: item.id, r: rangesOf(live), v: true })
    })
  }

  /** Adds `op` to the log, to the change its site types on from when it is one. */
  #keep(op: CrdtOp): void {
    const index = this.#last.get(op.s)
    const last = index === undefined ? undefined : this.#log[index]
    if (
      last?.k === "type" &&
      op.k === "type" &&
      typeof last.t === "string" &&
      typeof op.t === "string" &&
      !op.d &&
      op.id === last.id &&
      op.l === endOf(last) &&
      op.after === keyOf({ l: op.l - 1, s: op.s }) &&
      last.t.length < JOINED_MAX &&
      same(last.m, op.m)
    ) {
      this.#log[index!] = { ...last, t: last.t + op.t }
      return
    }
    this.#last.set(op.s, this.#log.length)
    this.#log.push(op)
  }
}

const itemOf = (id: string, l: number, s: string): Item => ({
  id,
  l,
  s,
  place: undefined,
  gone: undefined,
  attrs: new Map(),
  start: { l: 0, s: "", next: undefined, cut: undefined, marks: undefined },
  units: new Map(),
  view: undefined,
  isStale: true,
})

const slotIn = (registers: Map<string, Register<Maybe>>, key: string): Slot<Maybe> => ({
  get: () => registers.get(key),
  set: (next) => void registers.set(key, next),
})
const placeSlot = (item: Item): Slot<{ up: string; pos: string }> => ({
  get: () => item.place,
  set: (next) => void (item.place = next),
})
const goneSlot = (item: Item): Slot<boolean> => ({ get: () => item.gone, set: (next) => void (item.gone = next) })
const cutSlot = (unit: Unit): Slot<boolean> => ({ get: () => unit.cut, set: (next) => void (unit.cut = next) })

/** The units `ranges` name that the text has, each once. */
function unitsIn(item: Item, ranges: readonly Range[]): Unit[] {
  const found = new Set<Unit>()
  for (const [s, at, count] of ranges)
    for (let l = at; l < at + Math.min(count, item.units.size); l++) {
      const unit = item.units.get(keyOf({ l, s }))
      if (unit) found.add(unit)
    }
  return [...found]
}

function* liveOf(item: Item | undefined): Generator<Unit, void, undefined> {
  for (let unit = item?.start.next; unit; unit = unit.next) if (!unit.cut?.v) yield unit
}

const valuesOf = (registers: ReadonlyMap<string, Register<Maybe>>): Record<string, unknown> =>
  Object.fromEntries(
    [...registers]
      .flatMap(([key, { v }]) => (key === "" || !v.length ? [] : [[key, v[0]] as const]))
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  )
const attrsOf = ({ attrs }: Item) => valuesOf(attrs)

const NO_MARKS = {}
function spansOf(item: Item): CrdtSpan[] {
  const spans: CrdtSpan[] = []
  let last = ""
  for (const { text, marks: registers } of liveOf(item)) {
    const marks = registers ? valuesOf(registers) : NO_MARKS
    const key = registers ? jsonOf(marks) : "{}"
    const before = spans.at(-1)
    if (text === undefined) spans.push({ atom: registers!.get("")!.v[0], marks })
    else if (before?.text !== undefined && key === last) before.text += text
    else spans.push({ text, marks })
    last = key
  }
  return spans
}
