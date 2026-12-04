import { parseSkeleton } from "./skeleton.ts"

export type MessageNode = TextNode | ArgNode | NumberNode | DateNode | PluralNode | SelectNode | PoundNode | TagNode

export interface TextNode {
  type: "text"
  value: string
}
export interface ArgNode {
  type: "arg"
  name: string
}
export interface NumberNode {
  type: "number"
  name: string
  style: "decimal" | "integer" | "percent" | "currency" | "skeleton"
  currency?: string
  /** `style: "skeleton"`: the `Intl.NumberFormat` options of `::<skeleton>`. */
  options?: Record<string, unknown>
  scale?: number
}
export interface DateNode {
  type: "date"
  name: string
  kind: "date" | "time"
  style: "short" | "medium" | "long" | "full"
}
export interface PluralNode {
  type: "plural"
  name: string
  ordinal: boolean
  offset: number
  cases: { key: string; body: MessageNode[] }[]
}
export interface SelectNode {
  type: "select"
  name: string
  cases: { key: string; body: MessageNode[] }[]
}
export interface PoundNode {
  type: "pound"
}
/** `<b>…</b>`; `<br/>` has no children. */
export interface TagNode {
  type: "tag"
  name: string
  children: MessageNode[]
}

export class MessageSyntaxError extends Error {
  constructor(
    readonly offset: number,
    readonly reason: string,
  ) {
    super(`${reason} (column ${offset + 1})`)
    this.name = "MessageSyntaxError"
  }
}

const PLURAL_CATEGORIES = ["zero", "one", "two", "few", "many", "other"]
const DATE_STYLES = ["short", "medium", "long", "full"]
const EXACT = /^=\d+$/
const OPEN_TAG = /<([A-Za-z][A-Za-z0-9_-]*)(\/?)>/y
const CLOSE_TAG = /<\/([A-Za-z][A-Za-z0-9_-]*)>/y

/** The ICU MessageFormat 1 subset as a node list; throws `MessageSyntaxError` with the 0-based offset of the fault. */
export function parseMessage(source: string): MessageNode[] {
  let i = 0

  const fail = (offset: number, reason: string): never => {
    throw new MessageSyntaxError(offset, reason)
  }
  const skipSpace = () => {
    while (i < source.length && /\s/.test(source[i]!)) i++
  }
  const peek = (pattern: RegExp): RegExpExecArray | null => {
    pattern.lastIndex = i
    return pattern.exec(source)
  }
  const read = (pattern: RegExp): string => {
    pattern.lastIndex = i
    const found = pattern.exec(source)
    if (!found) return ""
    i += found[0].length
    return found[0]
  }

  function nodes(
    closer: boolean,
    openAt: number,
    inPlural: boolean,
    tag?: { name: string; at: number },
  ): MessageNode[] {
    const out: MessageNode[] = []
    let text = ""
    const flush = () => {
      if (text) out.push({ type: "text", value: text })
      text = ""
    }
    while (i < source.length) {
      const c = source[i]!
      if (c === "{") {
        flush()
        out.push(argument(inPlural))
      } else if (c === "}") {
        if (tag) fail(tag.at, "tag <" + tag.name + "> is not closed")
        if (!closer) fail(i, 'unmatched "}"')
        flush()
        return out
      } else if (c === "<" && peek(OPEN_TAG)) {
        const found = peek(OPEN_TAG)!
        flush()
        const at = i
        i += found[0].length
        const name = found[1]!
        out.push({ type: "tag", name, children: found[2] ? [] : nodes(closer, openAt, inPlural, { name, at }) })
      } else if (c === "<" && peek(CLOSE_TAG)) {
        const found = peek(CLOSE_TAG)!
        if (!tag) fail(i, "closing tag </" + found[1] + "> has no opening tag")
        if (found[1] !== tag!.name) fail(tag!.at, "tag <" + tag!.name + "> is not closed")
        flush()
        i += found[0].length
        return out
      } else if (c === "#" && inPlural) {
        flush()
        out.push({ type: "pound" })
        i++
      } else if (c === "'") {
        const next = source[i + 1]
        if (next === "'") {
          text += "'"
          i += 2
        } else if (next === "{" || next === "}" || (next === "#" && inPlural)) {
          i++
          while (i < source.length) {
            if (source[i] === "'") {
              if (source[i + 1] === "'") {
                text += "'"
                i += 2
                continue
              }
              i++
              break
            }
            text += source[i++]
          }
        } else {
          text += c
          i++
        }
      } else {
        text += c
        i++
      }
    }
    if (tag) fail(tag.at, "tag <" + tag.name + "> is not closed")
    if (closer) fail(openAt, 'unclosed "{"')
    flush()
    return out
  }

  function argument(inPlural: boolean): MessageNode {
    const openAt = i++
    skipSpace()
    const name = read(/[^\s,{}]+/y)
    if (!name) fail(i, i >= source.length ? 'unclosed "{"' : "expected an argument name")
    skipSpace()
    if (i >= source.length) fail(openAt, 'unclosed "{"')
    if (source[i] === "}") {
      i++
      return { type: "arg", name }
    }
    if (source[i] !== ",") fail(i, `expected "," or "}" after "${name}"`)
    i++
    skipSpace()
    const typeAt = i
    const type = read(/[A-Za-z]+/y)
    if (!type) fail(i, i >= source.length ? 'unclosed "{"' : "expected an argument type")
    skipSpace()
    if (type === "number" || type === "date" || type === "time") return simple(name, type, openAt)
    if (type === "plural" || type === "selectordinal" || type === "select") {
      if (i >= source.length) fail(openAt, 'unclosed "{"')
      if (source[i] !== ",") fail(i, `expected "," after "${type}"`)
      i++
      return choice(name, type, openAt, inPlural)
    }
    return fail(typeAt, `unknown argument type "${type}"`)
  }

  function simple(name: string, type: "number" | "date" | "time", openAt: number): MessageNode {
    let style = ""
    let styleAt = i
    if (source[i] === ",") {
      i++
      skipSpace()
      styleAt = i
      style = read(/[^}]*/y).trim()
    }
    if (source[i] !== "}") fail(openAt, 'unclosed "{"')
    i++
    if (type === "number") {
      if (style === "") return { type: "number", name, style: "decimal" }
      if (style === "integer" || style === "percent") return { type: "number", name, style }
      if (style.startsWith("::")) {
        const currency = /^::currency\/([A-Za-z]{3})$/.exec(style)
        if (currency) return { type: "number", name, style: "currency", currency: currency[1]!.toUpperCase() }
        const { options, scale } = parseSkeleton(style.slice(2), styleAt + 2)
        return scale === undefined
          ? { type: "number", name, style: "skeleton", options }
          : { type: "number", name, style: "skeleton", options, scale }
      }
      return fail(styleAt, `unknown number style "${style}"`)
    }
    if (style !== "" && !DATE_STYLES.includes(style)) fail(styleAt, `unknown ${type} style "${style}"`)
    return { type: "date", name, kind: type, style: (style || "medium") as DateNode["style"] }
  }

  function choice(
    name: string,
    type: "plural" | "selectordinal" | "select",
    openAt: number,
    inPlural: boolean,
  ): MessageNode {
    const cases: { key: string; body: MessageNode[] }[] = []
    const seen = new Set<string>()
    let offset = 0
    while (true) {
      skipSpace()
      if (i >= source.length) fail(openAt, 'unclosed "{"')
      if (source[i] === "}") {
        i++
        break
      }
      const keyAt = i
      if (source.startsWith("offset:", i)) {
        if (type !== "plural") fail(i, '"offset" is only valid in a plural')
        i += 7
        skipSpace()
        const digits = read(/\d+/y)
        if (!digits) fail(i, "offset must be an integer")
        offset = Number(digits)
        continue
      }
      const key = read(/[^\s{}]+/y)
      if (!key) fail(i, "expected a case key")
      if (type !== "select" && !EXACT.test(key) && !PLURAL_CATEGORIES.includes(key)) {
        fail(keyAt, `"${key}" is not a plural case; use =<integer>, zero, one, two, few, many or other`)
      }
      if (seen.has(key)) fail(keyAt, `duplicate case "${key}"`)
      seen.add(key)
      skipSpace()
      if (source[i] !== "{") fail(i, `expected "{" after case "${key}"`)
      const bodyAt = i++
      const body = nodes(true, bodyAt, type !== "select" || inPlural)
      i++
      cases.push({ key, body })
    }
    if (!seen.has("other")) fail(openAt, `${type} needs an "other" case`)
    return type === "select"
      ? { type: "select", name, cases }
      : { type: "plural", name, ordinal: type === "selectordinal", offset, cases }
  }

  return nodes(false, 0, false)
}
