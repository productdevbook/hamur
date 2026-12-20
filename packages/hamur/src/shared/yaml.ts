/** The levels a value nests at most: what reads it, `JSON.stringify` too, does so by recursion. */
export const DEPTH_MAX = 1000
/** The most text the search for the line of a flaw may parse, summed over the parts it tries. */
const SEARCH_BUDGET = 4_000_000

/** What the aliases of a document may still cost; every YAML block of it takes from the same room. */
export interface YamlRoom {
  /** The characters they stand for, beside twice the text's own. */
  aliased: number
  /** The characters the parser may copy, since each alias of a string can be a string of its own: aliases times text. */
  copied: number
  /** The keys the parser may compare to merge mappings with `<<`. */
  merged: number
}

/** The room of a document anyone may have written. */
export const yamlRoom = (): YamlRoom => ({ aliased: 4_000_000, copied: 100_000_000, merged: 50_000_000 })

/** The room of a data file of the app, which may be large and is read by its build alone. */
export const fileRoom = (): YamlRoom => ({ aliased: 100_000_000, copied: Infinity, merged: Infinity })

/** A value that is JSON, or what the document has that its value may not, with the line from 1 where that was found. */
export type YamlRead = { value: unknown; flaw?: undefined } | { flaw: string; line: number | undefined }

type Flaw = "cycle" | "depth" | "size" | "merge"

interface Shape {
  /** The characters of its strings, numbers and keys and one for each value, those of an alias each time it stands. */
  size: number
  depth: number
  /** The keys a merge of it copies. */
  keys: number
}

const ANCHOR = /(?:^|[\s,[{:?-])&([^\s,[\]{}]+)/gm
const ALIAS = /(?:^|[\s,[{:?-])\*([^\s,[\]{}]+)/gm
/** `<<` wherever it stands, its escapes of a quoted key too. */
const MERGE = /(?:<|\\x3c|\\u003c|\\U0000003c)(?:\\\r?\n[ \t]*)?(?:<|\\x3c|\\u003c|\\U0000003c)/gi
const MARK = /^\uE000\d+\uE000$/

/** Both `*a:` and `*a :` may be an alias as a key. */
const nameOf = (written: string): string => written.replace(/:+$/, "")

/** `text` with each `<<` a key of its own, which the parser keeps without a merge. */
export function markMerges(text: string): string {
  let count = 0
  return text.replace(MERGE, () => `\uE000${count++}\uE000`)
}

/** The shape of `node`, each object of it visited once however often it stands. */
function shapeOf(
  node: object,
  level: number,
  met: Map<object, Shape | undefined>,
  work: { merged: number },
): Shape | "cycle" | "depth" {
  const known = met.get(node)
  if (known) return level + known.depth > DEPTH_MAX ? "depth" : known
  if (met.has(node)) return "cycle"
  if (level > DEPTH_MAX) return "depth"
  met.set(node, undefined)
  const shape: Shape = { size: 1, depth: 0, keys: 0 }
  const keys = Array.isArray(node) ? undefined : Object.keys(node)
  const items: unknown[] = Array.isArray(node) ? node : Object.values(node)
  let merges = false
  for (let index = 0; index < items.length; index++) {
    const item = items[index]
    const key = keys?.[index]
    if (key !== undefined) shape.size += key.length + 1
    const isMerge = key !== undefined && MARK.test(key)
    if (isMerge) merges = true
    else if (key !== undefined) shape.keys++
    if (typeof item !== "object" || item === null) {
      shape.size += typeof item === "string" ? item.length + 1 : typeof item === "number" ? String(item).length : 1
      continue
    }
    const inner = shapeOf(item, level + 1, met, work)
    if (typeof inner === "string") return inner
    shape.size += inner.size
    shape.depth = Math.max(shape.depth, inner.depth + 1)
    if (isMerge || key === undefined) shape.keys += inner.keys
  }
  if (merges) work.merged += shape.keys ** 2
  met.set(node, shape)
  return shape
}

const measured = (value: unknown, work = { merged: 0 }) => shapeOf([value], 0, new Map(), work)

/** Whether a value, as `JSON.parse` gives it, nests deeper than `DEPTH_MAX`. */
export const isTooDeep = (value: unknown): boolean => measured(value) === "depth"

function readIn(
  text: string,
  parse: (text: string) => unknown,
  room: YamlRoom,
): { value: unknown; flaw?: undefined } | { flaw: Flaw } {
  const anchors = new Set(Array.from(text.matchAll(ANCHOR), ([, name]) => nameOf(name!)))
  let aliases = 0
  if (anchors.size > 0) for (const [, name] of text.matchAll(ALIAS)) if (anchors.has(nameOf(name!))) aliases++
  room.copied -= aliases * text.length
  if (room.copied < 0) return { flaw: "size" }
  if (room.merged !== Infinity) {
    const marked = markMerges(text)
    if (marked !== text) {
      const work = { merged: 0 }
      const shape = measured(parse(marked), work)
      if (typeof shape === "string") return { flaw: shape }
      room.merged -= work.merged
      if (room.merged < 0) return { flaw: "merge" }
    }
  }
  const value = parse(text)
  const shape = measured(value)
  if (typeof shape === "string") return { flaw: shape }
  room.aliased -= Math.max(0, shape.size - 2 * text.length)
  return room.aliased < 0 ? { flaw: "size" } : { value }
}

/** The line with which `text` comes to have a flaw; `undefined` when the search would parse more than `SEARCH_BUDGET` characters. */
function lineOf(text: string, parse: (text: string) => unknown, room: YamlRoom): number | undefined {
  const ends = [...Array.from(text.matchAll(/\n/g), ({ index }) => index), text.length]
  if (text.length * Math.ceil(Math.log2(ends.length)) > SEARCH_BUDGET) return undefined
  const hasFlaw = (end: number): boolean => {
    try {
      return readIn(text.slice(0, end), parse, { ...room }).flaw !== undefined
    } catch {
      return false
    }
  }
  let [low, high] = [0, ends.length - 1]
  while (low < high) {
    const middle = (low + high) >> 1
    if (hasFlaw(ends[middle]!)) high = middle
    else low = middle + 1
  }
  return low + 1
}

function wordsFor(flaw: Flaw, line: string | undefined): string {
  if (flaw === "depth") return `more than ${DEPTH_MAX} levels`
  if (flaw === "size") return "aliases that expand to too much text"
  if (flaw === "merge") return "too many keys merged with <<"
  const names = new Set(Array.from((line ?? "").matchAll(ALIAS), ([, name]) => nameOf(name!)))
  return `${names.size === 1 ? `the alias *${[...names][0]}` : "an alias"}, which makes a cycle; the value must be JSON`
}

/**
 * What `parse`, the YAML parser, makes of `text`, when that is JSON whose size is that of the text: an alias stands for its whole node
 * wherever the value is written out, so a few lines of aliases to aliases are gigabytes. Throws what `parse` throws.
 */
export function readYaml(text: string, parse: (text: string) => unknown, room: YamlRoom = yamlRoom()): YamlRead {
  const before = { ...room }
  const read = readIn(text, parse, room)
  if (read.flaw === undefined) return read
  const line = lineOf(text, parse, before)
  return { flaw: wordsFor(read.flaw, line === undefined ? undefined : text.split("\n")[line - 1]), line }
}
