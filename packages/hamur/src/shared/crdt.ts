/** Text with the same marks, or one value that stands in the text as a character does. */
export interface CrdtSpan {
  text?: string
  atom?: unknown
  marks: Readonly<Record<string, unknown>>
}

type Attributes = Readonly<Record<string, unknown>>
/** A value that may be none: `[]`. */
type Maybe = [] | [value: unknown]
/** Units side by side that one site made one after the other: the site, the stamp of the first and how many. */
type Range = [site: string, at: number, count: number]

/**
 * What is added at a place: text, a value, or the start of a block. `of` is the start before it, whose block it was split from or put behind;
 * a start without `in` stands in the frame of that one.
 */
export type CrdtPiece = string | { atom: unknown } | { start: Attributes; in?: string; of?: string }

type Body =
  | { k: "add"; at: [unit: string, side: 0 | 1]; u: CrdtPiece[]; m?: Attributes }
  | { k: "cut"; r: Range[] }
  | { k: "mark"; r: Range[]; g: string; v: Maybe }
  | { k: "frame"; a: Attributes; in: string }
  | { k: "set"; id: string; a: Record<string, Maybe> }
  | { k: "undo"; of: number[] }

/**
 * A change of a shared document, as JSON. `s` is the site that made it, `l` its first stamp, higher than every one the site knew, `p` the end of
 * the site's change before it, and `d` the ends of the changes of other sites it had read since.
 */
export type CrdtOp = { s: string; l: number; p: number; d?: Record<string, number> } & Body

/** How far the changes of each site are known: the stamp after its last one. */
export type CrdtVersion = Readonly<Record<string, number>>

/** A block: its attributes, the frame it stands in and its text. */
export interface CrdtBlock {
  id: string
  in: string
  attrs: Attributes
  text: readonly CrdtSpan[]
}

/** What holds blocks and other frames; it has no place of its own. */
export interface CrdtFrame {
  id: string
  /** The frame it stands in, `""` for the document. */
  in: string
  attrs: Attributes
  /** It stands in itself, through others, and was put there last: what is in it stands in none. */
  isOver?: true
}

/** A block to add, with its text. */
export interface CrdtNewBlock {
  attrs: Attributes
  /** The frame it stands in; that of the block before it when left out. */
  in?: string
  text?: readonly CrdtSpan[]
}

/** A value somebody wrote, as a reader judges it. */
export interface CrdtWritten {
  what: "start" | "frame" | "mark" | "atom"
  /** The block or the frame it is of; `""` for one in a text. */
  id: string
  key: string
  value: unknown
  site: string
}

/** What `undo` takes back: the stamps of the writes, and what was added. */
export interface CrdtStep {
  writes: readonly number[]
  units: readonly Range[]
  starts: ReadonlyArray<{ id: string; isSplit: boolean }>
}

/** The changes one edit makes. A place in a block is an offset in its text, in UTF-16 units and 1 for a value. */
export interface CrdtDraft {
  blocks(): readonly CrdtBlock[]
  frames(): ReadonlyMap<string, CrdtFrame>
  type(id: string, at: number, text: readonly CrdtSpan[]): void
  cut(id: string, from: number, to: number): void
  /** `undefined` takes the mark away. */
  mark(id: string, from: number, to: number, mark: string, value: unknown): void
  /** The value at `at` holds `value` now. */
  hold(id: string, at: number, value: unknown): void
  /** Writes the attributes of a block or a frame that differ; `undefined` takes one away. `""` is the document. */
  set(id: string, attrs: Attributes): void
  split(id: string, at: number, block: Omit<CrdtNewBlock, "text">): string
  /** Adds blocks behind the block `after`, or before every other. */
  add(after: string | undefined, blocks: readonly CrdtNewBlock[]): string[]
  /** The text of the block `id` goes on that of `into`, the block shown before it. */
  join(id: string, into: string): void
  remove(id: string): void
  /** The blocks `ids`, in this order, stand before `before`, or after every other. */
  move(ids: readonly string[], before: string | undefined): void
  frame(attrs: Attributes, within: string): string
  /** Puts a block or a frame into the frame `within`. */
  put(id: string, within: string): void
}

/** The stamp and the site of a change; every register it wrote goes back to the value before when it is taken back. */
interface Write {
  l: number
  s: string
  backs: Write[]
  isBack: boolean
  targets: Write[]
}

/** Every write of one value, the latest first. */
type Register<T> = Array<{ w: Write; v: T }>

interface Unit {
  id: string
  l: number
  s: string
  text?: string
  start?: Start
  before: Unit | undefined
  next: Unit | undefined
  left: Unit[]
  right: Unit[]
  cut: Register<true> | undefined
  /** By name; `""` is what a value holds. */
  marks: Map<string, Register<Maybe>> | undefined
}

/** What has attributes: the start of a block, or a frame. */
interface Holder {
  id: string
  attrs: Map<string, Register<Maybe>>
}

interface Start extends Holder {
  unit: Unit
  of: string | undefined
  /** What the site that joined it to another block knew then, for each write of `gone`. */
  joins: Map<Write, CrdtVersion>
}

/** The blocks as they are read: each with its units in order. */
interface View {
  blocks: CrdtBlock[]
  units: Map<string, Unit[]>
  /** The block that shows the text of each start. */
  host: Map<string, string>
  /** Every start that is read as a block, hidden ones too, in order. */
  order: Start[]
  /** Where each start stands: `""` for its own place, `<start>|<position>`, or `joined|<start>` behind another block. */
  run: Map<string, string>
}

/** The site of what a document held when it was made first, which every copy makes the same. */
export const CRDT_BASE = "0"
/** How deep the JSON of one value nests. */
const DEPTH_MAX = 100
/** The bounds of one change. */
const UNITS_MAX = 100_000
const RANGES_MAX = 10_000
const MARKS_MAX = 32
/** The changes kept while one they follow is missing. */
const PENDING_MAX = 5000
/** The longest text one change of the log grows to as its site types on. */
const JOINED_MAX = 1000
/** The most comparisons made to find what two texts share; a longer one is replaced as a whole. */
const COMPARED_MAX = 1_000_000

/** A site ends with a digit, so none is the name of something every object has. */
const SITE = /^[\w.:-]{0,119}\d$/
const ID = /^(?:|\d{1,16}@[\w.:-]{0,119}\d)$/
const DIGITS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
const POSITION = /^[0-9A-Za-z]{1,1000}$/
/** The registers of a start that are no attribute. */
const PLACES: ReadonlySet<string> = new Set(["in", "to", "gone"])

const keyOf = (l: number, s: string) => `${l}@${s}`
const isLater = (a: { l: number; s: string }, b: { l: number; s: string }) => a.l > b.l || (a.l === b.l && a.s > b.s)
/** The keys sorted, since a database may give back the attributes of a change in another order. */
const jsonOf = (value: unknown) =>
  JSON.stringify(value, (_, one: unknown) =>
    isRecord(one) ? Object.fromEntries(Object.entries(one).sort(([a], [b]) => (a < b ? -1 : 1))) : one,
  )
const same = (a: unknown, b: unknown) => a === b || jsonOf(a) === jsonOf(b)
const widthOf = ({ text }: Unit) => text?.length ?? 1
const sizeOfPiece = (piece: CrdtPiece) => (typeof piece === "string" ? [...piece].length : 1)
/** The stamps a change takes: one for each unit it adds, else one. */
const sizeOf = (op: CrdtOp) => (op.k === "add" ? op.u.reduce((size, piece) => size + sizeOfPiece(piece), 0) : 1)
const endOf = (op: CrdtOp) => op.l + sizeOf(op)

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const isStamp = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0
const isText = (value: unknown): value is string => typeof value === "string" && value !== "" && value.isWellFormed()
const isId = (value: unknown): value is string => typeof value === "string" && ID.test(value)

function isShallow(value: unknown, left = DEPTH_MAX): boolean {
  if (typeof value !== "object" || value === null) return true
  return left > 0 && Object.values(value).every((one) => isShallow(one, left - 1))
}
const isMaybe = (value: unknown): value is Maybe => Array.isArray(value) && value.length < 2 && isShallow(value)
const isAttributes = (value: unknown): value is Attributes =>
  isRecord(value) && isShallow(value) && !Object.keys(value).some((key) => PLACES.has(key))
const isRanges = (value: unknown) =>
  Array.isArray(value) &&
  value.length <= RANGES_MAX &&
  value.every(
    (one) =>
      Array.isArray(one) && typeof one[0] === "string" && SITE.test(one[0]) && isStamp(one[1]) && isStamp(one[2]),
  )

const isPiece = (value: unknown): value is CrdtPiece => {
  if (!isRecord(value)) return isText(value)
  if ("atom" in value) return isShallow(value.atom)
  return (
    isAttributes(value.start) &&
    (value.in === undefined || isId(value.in)) &&
    (value.of === undefined || isId(value.of))
  )
}

/** Whether `value` may be written under `key`; what kind of block or frame one is was said when it was made. */
function isWritable(key: string, value: unknown): value is Maybe {
  if (!isMaybe(value) || key === "kind") return false
  const [one] = value
  if (!value.length || !PLACES.has(key)) return true
  if (key === "in") return isId(one)
  if (key === "gone") return typeof one === "boolean" || isId(one)
  return Array.isArray(one) && one.length === 2 && isId(one[0]) && typeof one[1] === "string" && POSITION.test(one[1])
}

/** Whether `value`, which another copy sent, is a change this code reads and within the bounds of one. */
export function isCrdtOp(value: unknown): value is CrdtOp {
  if (!isRecord(value)) return false
  const { k, s, l, p, d, at, u, m, r, g, v, a, id, of } = value
  if (typeof s !== "string" || !SITE.test(s) || !isStamp(l) || !isStamp(p) || l < 1 || l < p) return false
  if (d !== undefined && !(isRecord(d) && Object.values(d).every(isStamp))) return false
  switch (k) {
    case "add":
      return (
        Array.isArray(at) &&
        at.length === 2 &&
        isId(at[0]) &&
        (at[1] === 1 || (at[1] === 0 && at[0] !== "")) &&
        Array.isArray(u) &&
        u.length > 0 &&
        u.length <= UNITS_MAX &&
        u.every(isPiece) &&
        sizeOf(value as CrdtOp) <= UNITS_MAX &&
        (m === undefined ||
          (isRecord(m) && isShallow(m) && !Object.hasOwn(m, "") && Object.keys(m).length <= MARKS_MAX))
      )
    case "cut":
      return isRanges(r)
    case "mark":
      return isRanges(r) && typeof g === "string" && isMaybe(v) && (g !== "" || v.length === 1)
    case "frame":
      return isAttributes(a) && isId(value.in)
    case "set":
      return isId(id) && isRecord(a) && Object.entries(a).every(([key, one]) => isWritable(key, one))
    case "undo":
      return Array.isArray(of) && of.length <= RANGES_MAX && of.every(isStamp)
    default:
      return false
  }
}

/** The part of `op` from the stamp `from` to `to`, `undefined` for none: what a site added in one change may be known in part. */
function partOf(op: CrdtOp, from: number, to = Infinity): CrdtOp | undefined {
  const end = endOf(op)
  if (end <= from || op.l >= to) return undefined
  if ((from <= op.l && end <= to) || op.k !== "add") return op
  const u: CrdtPiece[] = []
  let at = op.l
  for (const piece of op.u) {
    const size = sizeOfPiece(piece)
    if (at + size > from && at < to)
      u.push(typeof piece === "string" ? [...piece].slice(Math.max(from - at, 0), to - at).join("") : piece)
    at += size
  }
  if (from <= op.l) return { ...op, u }
  const { d: _, ...rest } = op
  return { ...rest, l: from, p: from, at: [keyOf(from - 1, op.s), 1], u }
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
export function crdtMatched(
  old: readonly string[],
  now: readonly string[],
  isText: (key: string) => string | undefined,
) {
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

/** A short text of letters, digits and `-`, the same for the same text. */
export const crdtHash = (text: string): string => `${text.length.toString(36)}-${hashOf(text).toString(36)}`

/** Whether `version` has every change `other` has. */
export const crdtCovers = (version: CrdtVersion, other: CrdtVersion): boolean =>
  Object.entries(other).every(([site, end]) => (version[site] ?? 0) >= end)

const standing = <T>(register: Register<T> | undefined) => register?.find(({ w }) => !w.isBack)
const writeIn = <T>(register: Register<T>, w: Write, v: T): void => {
  let at = 0
  while (at < register.length && isLater(register[at]!.w, w)) at++
  register.splice(at, 0, { w, v })
}
const registerIn = <T>(registers: Map<string, Register<T>>, key: string): Register<T> => {
  let register = registers.get(key)
  if (!register) registers.set(key, (register = []))
  return register
}

const isCut = ({ cut }: Unit) => standing(cut) !== undefined
/** The value under `key`, `undefined` while nobody wrote one. */
const written = ({ attrs }: Holder, key: string): Maybe | undefined => standing(attrs.get(key))?.v

/** Where the text of a start goes on when it ends no text any more, with who wrote that. */
function joinOf(start: Start): { into: string; w: Write } | undefined {
  const one = standing(start.attrs.get("gone"))
  const into = one?.v[0]
  return typeof into === "string" && into !== start.id ? { into, w: one!.w } : undefined
}

/**
 * One copy of a document that several edit at once: one sequence of units, each a character, a value or the start of a block, and frames that
 * hold blocks. No change takes a unit to another place or makes it again, so no text is there twice or lost; what differs is which blocks
 * the starts between them make. Copies that have the same changes hold the same document, in whatever order and however often those came.
 */
export class CrdtDocument {
  readonly site: string
  readonly #units = new Map<string, Unit>()
  readonly #starts = new Map<string, Start>()
  readonly #frames = new Map<string, Holder>()
  readonly #first: Unit
  readonly #ends = new Map<string, number>()
  /** What each site knew when it made its last change. */
  readonly #knew = new Map<string, Record<string, number>>()
  readonly #writes = new Map<string, Write>()
  #runs = 0
  #clock = 1
  #log: CrdtOp[] = []
  /** Where the last change of each site is in the log. */
  readonly #last = new Map<string, number>()
  #pending: CrdtOp[] = []
  #made: CrdtOp[] | undefined
  #view: View | undefined

  /** `site` is another one for each copy that is edited: letters, digits and `_.:-`, 120 at most, a digit last. */
  constructor(site: string) {
    this.site = site
    this.#first = unitOf(0, "", "")
    this.#first.start = { id: "", attrs: new Map(), unit: this.#first, of: undefined, joins: new Map() }
    this.#units.set("", this.#first)
    this.#starts.set("", this.#first.start)
    this.#frames.set("", { id: "", attrs: new Map() })
  }

  /** How far the changes of each site are known here. */
  get version(): CrdtVersion {
    return Object.fromEntries(this.#ends)
  }

  /** How many changes wait for one they follow. */
  get waiting(): number {
    return this.#pending.length
  }

  /** The changes `version` does not have, each after those it follows. */
  since(version: CrdtVersion = {}): CrdtOp[] {
    return this.#log.flatMap((op) => partOf(op, version[op.s] ?? 0) ?? [])
  }

  /** Another copy, `site`, with what is here, or with what `version` has of it. */
  fork(site: string, version?: CrdtVersion): CrdtDocument {
    const copy = new CrdtDocument(site)
    for (const op of this.#log) {
      const part = version ? partOf(op, 0, version[op.s] ?? 0) : op
      if (part) copy.#receive(part)
    }
    copy.#settle()
    return copy
  }

  /**
   * Takes changes another copy made, and keeps one whose forerunner is missing until that comes. What is no change is left out, so no message
   * breaks the document. Gives whether anything changed.
   */
  apply(ops: readonly unknown[]): boolean {
    const before = this.#runs
    for (const op of ops) if (isCrdtOp(op)) this.#receive(op)
    this.#settle()
    return this.#runs !== before
  }

  /**
   * Makes the changes `run` asks for, of the document as it was at `version`, which has all this site made. What came since stays as it is.
   * `run` reads the document it changes from its draft.
   */
  edit(run: (draft: CrdtDraft) => void, version: CrdtVersion = this.version): { ops: CrdtOp[]; step: CrdtStep } {
    if ((version[this.site] ?? 0) < (this.#ends.get(this.site) ?? 0))
      throw new RangeError("An edit is of a version with every change its own site made")
    if (!crdtCovers(version, this.version)) {
      const then = this.fork(this.site, version)
      const made = then.edit(run)
      this.apply(made.ops)
      return made
    }
    const splits = new Set<string>()
    const ops = this.#record(() => run(this.#draft(splits)))
    const step = { writes: [] as number[], units: [] as Range[], starts: [] as Array<{ id: string; isSplit: boolean }> }
    for (const op of ops) {
      if (op.k !== "add") {
        if (op.k !== "frame") step.writes.push(op.l)
        continue
      }
      let at = op.l
      for (const piece of op.u) {
        const size = sizeOfPiece(piece)
        const id = keyOf(at, op.s)
        if (typeof piece === "string" || "atom" in piece) step.units.push([op.s, at, size])
        else step.starts.push({ id, isSplit: splits.has(id) })
        at += size
      }
    }
    return { ops, step }
  }

  /** Takes back what is left of `step`: what another site changed since stays. The step given back takes the undo back. */
  undo(step: CrdtStep): { ops: CrdtOp[]; step: CrdtStep } {
    const ops = this.#record(() => {
      const of = step.writes.filter((l) => this.#writes.get(keyOf(l, this.site))?.isBack === false)
      for (let at = 0; at < of.length; at += RANGES_MAX) this.#commit({ k: "undo", of: of.slice(at, at + RANGES_MAX) })
      this.#cut(this.#unitsIn(step.units).filter((unit) => !isCut(unit)))
      for (const { id, isSplit } of step.starts) {
        const start = this.#starts.get(id)
        const gone = start && written(start, "gone")?.[0]
        if (!start || gone === true || typeof gone === "string") continue
        this.#set(id, { gone: isSplit && start.of !== undefined ? (this.#read().host.get(start.of) ?? "") : true })
      }
    })
    return { ops, step: { writes: ops.map(({ l }) => l), units: [], starts: [] } }
  }

  /** The blocks in order. `takes` leaves out a value it answers `false` for; the text stays. */
  blocks(takes?: (one: CrdtWritten) => boolean): readonly CrdtBlock[] {
    const { blocks, units } = this.#read()
    if (!takes) return blocks
    return blocks.map(({ id, in: within }) => ({
      id,
      in: within,
      attrs: attrsOf(this.#starts.get(id)!, "start", takes),
      text: spansOf(units.get(id)!, takes),
    }))
  }

  /** The frames by id, with blocks in them or not; `""` is the document. */
  frames(takes?: (one: CrdtWritten) => boolean): ReadonlyMap<string, CrdtFrame> {
    const within = new Map<string, string>()
    const entry = (id: string) => standing(this.#frames.get(id)!.attrs.get("in"))
    for (const id of this.#frames.keys()) {
      const to = entry(id)?.v[0]
      within.set(id, id !== "" && typeof to === "string" && this.#frames.has(to) ? to : "")
    }
    const over = circles(
      [...this.#frames.keys()],
      (id) => (id === "" ? undefined : within.get(id)),
      (id) => entry(id)?.w,
    )
    return new Map(
      [...this.#frames].map(([id, frame]) => [
        id,
        {
          id,
          in: over.has(id) ? "" : within.get(id)!,
          attrs: attrsOf(frame, "frame", takes),
          ...(over.has(id) ? { isOver: true as const } : {}),
        },
      ]),
    )
  }

  /** The unit before the place `offset` in the text of a block, which stays where it is as others type. */
  anchor(id: string, offset: number): string {
    return this.#unitBefore(id, offset).id
  }

  /** The block and the place in it that `unit` is before now; `undefined` when there is no such unit or its block is gone. */
  place(unit: string): { id: string; offset: number } | undefined {
    const view = this.#read()
    let one = this.#units.get(unit)
    while (one && !one.start && isCut(one)) one = one.before
    let start = one
    while (start && !start.start) start = start.before
    const id = start && view.host.get(start.id)
    const units = id === undefined ? undefined : view.units.get(id)
    if (!one || !units) return undefined
    let offset = 0
    if (!one.start) {
      for (const each of units) {
        offset += widthOf(each)
        if (each === one) return { id: id!, offset }
      }
      return undefined
    }
    const own = new Set<Unit>()
    for (let next = one.next; next && !next.start; next = next.next) own.add(next)
    for (const each of units) {
      if (own.has(each)) break
      offset += widthOf(each)
    }
    return { id: id!, offset: own.size && units.some((each) => own.has(each)) ? offset : one.id === id ? 0 : offset }
  }

  /** The sites whose changes are in the text or the attributes of a block. */
  sitesIn(id: string): Set<string> {
    const units = this.#read().units.get(id) ?? []
    const sites = new Set(units.map(({ s }) => s))
    for (const register of this.#starts.get(id)?.attrs.values() ?? []) {
      const one = standing(register)
      if (one) sites.add(one.w.s)
    }
    return sites
  }

  /** A short text that is the same for two copies only while they hold the same document. */
  digest(): string {
    return crdtHash(jsonOf([this.blocks(), [...this.frames().values()].sort((a, b) => (a.id < b.id ? -1 : 1))]))
  }

  /** The blocks as their starts make them. */
  #read(): View {
    return (this.#view ??= viewOf(this.#first, this.#starts))
  }

  #draft(splits: Set<string>): CrdtDraft {
    const block = (id: string): Unit[] => {
      const units = this.#read().units.get(id)
      if (!units) throw new RangeError(`No block ${JSON.stringify(id)} in this document`)
      return units
    }
    const unitsBetween = (id: string, from: number, to: number): Unit[] => {
      let at = 0
      return block(id).filter((unit) => {
        const start = at
        at += widthOf(unit)
        return start >= from && at <= to
      })
    }
    /** The start whose text `unit` is in. */
    const startOf = (unit: Unit): string => {
      let one = unit
      while (!one.start) one = one.before!
      return one.id
    }
    return {
      blocks: () => this.blocks(),
      frames: () => this.frames(),
      type: (id, at, text) => {
        block(id)
        this.#type(this.#unitBefore(id, at), text)
      },
      cut: (id, from, to) => this.#cut(unitsBetween(id, from, to)),
      mark: (id, from, to, g, value) => {
        const v: Maybe = value === undefined ? [] : [value]
        const units = unitsBetween(id, from, to).filter(({ marks }) => !same(standing(marks?.get(g))?.v ?? [], v))
        for (const r of parted(rangesOf(units), RANGES_MAX)) this.#commit({ k: "mark", r, g, v })
      },
      hold: (id, at, value) => {
        const units = unitsBetween(id, at, at + 1).filter(({ text }) => text === undefined)
        if (units.length) this.#commit({ k: "mark", r: rangesOf(units), g: "", v: [value] })
      },
      set: (id, attrs) => this.#set(id, attrs),
      split: (id, at, { attrs, in: within }) => {
        block(id)
        const left = this.#unitBefore(id, at)
        const start = { start: attrs, ...(within === undefined ? {} : { in: within }), of: startOf(left) }
        const made = keyOf(this.#add(left, [start]).l, this.site)
        splits.add(made)
        return made
      },
      add: (after, blocks) => {
        let left = after === undefined ? this.#first : this.#endOf(after)
        const of = after === undefined ? undefined : startOf(left)
        return blocks.map(({ attrs, in: within, text = [] }) => {
          const start = {
            start: attrs,
            ...(within === undefined ? {} : { in: within }),
            ...(of === undefined ? {} : { of }),
          }
          const id = keyOf(this.#add(left, [start]).l, this.site)
          left = this.#type(this.#units.get(id)!, text)
          return id
        })
      },
      join: (id, into) => {
        block(id)
        block(into)
        this.#set(id, { gone: into })
      },
      remove: (id) => {
        this.#cut(block(id))
        if (id !== "") this.#set(id, { gone: true })
      },
      move: (ids, before) => {
        for (const id of ids) block(id)
        this.#move(ids, before)
      },
      frame: (a, within) => keyOf(this.#commit({ k: "frame", a, in: within }).l, this.site),
      put: (id, within) => {
        if (this.#starts.has(id)) for (const [one, now] of this.#followers([id], "in")) this.#set(one, { in: now })
        this.#set(id, { in: within })
      },
    }
  }

  /** The last unit of the text of `id` before `offset`, else its start. */
  #unitBefore(id: string, offset: number): Unit {
    let at = 0
    let left = this.#units.get(id)
    if (!left) throw new RangeError(`No block ${JSON.stringify(id)} in this document`)
    for (const unit of this.#read().units.get(id) ?? []) {
      if (at >= offset) break
      at += widthOf(unit)
      left = unit
    }
    return left
  }

  /** The last unit before the next start behind the text of `id`, removed ones counted. */
  #endOf(id: string): Unit {
    let unit = this.#unitBefore(id, Infinity)
    // The text a joined start had may be removed, and what is put behind the block goes behind that start too.
    for (const start of this.#starts.values())
      if (joinOf(start) && this.#read().host.get(start.id) === id && isAfter(start.unit, unit)) unit = start.unit
    while (unit.next && !unit.next.start) unit = unit.next
    return unit
  }

  /** Adds `pieces` right after `left`. */
  #add(left: Unit, u: CrdtPiece[], m?: Attributes): CrdtOp {
    const at: [string, 0 | 1] = left.right.length ? [left.next!.id, 0] : [left.id, 1]
    return this.#commit({ k: "add", at, u, ...(m && Object.keys(m).length ? { m } : {}) })
  }

  /** Adds `text` right after `left`; gives its last unit. */
  #type(left: Unit, text: readonly CrdtSpan[]): Unit {
    let last = left
    for (const { text: own, atom, marks } of text) {
      const pieces: CrdtPiece[] =
        own === undefined
          ? [{ atom: atom ?? null }]
          : parted([...own.toWellFormed()], UNITS_MAX).map((part) => part.join(""))
      for (const piece of pieces) {
        const op = this.#add(last, [piece], marks)
        last = this.#units.get(keyOf(endOf(op) - 1, this.site))!
      }
    }
    return last
  }

  #cut(units: readonly Unit[]): void {
    for (const r of parted(rangesOf(units), RANGES_MAX)) this.#commit({ k: "cut", r })
  }

  #set(id: string, attrs: Attributes): void {
    const holder: Holder | undefined = id === "" ? this.#frames.get("") : (this.#starts.get(id) ?? this.#frames.get(id))
    if (!holder) throw new RangeError(`No block or frame ${JSON.stringify(id)} in this document`)
    const a: Record<string, Maybe> = {}
    for (const [key, value] of Object.entries(attrs)) {
      const now: Maybe = value === undefined ? [] : [value]
      const was = written(holder, key)
      if (PLACES.has(key) ? !was || !same(was, now) : !same(was ?? [], now)) a[key] = now
    }
    if (Object.keys(a).length) this.#commit({ k: "set", id, a })
  }

  /** The blocks beside `ids` whose place or frame is that of one of them, with the one they have now. */
  #followers(ids: readonly string[], key: "in" | "to"): Array<[id: string, now: string]> {
    const { run, host, order, blocks } = this.#read()
    const frames = new Map(blocks.map((one) => [one.id, one.in]))
    const own = new Set(ids)
    return order.flatMap((start): Array<[string, string]> => {
      if (own.has(start.id) || start.of === undefined || written(start, key)) return []
      if (!own.has(host.get(start.of) ?? start.of)) return []
      return [[start.id, key === "in" ? (frames.get(start.id) ?? frameOf(start, this.#starts)) : run.get(start.id)!]]
    })
  }

  #move(ids: readonly string[], before: string | undefined): void {
    for (const [id, now] of this.#followers(ids, "to")) {
      if (now.startsWith("joined|")) continue
      const cut = now.lastIndexOf("|")
      this.#set(id, { to: now === "" ? undefined : [now.slice(0, cut), now.slice(cut + 1)] })
    }
    const { order, run } = this.#read()
    const own = new Set(ids)
    let moved = [...ids]
    let at = before === undefined ? -1 : order.findIndex(({ id }) => id === before)
    // Nothing stands before the beginning, so what is moved there goes behind it.
    while (at >= 0 && at < order.length && (order[at]!.id === "" || own.has(order[at]!.id))) at++
    for (;;) {
      const next = at < 0 ? undefined : order[at]
      const place = next && run.get(next.id)!
      if (place === undefined || place === "") return this.#place(moved, next?.id ?? "", lastAt(run, next?.id ?? ""))
      const members = order.slice(at).filter(({ id }) => !own.has(id) && run.get(id) === place)
      if (!place.startsWith("joined|")) {
        const cut = place.lastIndexOf("|")
        const [anchor, pos] = [place.slice(0, cut), place.slice(cut + 1)]
        const isFirst = !order.slice(0, at).some(({ id }) => !own.has(id) && run.get(id) === place)
        const all = positionsAt(run, anchor)
        const index = all.indexOf(pos)
        if (isFirst) return this.#place(moved, anchor, index ? all[index - 1]! : "", pos)
        return this.#place([...moved, ...members.map(({ id }) => id)], anchor, pos, all[index + 1])
      }
      // What was split from a joined block has no place of its own that another could stand before.
      moved = [...moved, ...members.map(({ id }) => id)]
      for (const id of moved) own.add(id)
      while (at < order.length && own.has(order[at]!.id)) at++
    }
  }

  #place(ids: readonly string[], anchor: string, low: string, high?: string): void {
    let last = low
    for (const id of ids) {
      last = between(last, high) + markOf(this.site)
      this.#set(id, { to: [anchor, last] })
    }
  }

  #record(run: () => void): CrdtOp[] {
    const made: CrdtOp[] = []
    this.#made = made
    try {
      run()
    } finally {
      this.#made = undefined
    }
    return made
  }

  /** Makes a change of this site. */
  #commit(body: Body): CrdtOp {
    const knew = this.#knew.get(this.site)
    const d: Record<string, number> = {}
    for (const [site, end] of this.#ends) if (site !== this.site && knew?.[site] !== end) d[site] = end
    const op: CrdtOp = {
      s: this.site,
      l: this.#clock,
      p: this.#ends.get(this.site) ?? 0,
      ...(Object.keys(d).length ? { d } : {}),
      ...body,
    }
    this.#run(op)
    this.#made!.push(op)
    return op
  }

  #receive(op: CrdtOp): void {
    const end = this.#ends.get(op.s) ?? 0
    if (endOf(op) <= end) return
    if (this.#isNext(op)) this.#run(partOf(op, end)!)
    else if (this.#pending.length < PENDING_MAX) this.#pending.push(op)
  }

  /** A stamp past the clock is never one of an honest site, which knew no more than what this change follows. */
  #isNext(op: CrdtOp): boolean {
    const end = this.#ends.get(op.s) ?? 0
    if (op.p !== end && !(op.l < end && op.k === "add")) return false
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

  /** The units of `ranges` that are here and that `knew` has, each once: one walk over the text when they name more than it has. */
  #unitsIn(ranges: readonly Range[], knew?: CrdtVersion): Unit[] {
    const bySite = new Map<string, Array<[from: number, to: number]>>()
    for (const [s, at, count] of ranges) {
      const own = bySite.get(s)
      const range: [number, number] = [at, Math.min(at + count, knew ? (knew[s] ?? 0) : Infinity)]
      if (range[1] <= range[0]) continue
      if (own) own.push(range)
      else bySite.set(s, [range])
    }
    let count = 0
    for (const [s, own] of bySite) {
      const merged: Array<[number, number]> = []
      for (const [from, to] of own.sort(([a], [b]) => a - b)) {
        const last = merged.at(-1)
        if (last && from <= last[1]) last[1] = Math.max(last[1], to)
        else merged.push([from, to])
      }
      bySite.set(s, merged)
      for (const [from, to] of merged) count += to - from
    }
    const found: Unit[] = []
    if (count <= this.#units.size) {
      for (const [s, own] of bySite)
        for (const [from, to] of own)
          for (let l = from; l < to; l++) {
            const unit = this.#units.get(keyOf(l, s))
            if (unit && !unit.start) found.push(unit)
          }
      return found
    }
    for (let unit = this.#first.next; unit; unit = unit.next) {
      const own = unit.start ? undefined : bySite.get(unit.s)
      if (!own) continue
      let [low, high] = [0, own.length]
      while (low < high) {
        const middle = (low + high) >> 1
        if (own[middle]![1] <= unit.l) low = middle + 1
        else high = middle
      }
      if (low < own.length && own[low]![0] <= unit.l) found.push(unit)
    }
    return found
  }

  /** Writes `op` into the log and the document. A name in it that its site cannot have known is left out everywhere. */
  #run(op: CrdtOp): void {
    this.#runs++
    let knew = this.#knew.get(op.s)
    if (!knew) this.#knew.set(op.s, (knew = {}))
    for (const [site, end] of Object.entries(op.d ?? {})) knew[site] = Math.max(knew[site] ?? 0, end)
    const isKnown = ({ l, s }: { l: number; s: string }) => s === "" || l < (knew[s] ?? 0)
    const w: Write = { l: op.l, s: op.s, backs: [], isBack: false, targets: [] }
    this.#write(op, w, knew, isKnown)
    const end = endOf(op)
    knew[op.s] = end
    this.#ends.set(op.s, end)
    this.#clock = Math.max(this.#clock, end)
    this.#keep(op)
    this.#view = undefined
  }

  #write(op: CrdtOp, w: Write, knew: CrdtVersion, isKnown: (one: { l: number; s: string }) => boolean): void {
    switch (op.k) {
      case "add": {
        const beside = this.#units.get(op.at[0])
        if (beside && isKnown(beside)) this.#insert(beside, op.at[1], op, w)
        return
      }
      case "frame": {
        const frame: Holder = { id: keyOf(op.l, op.s), attrs: new Map([["in", [{ w, v: [op.in] }]]]) }
        for (const [key, value] of Object.entries(op.a)) frame.attrs.set(key, [{ w, v: [value] }])
        this.#frames.set(frame.id, frame)
        return
      }
      case "undo": {
        this.#writes.set(keyOf(op.l, op.s), w)
        for (const l of new Set(op.of)) {
          const target = this.#writes.get(keyOf(l, op.s))
          if (!target || target === w) continue
          w.targets.push(target)
          target.backs.push(w)
        }
        takeBack(w.targets)
        return
      }
      case "set": {
        this.#writes.set(keyOf(op.l, op.s), w)
        const start = op.id === "" ? undefined : this.#starts.get(op.id)
        const holder = start ?? this.#frames.get(op.id)
        if (!holder || (op.id !== "" && !isKnown(stampOf(op.id)))) return
        for (const [key, v] of Object.entries(op.a)) writeIn(registerIn(holder.attrs, key), w, v)
        if (start && typeof op.a.gone?.[0] === "string") start.joins.set(w, { ...knew, [op.s]: op.l })
        return
      }
      case "cut":
        this.#writes.set(keyOf(op.l, op.s), w)
        for (const unit of this.#unitsIn(op.r, knew)) writeIn((unit.cut ??= []), w, true)
        return
      case "mark":
        this.#writes.set(keyOf(op.l, op.s), w)
        for (const unit of this.#unitsIn(op.r, knew))
          if (op.g !== "" || unit.text === undefined) writeIn(registerIn((unit.marks ??= new Map()), op.g), w, op.v)
    }
  }

  #insert(beside: Unit, side: 0 | 1, op: CrdtOp & { k: "add" }, w: Write): void {
    const marks = Object.entries(op.m ?? {})
    let l = op.l
    let at = beside
    let isLeft = side === 0
    for (const piece of op.u)
      for (const one of typeof piece === "string" ? piece : [piece]) {
        const unit = unitOf(l, op.s, keyOf(l, op.s))
        if (typeof one === "string") unit.text = one
        else if ("start" in one) {
          const attrs = new Map(
            Object.entries(one.start).map(([key, v]): [string, Register<Maybe>] => [key, [{ w, v: [v] }]]),
          )
          if (one.in !== undefined) attrs.set("in", [{ w, v: [one.in] }])
          const of = one.of !== undefined && this.#starts.has(one.of) ? one.of : undefined
          unit.start = { id: unit.id, attrs, unit, of, joins: new Map() }
          this.#starts.set(unit.id, unit.start)
        }
        if (!unit.start && (marks.length || unit.text === undefined)) {
          unit.marks = new Map(marks.map(([key, v]): [string, Register<Maybe>] => [key, [{ w, v: [v] }]]))
          if (typeof one !== "string" && "atom" in one) unit.marks.set("", [{ w, v: [one.atom] }])
        }
        hang(unit, at, isLeft)
        this.#units.set(unit.id, unit)
        at = unit
        isLeft = false
        l++
      }
  }

  /** Adds `op` to the log, to the change its site types on from when it is one. */
  #keep(op: CrdtOp): void {
    const index = this.#last.get(op.s)
    const last = index === undefined ? undefined : this.#log[index]
    const [text, more] = [last?.k === "add" ? last.u.at(-1) : undefined, op.k === "add" ? op.u[0] : undefined]
    if (
      last?.k === "add" &&
      op.k === "add" &&
      typeof text === "string" &&
      typeof more === "string" &&
      op.u.length === 1 &&
      !op.d &&
      op.l === endOf(last) &&
      op.at[1] === 1 &&
      op.at[0] === keyOf(op.l - 1, op.s) &&
      text.length < JOINED_MAX &&
      same(last.m, op.m)
    ) {
      this.#log[index!] = { ...last, u: [...last.u.slice(0, -1), text + more] }
      return
    }
    this.#last.set(op.s, this.#log.length)
    this.#log.push(op)
  }
}

const unitOf = (l: number, s: string, id: string): Unit => ({
  id,
  l,
  s,
  before: undefined,
  next: undefined,
  left: [],
  right: [],
  cut: undefined,
  marks: undefined,
})

function stampOf(id: string): { l: number; s: string } {
  const at = id.indexOf("@")
  return { l: Number(id.slice(0, at)), s: id.slice(at + 1) }
}

function parted<T>(items: readonly T[], size: number): T[][] {
  const parts: T[][] = []
  for (let at = 0; at < items.length; at += size) parts.push(items.slice(at, at + size))
  return parts
}

/** Of units that hang on one side of another, texts and values stand before starts, so what is typed at the end of a block stays in it. */
const standsBefore = (a: Unit, b: Unit) => (a.start ? 1 : 0) - (b.start ? 1 : 0) || (isLater(a, b) ? 1 : -1)

/** Puts `unit` into the sequence, on the side of `at` it hangs on. */
function hang(unit: Unit, at: Unit, isLeft: boolean): void {
  const beside = isLeft ? at.left : at.right
  let index = beside.length
  while (index && standsBefore(unit, beside[index - 1]!) < 0) index--
  let before: Unit | undefined
  if (index < beside.length) {
    let next = beside[index]!
    while (next.left.length) next = next.left[0]!
    before = next.before
  } else if (isLeft) before = at.before
  else {
    before = at
    while (before.right.length) before = before.right.at(-1)!
  }
  beside.splice(index, 0, unit)
  unit.before = before
  unit.next = before?.next
  if (before) before.next = unit
  if (unit.next) unit.next.before = unit
}

function isAfter(unit: Unit, other: Unit): boolean {
  for (let one = other.next; one; one = one.next) if (one === unit) return true
  return false
}

/** Reads again which of `writes`, and of those they take back, are taken back. A write is later than each it takes back, so each is read once. */
function takeBack(writes: readonly Write[]): void {
  let left = [...writes]
  while (left.length) {
    left.sort((a, b) => a.l - b.l)
    const one = left.pop()!
    left = left.filter((each) => each !== one)
    const isBack = one.backs.some((back) => !back.isBack)
    if (isBack === one.isBack) continue
    one.isBack = isBack
    left.push(...one.targets)
  }
}

/** One of each circle of `next`: the one whose `written` is the latest, of those that have one. */
function circles(
  ids: readonly string[],
  next: (id: string) => string | undefined,
  writtenBy: (id: string) => Write | undefined,
): Set<string> {
  const found = new Set<string>()
  const done = new Set<string>()
  for (const id of ids) {
    const path: string[] = []
    const places = new Map<string, number>()
    let one: string | undefined = id
    while (one !== undefined && !done.has(one) && !places.has(one)) {
      places.set(one, path.length)
      path.push(one)
      one = next(one)
    }
    const from = one === undefined || done.has(one) ? undefined : places.get(one)
    if (from !== undefined) {
      let latest: { id: string; w: Write } | undefined
      for (const each of path.slice(from)) {
        const w = writtenBy(each)
        if (w && (!latest || isLater(w, latest.w))) latest = { id: each, w }
      }
      if (latest) found.add(latest.id)
    }
    for (const each of path) done.add(each)
  }
  return found
}

/** The value `of` gives for `id`, or for the one `next` names until it gives one. */
function through<T>(
  id: string,
  known: Map<string, T>,
  of: (id: string) => T | undefined,
  next: (id: string) => string,
): T {
  const path: string[] = []
  let one = id
  let value = known.get(one) ?? of(one)
  while (value === undefined) {
    path.push(one)
    one = next(one)
    value = known.get(one) ?? of(one)
  }
  known.set(one, value)
  for (const each of path) known.set(each, value)
  return value
}

/** The joins that are followed, by start: a circle of them is left at the one written last. */
function joinsOf(starts: ReadonlyMap<string, Start>): Map<string, { into: string; w: Write }> {
  const joins = new Map<string, { into: string; w: Write }>()
  for (const start of starts.values()) {
    const join = joinOf(start)
    if (join && starts.has(join.into)) joins.set(start.id, join)
  }
  const next = (id: string) => joins.get(id)?.into ?? starts.get(id)!.of
  for (;;) {
    const over = circles([...joins.keys()], next, (id) => joins.get(id)?.w)
    if (!over.size) return joins
    for (const id of over) joins.delete(id)
  }
}

/** The frame a start stands in. */
function frameOf(
  start: Start,
  starts: ReadonlyMap<string, Start>,
  joins = joinsOf(starts),
  known = new Map<string, string>(),
) {
  return through(
    start.id,
    known,
    (id) => {
      if (joins.has(id)) return undefined
      const one = starts.get(id)!
      const own = written(one, "in")
      return own ? String(own[0] ?? "") : one.of === undefined ? "" : undefined
    },
    (id) => joins.get(id)?.into ?? starts.get(id)!.of!,
  )
}

/** The positions of the blocks that were moved before `anchor`, in order. */
const positionsAt = (run: ReadonlyMap<string, string>, anchor: string): string[] =>
  [
    ...new Set(
      [...run.values()].flatMap((place) => {
        const cut = place.lastIndexOf("|")
        return cut >= 0 && !place.startsWith("joined|") && place.slice(0, cut) === anchor ? [place.slice(cut + 1)] : []
      }),
    ),
  ].sort((a, b) => (a < b ? -1 : 1))
const lastAt = (run: ReadonlyMap<string, string>, anchor: string) => positionsAt(run, anchor).at(-1) ?? ""

function viewOf(first: Unit, starts: ReadonlyMap<string, Start>): View {
  const own = new Map<string, Unit[]>()
  const index = new Map<string, number>()
  let live: Unit[] = []
  for (let unit: Unit | undefined = first; unit; unit = unit.next) {
    if (unit.start) {
      own.set(unit.id, (live = []))
      index.set(unit.id, index.size)
    } else if (!isCut(unit)) live.push(unit)
  }
  const joins = joinsOf(starts)
  const ownPlaces = new Map<string, string>()
  const placeOf = (one: Start): string | undefined => {
    const to = written(one, "to")
    if (!to) return one.of === undefined ? "" : undefined
    if (!to.length) return ""
    const [anchor, pos] = to[0] as [string, string]
    return starts.has(anchor) ? `${anchor}|${pos}` : ""
  }
  /** The place a start has when no block was joined to another. */
  const ownPlace = (id: string) =>
    through(
      id,
      ownPlaces,
      (one) => placeOf(starts.get(one)!),
      (one) => starts.get(one)!.of!,
    )
  const run = new Map<string, string>()
  for (const id of index.keys())
    through(
      id,
      run,
      (one) => {
        const into = joins.get(one)?.into
        if (into === undefined) return placeOf(starts.get(one)!)
        const isBehind = ownPlace(one) === ownPlace(into) && index.get(into)! < index.get(one)!
        return isBehind ? undefined : `joined|${one}`
      },
      (one) => joins.get(one)?.into ?? starts.get(one)!.of!,
    )

  const inRun = new Map<string, Start[]>()
  const moved = new Map<string, Array<{ pos: string; place: string }>>()
  for (const id of index.keys()) {
    const place = run.get(id)!
    const group = inRun.get(place)
    if (group) {
      group.push(starts.get(id)!)
      continue
    }
    inRun.set(place, [starts.get(id)!])
    if (place === "" || place.startsWith("joined|")) continue
    const cut = place.lastIndexOf("|")
    const anchor = place.slice(0, cut)
    const at = { pos: place.slice(cut + 1), place }
    const beside = moved.get(anchor)
    if (beside) beside.push(at)
    else moved.set(anchor, [at])
  }
  let list: Start[] = []
  const putMoved = (anchor: string) => {
    for (const { place } of (moved.get(anchor) ?? []).sort((a, b) => (a.pos < b.pos ? -1 : 1)))
      for (const start of inRun.get(place)!) list.push(start)
  }
  for (const id of index.keys()) {
    // The beginning has no place before it, so what is moved before it stands at the end.
    if (id !== "") putMoved(id)
    if (run.get(id) === "") list.push(starts.get(id)!)
  }
  putMoved("")

  const next = (id: string) => joins.get(id)?.into ?? (written(starts.get(id)!, "to") ? undefined : starts.get(id)!.of)
  const isUnder = (id: string, top: string) => {
    for (let one: string | undefined = id; one !== undefined; one = next(one)) if (one === top) return true
    return false
  }
  let behind = [...joins]
    .filter(([id]) => run.get(id) === `joined|${id}`)
    .sort(([, a], [, b]) => (isLater(a.w, b.w) ? 1 : -1))
  const attached = new Set<string>()
  while (behind.length) {
    const listed = new Set(list)
    const at = behind.findIndex(([, { into }]) => listed.has(starts.get(into)!))
    const [id, { into, w }] = behind[at]!
    behind = behind.toSpliced(at, 1)
    const knew = starts.get(id)!.joins.get(w) ?? {}
    // What the joining member saw split off already stays a block behind the joined text.
    const last = list.findLastIndex(
      (one) =>
        one.id === into || ((joins.has(one.id) || one.unit.l >= (knew[one.unit.s] ?? 0)) && isUnder(one.id, into)),
    )
    list = list.toSpliced(last + 1, 0, ...inRun.get(`joined|${id}`)!)
    attached.add(id)
  }

  const host = new Map<string, string>()
  const units = new Map<string, Unit[]>()
  for (const [at, start] of list.entries()) {
    const join = joins.get(start.id)
    if (!join) {
      host.set(start.id, start.id)
      units.set(start.id, own.get(start.id)!)
      continue
    }
    let before = at - 1
    if (!attached.has(start.id)) while (before > 0 && !isUnder(list[before]!.id, join.into)) before--
    const id = host.get(list[before]!.id)!
    host.set(start.id, id)
    units.set(id, [...units.get(id)!, ...own.get(start.id)!])
  }

  const frames = new Map<string, string>()
  const order = list.filter(({ id }) => !joins.has(id))
  const blocks = order.flatMap((start): CrdtBlock[] => {
    const { id } = start
    const text = units.get(id)!
    if (!text.length && (id === "" || written(start, "gone")?.[0] === true)) return []
    return [{ id, in: frameOf(start, starts, joins, frames), attrs: attrsOf(start, "start"), text: spansOf(text) }]
  })
  return { blocks, units, host, order, run }
}

function attrsOf(holder: Holder, what: "start" | "frame", takes?: (one: CrdtWritten) => boolean): Attributes {
  const found: Array<[string, unknown]> = []
  for (const [key, register] of holder.attrs) {
    const one = PLACES.has(key) ? undefined : standing(register)
    if (one?.v.length && (!takes || takes({ what, id: holder.id, key, value: one.v[0], site: one.w.s })))
      found.push([key, one.v[0]])
  }
  return Object.fromEntries(found.sort(([a], [b]) => (a < b ? -1 : 1)))
}

const NO_MARKS = {}
function spansOf(units: readonly Unit[], takes?: (one: CrdtWritten) => boolean): CrdtSpan[] {
  const spans: CrdtSpan[] = []
  let last = ""
  for (const { text, marks: registers } of units) {
    const found: Array<[string, unknown]> = []
    for (const [key, register] of registers ?? []) {
      const one = key === "" ? undefined : standing(register)
      if (one?.v.length && (!takes || takes({ what: "mark", id: "", key, value: one.v[0], site: one.w.s })))
        found.push([key, one.v[0]])
    }
    const marks = found.length ? Object.fromEntries(found.sort(([a], [b]) => (a < b ? -1 : 1))) : NO_MARKS
    const key = found.length ? jsonOf(marks) : "{}"
    const before = spans.at(-1)
    if (text === undefined) {
      const { v, w } = standing(registers!.get(""))!
      if (!takes || takes({ what: "atom", id: "", key: "", value: v[0], site: w.s })) spans.push({ atom: v[0], marks })
    } else if (before?.text !== undefined && key === last) before.text += text
    else spans.push({ text, marks })
    last = key
  }
  return spans
}
