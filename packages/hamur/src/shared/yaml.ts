/** The levels a value nests at most: what reads it, `JSON.stringify` too, does so by recursion. */
export const DEPTH_MAX = 1000
/** The characters the aliases of a document anyone may have written stand for at most. */
const UNTRUSTED_MAX = 1_000_000
/** Those of a file of the app. */
const APP_MAX = 100_000_000
/** The most text the search for the line of a flaw may parse, summed over the parts it tries. */
const SEARCH_BUDGET = 4_000_000

/** What the aliases of one untrusted document may still stand for; every YAML block of it takes from the same room. */
export interface UntrustedYaml {
  left: number
}

/** Who wrote a text: `"app"` for a file of the app its build reads, else what a request or an archive brought, which may be made to hurt. */
export type YamlTrust = "app" | UntrustedYaml

export const untrustedYaml = (): UntrustedYaml => ({ left: UNTRUSTED_MAX })

/** A value that is JSON, or what the document has that its value may not, with the line from 1 where that was found. */
export type YamlRead = { value: unknown; flaw?: undefined } | { flaw: string; line: number | undefined }

type Flaw = "cycle" | "depth" | "size"

interface Shape {
  /** The characters of its strings, numbers and keys and one for each value, those of an alias each time it stands. */
  size: number
  depth: number
}

/** The shape of `node`, each object of it visited once however often it stands. */
function shapeOf(node: object, level: number, met: Map<object, Shape | undefined>): Shape | "cycle" | "depth" {
  const known = met.get(node)
  if (known) return level + known.depth > DEPTH_MAX ? "depth" : known
  if (met.has(node)) return "cycle"
  if (level > DEPTH_MAX) return "depth"
  met.set(node, undefined)
  const shape: Shape = { size: 1, depth: 0 }
  if (!Array.isArray(node)) for (const key of Object.keys(node)) shape.size += key.length + 1
  for (const item of Object.values(node) as unknown[]) {
    if (typeof item !== "object" || item === null) {
      shape.size += typeof item === "string" ? item.length + 1 : typeof item === "number" ? String(item).length : 1
      continue
    }
    const inner = shapeOf(item, level + 1, met)
    if (typeof inner === "string") return inner
    shape.size += inner.size
    shape.depth = Math.max(shape.depth, inner.depth + 1)
  }
  met.set(node, shape)
  return shape
}

const measured = (value: unknown) => shapeOf([value], 0, new Map())

/** Whether a value, as `JSON.parse` gives it, nests deeper than `DEPTH_MAX`. */
export const isTooDeep = (value: unknown): boolean => measured(value) === "depth"

/**
 * How often `aliases` aliases to `anchors` anchors can repeat a character at most. A copy of it is a chain of aliases, each inside what
 * the one before stands for, so no anchor comes twice in a chain: with k aliases to an anchor there are at most 1 + k ways past it, and the
 * product over all anchors is the greatest when each has as many.
 */
const copiesOf = (anchors: number, aliases: number): number =>
  anchors >= aliases ? 2 ** aliases : (1 + aliases / anchors) ** anchors

const isAlphanumeric = (code: number): boolean =>
  (code >= 48 && code <= 57) || ((code | 32) >= 97 && (code | 32) <= 122)

/**
 * The most copies of a character that the aliases of `text` can make, whatever the parser takes for an alias: each `&` and `*` right
 * before a character counts, in a comment or a string too, but one inside a word that starts with a letter or a digit, such as
 * `AT&T`. An alias names an anchor of the same first character, so each character counts for itself. With the line from 1 where
 * `text` written out that often is over `max`, and `Infinity` copies.
 */
export function copiesIn(text: string, max = Infinity): { copies: number; line?: number } {
  const marks = new Map<number, { anchors: number; aliases: number; copies: number }>()
  let [copies, line, isWord, before] = [1, 1, false, 32]
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index)
    if (code === 10) line++
    if (code <= 32 || code === 44 || code === 91 || code === 93 || code === 123 || code === 125) isWord = false
    else if (code === 33 || code === 34 || code === 39) isWord = false
    else if (before <= 32 || before === 44 || before === 91 || before === 93 || before === 123 || before === 125)
      isWord = isAlphanumeric(code)
    const next = text.charCodeAt(index + 1)
    if ((code === 38 || code === 42) && next > 32 && !(isWord && isAlphanumeric(before))) {
      const mark = marks.get(next) ?? { anchors: 0, aliases: 0, copies: 1 }
      marks.set(next, mark)
      if (code === 38) mark.anchors++
      else mark.aliases++
      const now = mark.anchors && mark.aliases ? copiesOf(mark.anchors, mark.aliases) : 1
      copies = (copies / mark.copies) * now
      mark.copies = now
      if (copies > 1 && text.length * copies > max) return { copies: Infinity, line }
    }
    before = code
  }
  return { copies }
}

/** The line with which the value of `text` comes to have `flaw`; `undefined` when the search would write out more than `SEARCH_BUDGET` characters. */
function lineOf(text: string, parse: (text: string) => unknown, flaw: Flaw, copies: number): number | undefined {
  const ends = [...Array.from(text.matchAll(/\n/g), ({ index }) => index), text.length]
  if (text.length * copies * Math.ceil(Math.log2(ends.length)) > SEARCH_BUDGET) return undefined
  const hasFlaw = (end: number): boolean => {
    try {
      return flawOf(parse(text.slice(0, end))) === flaw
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

function flawOf(value: unknown): Flaw | undefined {
  const shape = measured(value)
  if (typeof shape === "string") return shape
  return shape.size > APP_MAX ? "size" : undefined
}

const tooMuch = (max: number): string => `aliases that can stand for over ${max.toLocaleString("en")} characters`

/** The names of the aliases in a line, over-read: a `*` in a string counts. */
const aliasesIn = (line: string): Set<string> =>
  new Set(Array.from(line.matchAll(/\*([^\s,[\]{}:*]+)/g), ([, name]) => name!))

function wordsFor(flaw: Flaw, line: string | undefined): string {
  if (flaw === "depth") return `more than ${DEPTH_MAX} levels`
  if (flaw === "size") return tooMuch(APP_MAX)
  const names = aliasesIn(line ?? "")
  return `${names.size === 1 ? `the alias *${[...names][0]}` : "an alias"}, which makes a cycle; the value must be JSON`
}

/**
 * What `parse`, the YAML parser, makes of `text`, when that is JSON of a size in keeping with the text: an alias stands for its whole
 * node wherever the value is written out, so a few lines of aliases to aliases are gigabytes, and the parser itself writes them out for a
 * list that is a key. So an untrusted text is refused before it is parsed, by the most its aliases can stand for; a file of the
 * app by what they do. Throws what `parse` throws.
 */
export function readYaml(text: string, parse: (text: string) => unknown, trust: YamlTrust): YamlRead {
  let copies = 1
  if (trust !== "app") {
    const found = copiesIn(text, trust.left)
    if (found.line !== undefined) return { flaw: tooMuch(UNTRUSTED_MAX), line: found.line }
    copies = found.copies
    if (copies > 1) trust.left -= text.length * copies
  }
  const value = parse(text)
  const flaw = flawOf(value)
  if (flaw === undefined) return { value }
  const line = lineOf(text, parse, flaw, copies)
  return { flaw: wordsFor(flaw, line === undefined ? undefined : text.split("\n")[line - 1]), line }
}
