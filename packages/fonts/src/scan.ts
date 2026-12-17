import { DiagnosticError } from "hamur/kit"
import { HAMUR_E5705 } from "./diagnostics/HAMUR_E5705.ts"

export interface FamilyName {
  name: string
  /** The range of the name in the CSS text, quotes included. */
  start: number
  end: number
}

export interface FamilyUse {
  /** Generic families and CSS-wide keywords are left out. */
  names: FamilyName[]
  /** The generic family the list ends with. */
  generic?: string
}

/** What a fallback face needs of an `@font-face` rule the app wrote. */
export interface DeclaredFace {
  /** The family as the rule writes it, and as the fallback face is named. */
  family: string
  /** The `url()` sources of the last `src` descriptor, in order; empty with `local()` sources only. */
  urls: string[]
  /** `"400"` for `normal`, `"700"` for `bold`, else as written. */
  weight?: string
  /** `font-style` as written, lower-cased. */
  style?: string
  /** The rule has no `unicode-range`, or one that holds U+0061. */
  latin: boolean
  /** The rule sets `size-adjust`, `ascent-override`, `descent-override` or `line-gap-override`. */
  adjusted: boolean
}

export interface CssScan {
  /** One per `font-family`, `font` or custom property declaration that names families, in source order. */
  uses: FamilyUse[]
  /** One per `@font-face` rule of the text that names a family, in source order. */
  declared: DeclaredFace[]
  /** Where a rule may be inserted: after the leading `@charset`, `@import` and `@layer <names>;` statements. */
  insertAt: number
}

export interface ScanOptions {
  /** Which custom properties are read as family lists; default `"font-prefixed-only"`. */
  customProperties?: boolean | "font-prefixed-only"
}

const GENERIC = new Set([
  "serif",
  "sans-serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui",
  "ui-serif",
  "ui-sans-serif",
  "ui-monospace",
  "ui-rounded",
  "emoji",
  "math",
  "fangsong",
])
const CSS_WIDE = new Set(["inherit", "initial", "unset", "revert", "revert-layer", "default"])

export const SYSTEM_FAMILIES = [
  "-apple-system",
  "BlinkMacSystemFont",
  "Arial",
  "Helvetica",
  "Helvetica Neue",
  "Times New Roman",
  "Georgia",
  "Courier New",
  "Verdana",
  "Tahoma",
  "Trebuchet MS",
  "Menlo",
  "Monaco",
  "Consolas",
  "Segoe UI",
  "Roboto",
  "SF Pro",
  "Noto Sans",
  "Ubuntu",
  "Cantarell",
  "Apple Color Emoji",
  "Segoe UI Emoji",
  "Segoe UI Symbol",
  "Noto Color Emoji",
  "SFMono-Regular",
  "Liberation Mono",
  "Courier",
  "Cambria",
  "Times",
]

const SYSTEM = new Set(SYSTEM_FAMILIES.map((name) => name.toLowerCase()))

export const familyKey = (name: string): string => name.trim().replace(/\s+/g, " ").toLowerCase()
export const isSystemFamily = (name: string): boolean => SYSTEM.has(familyKey(name))

const lineOf = (text: string, index: number): number => text.slice(0, index).split("\n").length
const blank = (length: number, char: string): string => char.repeat(length)

/** `plain` has comments blanked; `shell` also has the inside of strings and unquoted `url()` blanked, so a delimiter search never lands in them. Same length as `css`. */
function mask(css: string): { plain: string; shell: string } {
  let plain = ""
  let shell = ""
  let i = 0
  while (i < css.length) {
    const char = css[i]!
    if (char === "/" && css[i + 1] === "*") {
      const close = css.indexOf("*/", i + 2)
      const end = close === -1 ? css.length : close + 2
      const gap = css.slice(i, end).replace(/[^\n]/g, " ")
      plain += gap
      shell += gap
      i = end
    } else if (char === "\\") {
      const pair = css.slice(i, i + 2)
      plain += pair
      shell += blank(pair.length, "_")
      i += pair.length
    } else if (char === '"' || char === "'") {
      let j = i + 1
      for (; j < css.length && css[j] !== char; j++) {
        if (css[j] === "\\") j++
        else if (css[j] === "\n") break
      }
      if (css[j] !== char) throw new DiagnosticError(HAMUR_E5705, { line: lineOf(css, i) })
      plain += css.slice(i, j + 1)
      shell += char + blank(j - i - 1, "_") + char
      i = j + 1
    } else if ((char === "u" || char === "U") && /^url\(\s*[^\s"')]/i.test(css.slice(i, i + 40))) {
      const open = css.indexOf("(", i) + 1
      let j = open
      while (j < css.length && css[j] !== ")") j += css[j] === "\\" ? 2 : 1
      j = Math.min(j, css.length)
      plain += css.slice(i, j)
      shell += css.slice(i, open) + blank(j - open, "_")
      i = j
    } else {
      plain += char
      shell += char
      i++
    }
  }
  return { plain, shell }
}

const LEADING = /^@(?:charset|import|layer)(?![\w-])/i

function leadingEnd(shell: string): number {
  let at = 0
  let end = 0
  for (;;) {
    while (at < shell.length && /\s/.test(shell[at]!)) at++
    if (!LEADING.test(shell.slice(at, at + 9))) return end
    const semicolon = shell.indexOf(";", at)
    const brace = shell.indexOf("{", at)
    if (semicolon === -1 || (brace !== -1 && brace < semicolon)) return end
    at = end = semicolon + 1
  }
}

/** Bun's minifier writes `Open Sans` as `Open\ Sans`, so an escape counts as one identifier character. */
const IDENT = /^-{0,2}[A-Za-z_\u0080-￿][\w\u0080-￿-]*$/

function familyList(plain: string, shell: string, from: number, to: number): FamilyUse {
  const names: FamilyName[] = []
  let generic: string | undefined
  let itemStart = from
  let depth = 0
  const item = (start: number, end: number) => {
    while (start < end && /\s/.test(plain[start]!)) start++
    while (end > start && /\s/.test(plain[end - 1]!)) end--
    if (start >= end) return
    generic = undefined
    const text = plain.slice(start, end)
    let name: string | undefined
    if (text[0] === '"' || text[0] === "'") {
      if (text.length > 1 && text.at(-1) === text[0]) name = text.slice(1, -1).replace(/\\(.)/g, "$1")
    } else if (!text.includes("(")) {
      const tokens = text.split(/(?<!\\)\s+/)
      if (tokens.every((token) => IDENT.test(token.replace(/\\./g, "_"))))
        name = tokens.map((token) => token.replace(/\\(.)/g, "$1")).join(" ")
    }
    if (name === undefined || name === "") return
    const key = familyKey(name)
    if (text[0] !== '"' && text[0] !== "'" && (GENERIC.has(key) || CSS_WIDE.has(key))) {
      if (GENERIC.has(key)) generic = key
      return
    }
    names.push({ name, start, end })
  }
  for (let i = from; i < to; i++) {
    const char = shell[i]
    if (char === "(" || char === "[") depth++
    else if (char === ")" || char === "]") depth--
    else if (char === "," && depth === 0) {
      item(itemStart, i)
      itemStart = i + 1
    }
  }
  item(itemStart, to)
  return generic ? { names, generic } : { names }
}

const LENGTH =
  /^[+-]?(?:\d+\.?\d*|\.\d+)(?:px|r?em|ex|ch|cap|ic|r?lh|v[wh]|vmin|vmax|[sld]v(?:w|h|i|b|min|max)|cq(?:w|h|i|b|min|max)|cm|mm|q|in|pt|pc|%)$/i
const SIZE_KEYWORD = /^(?:xx-small|x-small|small|medium|large|x-large|xx-large|xxx-large|larger|smaller)$/i
const SIZE_FUNCTION = /^(?:calc|clamp|min|max)\(/i

const isSize = (token: string): boolean => {
  const size = token.split("/")[0]!
  return LENGTH.test(size) || SIZE_KEYWORD.test(size) || SIZE_FUNCTION.test(size)
}

/** The families of a `font` shorthand: the comma list after the size token and an optional `/ <line-height>`. */
function shorthandFamilies(plain: string, shell: string, from: number, to: number): FamilyUse | undefined {
  const tokens: Array<{ text: string; start: number }> = []
  let depth = 0
  let start = -1
  for (let i = from; i <= to; i++) {
    const char = i < to ? shell[i]! : " "
    if (start === -1 && !/\s/.test(char)) start = i
    if (char === "(") depth++
    else if (char === ")") depth--
    if (start !== -1 && depth === 0 && /\s/.test(char)) {
      tokens.push({ text: shell.slice(start, i), start })
      start = -1
    }
  }
  const size = tokens.findIndex((token) => isSize(token.text))
  if (size === -1) return undefined
  let next = size + 1
  const withLineHeight = tokens[size]!.text.includes("/") && !tokens[size]!.text.endsWith("/")
  if (!withLineHeight && tokens[next]?.text.startsWith("/")) next += tokens[next]!.text === "/" ? 2 : 1
  else if (tokens[size]!.text.endsWith("/")) next += 1
  const first = tokens[next]
  return first ? familyList(plain, shell, first.start, to) : undefined
}

const URL_SOURCE = /(?<![\w-])url\(\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|((?:[^)\\\s]|\\.)*))\s*\)/gi
const METRIC_DESCRIPTORS = new Set(["size-adjust", "ascent-override", "descent-override", "line-gap-override"])

const sourceUrls = (value: string): string[] =>
  [...value.matchAll(URL_SOURCE)]
    .map((match) => (match[1] ?? match[2] ?? match[3]!).replace(/\\(.)/g, "$1"))
    .filter((url) => url !== "")

/** Whether a `unicode-range` holds U+0061; one the browser would drop as invalid counts as no range. */
function holdsLatinA(range: string | undefined): boolean {
  if (range === undefined || range.trim() === "") return true
  for (const token of range.split(",").map((token) => token.trim())) {
    const match = /^u\+([0-9a-f?]{1,6})(?:-([0-9a-f]{1,6}))?$/i.exec(token)
    if (!match) return true
    const low = Number.parseInt(match[1]!.replace(/\?/g, "0"), 16)
    const high = Number.parseInt(match[2] ?? match[1]!.replace(/\?/g, "f"), 16)
    if (low <= 0x61 && 0x61 <= high) return true
  }
  return false
}

interface FaceRule {
  family?: string
  urls: string[]
  weight?: string
  style?: string
  range?: string
  adjusted: boolean
}

const PROPERTY = /^\s*([\w\\-]+)\s*:/
const IMPORTANT = /\s*!\s*important\s*$/i

/** Reads the font families a stylesheet's declarations name and where its leading statements end. Throws on text it cannot read (`unterminated string on line 4`). */
export function scanCss(css: string, options: ScanOptions = {}): CssScan {
  const { plain, shell } = mask(css)
  const custom = options.customProperties ?? "font-prefixed-only"
  const uses: FamilyUse[] = []
  const declared: DeclaredFace[] = []
  const blocks: boolean[] = []
  let face: FaceRule | undefined

  const declaration = (from: number, to: number) => {
    if (blocks.length === 0) return
    const match = PROPERTY.exec(shell.slice(from, to))
    if (!match) return
    const property = match[1]!
    const lower = property.toLowerCase()
    const valueFrom = from + match[0].length
    const valueTo = to - (IMPORTANT.exec(shell.slice(valueFrom, to))?.[0].length ?? 0)
    if (blocks.at(-1)) {
      if (!face) return
      const value = plain.slice(valueFrom, valueTo).trim().replace(/\s+/g, " ").toLowerCase()
      if (lower === "font-family") face.family = familyList(plain, shell, valueFrom, valueTo).names[0]?.name
      else if (lower === "src") face.urls = sourceUrls(plain.slice(valueFrom, valueTo))
      else if (lower === "font-weight") face.weight = value === "normal" ? "400" : value === "bold" ? "700" : value
      else if (lower === "font-style") face.style = value
      else if (lower === "unicode-range") face.range = plain.slice(valueFrom, valueTo)
      else if (METRIC_DESCRIPTORS.has(lower)) face.adjusted = true
      return
    }
    let use: FamilyUse | undefined
    if (lower === "font-family") use = familyList(plain, shell, valueFrom, valueTo)
    else if (lower === "font") use = shorthandFamilies(plain, shell, valueFrom, valueTo)
    else if (
      property.startsWith("--") &&
      (custom === true || (custom === "font-prefixed-only" && lower.startsWith("--font-")))
    )
      use = familyList(plain, shell, valueFrom, valueTo)
    if (use?.names.length) uses.push(use)
  }

  let statement = 0
  let depth = 0
  for (let i = 0; i < shell.length; i++) {
    const char = shell[i]
    if (char === "(" || char === "[") depth++
    else if (char === ")" || char === "]") depth = Math.max(0, depth - 1)
    else if (depth > 0) continue
    else if (char === "{") {
      const isFace = /^\s*@font-face(?![\w-])/i.test(shell.slice(statement, i))
      blocks.push(isFace)
      if (isFace) face = { urls: [], adjusted: false }
      statement = i + 1
    } else if (char === ";") {
      declaration(statement, i)
      statement = i + 1
    } else if (char === "}") {
      declaration(statement, i)
      if (blocks.at(-1) && face) {
        if (face.family !== undefined)
          declared.push({
            family: face.family,
            urls: face.urls,
            ...(face.weight !== undefined ? { weight: face.weight } : {}),
            ...(face.style !== undefined ? { style: face.style } : {}),
            latin: holdsLatinA(face.range),
            adjusted: face.adjusted,
          })
        face = undefined
      }
      blocks.pop()
      statement = i + 1
    }
  }
  return { uses, declared, insertAt: leadingEnd(shell) }
}
