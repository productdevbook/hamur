import { FUNCTIONS, parseMf2, type Expression, type Message as Mf2Message, type Part } from "../compiler/mf2-parse.ts"
import { MessageSyntaxError, parseMessage, type MessageNode } from "../compiler/parse.ts"
import type { RichNode, RichParts } from "../types.ts"
import type { Formatters } from "./format.ts"
import type { Catalog, Message } from "./messages.ts"

/** A run-time message, parsed: MF1 nodes, or an MF2 message under `syntax: "mf2"`. */
export type ParsedMessage = MessageNode[] | Mf2Message
export type ParsedCatalog = Record<string, ParsedMessage>

export interface ParsedRun {
  /** The messages that parsed, as given. */
  messages: Record<string, string>
  parsed: ParsedCatalog
  /** A message that is not a string or does not parse: its key and the reason, with the column. */
  skipped: { key: string; reason: string }[]
}

type Out = string | RichParts
type Args = Record<string, unknown>

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)

/** Each message of `messages` parsed once; one that fails is skipped with its reason. */
export function parseCatalog(messages: unknown, syntax: "mf1" | "mf2"): ParsedRun {
  const run: ParsedRun = {
    messages: Object.create(null) as Record<string, string>,
    parsed: Object.create(null) as ParsedCatalog,
    skipped: [],
  }
  if (!isRecord(messages)) return run
  for (const [key, source] of Object.entries(messages)) {
    if (typeof source !== "string") {
      run.skipped.push({ key, reason: "a message must be a string" })
      continue
    }
    try {
      run.parsed[key] = syntax === "mf2" ? parseMf2(source) : parseMessage(source)
      run.messages[key] = source
    } catch (error) {
      if (!(error instanceof MessageSyntaxError)) throw error
      run.skipped.push({ key, reason: error.message })
    }
  }
  return run
}

/** The catalog of `parsed` in the compiled modules' shape, each message rendered by walking its nodes. */
export function interpretCatalog(parsed: ParsedCatalog, syntax: "mf1" | "mf2"): Catalog {
  const catalog = Object.create(null) as Catalog
  for (const [key, message] of Object.entries(parsed))
    catalog[key] = syntax === "mf2" ? mf2Message(message as Mf2Message) : mf1Message(message as MessageNode[])
  return catalog
}

function hasTag(nodes: MessageNode[]): boolean {
  return nodes.some(
    (node) =>
      node.type === "tag" ||
      ((node.type === "plural" || node.type === "select") && node.cases.some(({ body }) => hasTag(body))),
  )
}

/** `in` first: the dev translator's Proxy reports a missing argument from its `has` trap. */
const argOf = (a: Args, name: string): unknown =>
  name in a && Object.hasOwn(a, name) && a[name] !== undefined ? a[name] : "{" + name + "}"

const plain = (value: unknown, f: Formatters): string =>
  typeof value === "number" || typeof value === "bigint"
    ? f.n(value)
    : value instanceof Date
      ? f.d(value)
      : String(value)

const scaled = (value: unknown, scale: number): unknown =>
  typeof value === "number" || typeof value === "bigint" ? Number(value) * scale : value

function numberOptions(node: Extract<MessageNode, { type: "number" }>): Intl.NumberFormatOptions {
  if (node.style === "integer") return { maximumFractionDigits: 0 }
  if (node.style === "percent") return { style: "percent" }
  if (node.style === "currency") return { style: "currency", currency: node.currency }
  if (node.style === "skeleton") return (node.options ?? {}) as Intl.NumberFormatOptions
  return {}
}

function mf1Node(node: MessageNode, a: Args, f: Formatters, pound: string | undefined): Out {
  switch (node.type) {
    case "text":
      return node.value
    case "pound":
      return pound ?? "#"
    case "arg":
      return plain(argOf(a, node.name), f)
    case "number": {
      const value = argOf(a, node.name)
      return f.n(node.scale === undefined ? value : scaled(value, node.scale), numberOptions(node))
    }
    case "date":
      return f.d(argOf(a, node.name), node.kind === "date" ? { dateStyle: node.style } : { timeStyle: node.style })
    case "tag":
      return [{ tag: node.name, children: mf1Parts(node.children, a, f, pound) } as RichNode]
    case "select": {
      const cases = Object.create(null) as Record<string, Out | (() => Out)>
      for (const { key, body } of node.cases) cases[key] = allText(body) ?? (() => mf1Render(body, a, f, pound))
      return f.s(argOf(a, node.name), cases)
    }
    case "plural": {
      const cases = Object.create(null) as Record<string, Out | ((count: string) => Out)>
      for (const { key, body } of node.cases)
        cases[key] = allText(body) ?? ((count: string) => mf1Render(body, a, f, count))
      return f.p(argOf(a, node.name), node.offset, cases, node.ordinal)
    }
    default:
      return ""
  }
}

function mf1Parts(nodes: MessageNode[], a: Args, f: Formatters, pound: string | undefined): RichParts {
  return nodes.map((node) => mf1Node(node, a, f, pound)).flat()
}

function mf1Render(nodes: MessageNode[], a: Args, f: Formatters, pound: string | undefined): Out {
  if (hasTag(nodes)) return mf1Parts(nodes, a, f, pound)
  let text = ""
  for (const node of nodes) text += mf1Node(node, a, f, pound) as string
  return text
}

const allText = (nodes: MessageNode[]): string | undefined =>
  nodes.every((node) => node.type === "text")
    ? nodes.map((node) => (node as { value: string }).value).join("")
    : undefined

function mf1Message(nodes: MessageNode[]): Message {
  return allText(nodes) ?? ((a, f) => mf1Render(nodes, a, f, undefined))
}

/** An MF2 resolved value: `x` marks a fallback, `t` is its fallback text, `k` the function, `r` the resolved and `i` the `Intl` options. */
interface Value {
  x?: 1
  t: string
  v?: unknown
  k?: string
  r?: Record<string, unknown>
  i?: Record<string, unknown>
  n?: number
  d?: number
  om?: number | undefined
  fl?: 1 | undefined
}

type OptionValue = string | [unknown]

const literalFallback = (value: string) => "{|" + value.replace(/[\\|]/g, "\\$&") + "|}"

function argument(a: Args, name: string): Value {
  let value = Object.hasOwn(a, name) ? a[name] : undefined
  if (value === undefined) for (const given of Object.keys(a)) if (given.normalize("NFC") === name) value = a[given]
  return value === undefined ? { x: 1, t: "{$" + name + "}" } : { v: value, t: "{$" + name + "}" }
}

const optionValue = (value: Value): unknown => (value.x ? undefined : value.v)

function text(value: Value, f: Formatters): string {
  if (value.x) return value.t
  try {
    const v = value.v
    if (value.k === "number" || value.k === "integer") return f.n(v, value.i as Intl.NumberFormatOptions)
    if (value.k === "datetime" || value.k === "date" || value.k === "time")
      return f.d(value.d, value.i as Intl.DateTimeFormatOptions)
    if (value.k === "string") return v as string
    return plain(v, f)
  } catch {
    return value.t
  }
}

const among =
  (list: string[]) =>
  (value: unknown): string | undefined =>
    list.includes(String(value)) ? String(value) : undefined

function digits(value: unknown, low: number, high: number): number | undefined {
  const given = String(value)
  if (!/^(0|[1-9][0-9]?)$/.test(given)) return undefined
  const number = Number(given)
  return number >= low && number <= high ? number : undefined
}

const NUMBER_LITERAL = /^-?(0|[1-9][0-9]*)(\.[0-9]+)?([eE][+-]?[0-9]+)?$/
const NUMBER_OPTIONS: Record<string, (value: unknown) => unknown> = {
  select: among(["plural", "ordinal", "exact"]),
  signDisplay: among(["auto", "always", "exceptZero", "negative", "never"]),
  useGrouping: among(["auto", "always", "never", "min2"]),
  minimumIntegerDigits: (value) => digits(value, 1, 21),
  minimumFractionDigits: (value) => digits(value, 0, 99),
  maximumFractionDigits: (value) => digits(value, 0, 99),
  minimumSignificantDigits: (value) => digits(value, 1, 21),
  maximumSignificantDigits: (value) => digits(value, 1, 21),
  trailingZeroDisplay: among(["auto", "stripIfInteger"]),
  roundingPriority: among(["auto", "morePrecision", "lessPrecision"]),
  roundingIncrement: (value) =>
    [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000].includes(Number(value))
      ? Number(value)
      : undefined,
  roundingMode: among([
    "ceil",
    "floor",
    "expand",
    "trunc",
    "halfCeil",
    "halfFloor",
    "halfExpand",
    "halfTrunc",
    "halfEven",
  ]),
}
const INTEGER_KEYS = ["select", "signDisplay", "useGrouping", "minimumIntegerDigits", "maximumSignificantDigits"]

function numberValue(fn: string, x: Value | undefined, options: Record<string, OptionValue>, t: string): Value {
  const bad: Value = { x: 1, t }
  if (x === undefined || x.x || x.k === "datetime" || x.k === "date" || x.k === "time") return bad
  let v = x.v
  if (typeof v === "string" && NUMBER_LITERAL.test(v)) v = Number(v)
  if (typeof v !== "number" && typeof v !== "bigint") return bad
  const keys = fn === "integer" ? INTEGER_KEYS : Object.keys(NUMBER_OPTIONS)
  const resolved: Record<string, unknown> = {}
  let noSelect = x.n || 0
  if (x.r) {
    for (const key of keys) if (key !== "select" && x.r[key] !== undefined) resolved[key] = x.r[key]
    if (x.r.select !== undefined) noSelect = 1
  }
  for (const key of keys) {
    if (!Object.hasOwn(options, key)) continue
    const raw = options[key]!
    if (key === "select") {
      if (Array.isArray(raw)) noSelect = 1
      else if (NUMBER_OPTIONS.select!(raw) !== undefined) {
        resolved.select = NUMBER_OPTIONS.select!(raw)
        noSelect = 0
      }
      continue
    }
    const value = NUMBER_OPTIONS[key]!(Array.isArray(raw) ? raw[0] : raw)
    if (value !== undefined) resolved[key] = value
  }
  if (fn === "integer") v = typeof v === "bigint" ? v : Math.trunc(v as number) || 0
  const intl: Record<string, unknown> = {}
  for (const key in resolved)
    if (key !== "select") intl[key] = key === "useGrouping" && resolved[key] === "never" ? false : resolved[key]
  if (fn === "integer") intl.maximumFractionDigits = 0
  return { k: fn, v, r: resolved, i: intl, n: noSelect, t }
}

const DATE_LITERAL =
  /^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])(T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](\.[0-9]{1,3})?(Z|[+-]((0[0-9]|1[0-3]):[0-5][0-9]|14:00))?)?$/

function dateOf(value: unknown): { ms: number; om?: number; fl?: 1 } | undefined {
  if (value instanceof Date) return isNaN(value.getTime()) ? undefined : { ms: value.getTime() }
  if (typeof value === "number") return isFinite(value) ? { ms: value } : undefined
  if (typeof value !== "string" || !DATE_LITERAL.test(value)) return undefined
  const at = value.indexOf("T")
  const date = at < 0 ? value : value.slice(0, at)
  let time = at < 0 ? "00:00:00" : value.slice(at + 1)
  let offset: number | undefined
  const zone = /(Z|[+-][0-9]{2}:[0-9]{2})$/.exec(time)
  if (zone) {
    time = time.slice(0, -zone[1]!.length)
    offset =
      zone[1] === "Z"
        ? 0
        : (zone[1]![0] === "-" ? -1 : 1) * (Number(zone[1]!.slice(1, 3)) * 60 + Number(zone[1]!.slice(4)))
  }
  const ms = Date.parse(date + "T" + time + "Z")
  if (isNaN(ms)) return undefined
  return offset === undefined ? { ms, fl: 1 } : { ms: ms - offset * 60000, om: offset }
}

function knownTo(make: (value: string) => unknown): (value: unknown) => string | undefined {
  return (value) => {
    const given = String(value)
    try {
      make(given)
      return given
    } catch {
      return undefined
    }
  }
}

const DATE_OPTIONS: Record<string, (value: unknown) => unknown> = {
  fields: among([
    "weekday",
    "day-weekday",
    "month-day",
    "month-day-weekday",
    "year-month-day",
    "year-month-day-weekday",
  ]),
  length: among(["long", "medium", "short"]),
  precision: among(["hour", "minute", "second"]),
  timeZoneStyle: among(["long", "short"]),
  timeZone: (value) =>
    String(value) === "input" || String(value) === "UTC"
      ? String(value)
      : knownTo((zone) => new Intl.DateTimeFormat("en", { timeZone: zone }))(value),
  hour12: among(["true", "false"]),
  calendar: knownTo((calendar) => new Intl.DateTimeFormat("en", { calendar })),
}
const DATE_ALIASES: Record<string, string> = { dateFields: "fields", dateLength: "length", timePrecision: "precision" }

function dateValue(fn: string, x: Value | undefined, options: Record<string, OptionValue>, t: string): Value {
  const bad: Value = { x: 1, t }
  if (x === undefined || x.x || x.k === "number" || x.k === "integer") return bad
  const d =
    x.k === "datetime" || x.k === "date" || x.k === "time" ? { ms: x.v as number, om: x.om, fl: x.fl } : dateOf(x.v)
  if (!d) return bad
  const r: Record<string, unknown> = {}
  if (x.r) for (const key of ["timeZone", "hour12", "calendar"]) if (x.r[key] !== undefined) r[key] = x.r[key]
  for (const name of Object.keys(options)) {
    const key = DATE_ALIASES[name] ?? name
    const raw = options[name]!
    const over = key === "timeZone" || key === "hour12" || key === "calendar"
    if (Array.isArray(raw) && !over) continue
    const read = DATE_OPTIONS[key]
    const value = read ? read(Array.isArray(raw) ? raw[0] : raw) : undefined
    if (value !== undefined) r[key] = value
  }
  const i: Record<string, unknown> = {}
  if (fn !== "time") {
    const parts = String(r.fields ?? "year-month-day").split("-")
    const length = r.length ?? "medium"
    if (parts.includes("year")) i.year = length === "short" ? "2-digit" : "numeric"
    if (parts.includes("month")) i.month = length === "long" ? "long" : length === "medium" ? "short" : "numeric"
    if (parts.includes("day")) i.day = "numeric"
    if (parts.includes("weekday")) i.weekday = length === "long" ? "long" : "short"
  }
  if (fn !== "date") {
    const precision = r.precision ?? "minute"
    i.hour = "numeric"
    if (precision !== "hour") i.minute = "2-digit"
    if (precision === "second") i.second = "2-digit"
  }
  if (r.timeZoneStyle) i.timeZoneName = r.timeZoneStyle
  if (r.hour12 !== undefined) i.hour12 = r.hour12 === "true"
  if (r.calendar) i.calendar = r.calendar
  let shown = d.ms
  if (r.timeZone === "UTC") i.timeZone = "UTC"
  else if (r.timeZone === "input") {
    if (d.om !== undefined) {
      i.timeZone = "UTC"
      shown += d.om * 60000
    } else if (d.fl) i.timeZone = "UTC"
  } else if (r.timeZone) i.timeZone = r.timeZone
  else if (d.fl) i.timeZone = "UTC"
  return { k: fn, v: d.ms, om: d.om, fl: d.fl, r, i, d: shown, t }
}

const CATEGORIES: Record<string, Out> = {
  zero: "zero",
  one: "one",
  two: "two",
  few: "few",
  many: "many",
  other: "other",
}

function selectKeys(x: Value, f: Formatters): string[] {
  if (x.x) return []
  if (x.k === "string") return [String(x.v).normalize("NFC")]
  if ((x.k !== "number" && x.k !== "integer") || x.n) return []
  const n = typeof x.v === "bigint" ? Number(x.v) : (x.v as number)
  const select = x.r?.select ?? "plural"
  const keys = [String(n)]
  if (select !== "exact") keys.push(f.p(n, 0, CATEGORIES, select === "ordinal") as string)
  return keys
}

function pick(selectors: string[][], variants: [(string | null)[], () => Out][]): Out {
  let best: (() => Out) | undefined
  let rank: number[] | undefined
  for (const [keys, body] of variants) {
    const ranks: number[] = []
    for (let i = 0; i < selectors.length; i++) {
      const at = keys[i] === null ? selectors[i]!.length : selectors[i]!.indexOf(keys[i]!)
      if (at < 0) break
      ranks.push(at)
    }
    if (ranks.length < selectors.length) continue
    let better = rank === undefined
    for (let i = 0; !better && i < ranks.length && ranks[i]! <= rank![i]!; i++) better = ranks[i]! < rank![i]!
    if (better) {
      rank = ranks
      best = body
    }
  }
  return best ? best() : ""
}

function staticMf2(message: Mf2Message): boolean {
  if (message.declarations.length > 0 || message.matcher) return false
  return message.parts.every(
    (part) =>
      part.type === "text" ||
      (part.type === "expression" && !part.expression.call && part.expression.operand?.kind === "literal"),
  )
}

function mf2Message(message: Mf2Message): Message {
  if (staticMf2(message)) {
    let out = ""
    for (const part of message.parts)
      out +=
        part.type === "text"
          ? part.value
          : part.type === "expression"
            ? (part.expression.operand as { value: string }).value
            : ""
    return out
  }
  return (a, f) => {
    const scope = new Map<string, Value>()
    const ref = (name: string): Value => scope.get(name) ?? argument(a, name)
    const evaluate = ({ operand, call }: Expression): Value | undefined => {
      let x: Value | undefined
      let t = "{:" + (call?.name ?? "") + "}"
      if (operand?.kind === "literal") {
        t = literalFallback(operand.value)
        x = { v: operand.value, t }
      } else if (operand) {
        t = "{$" + operand.name + "}"
        x = ref(operand.name)
      }
      if (!call) return x
      const known = Object.hasOwn(FUNCTIONS, call.name) ? FUNCTIONS[call.name]! : []
      const options = Object.create(null) as Record<string, OptionValue>
      for (const option of call.options) {
        if (known.includes(option.name))
          options[option.name] =
            option.value.kind === "literal" ? option.value.value : [optionValue(ref(option.value.name))]
      }
      if (call.name === "string") return x === undefined || x.x ? { x: 1, t } : { k: "string", v: String(x.v), t }
      if (call.name === "number" || call.name === "integer") return numberValue(call.name, x, options, t)
      if (call.name === "datetime" || call.name === "date" || call.name === "time")
        return dateValue(call.name, x, options, t)
      return { x: 1, t }
    }
    const pattern = (parts: Part[]): Out => {
      const rich = parts.some((part) => part.type === "markup")
      let pieces: (string | RichNode)[] = []
      let literal: string | undefined
      const open: { name: string; pieces: (string | RichNode)[] }[] = []
      const flush = () => {
        if (literal !== undefined) pieces.push(literal)
        literal = undefined
      }
      const closeTop = () => {
        const frame = open.pop()!
        const children = pieces
        pieces = frame.pieces
        pieces.push({ tag: frame.name, children })
      }
      for (const part of parts) {
        if (part.type === "markup") {
          flush()
          if (part.kind === "open") {
            open.push({ name: part.name, pieces })
            pieces = []
          } else if (part.kind === "standalone") pieces.push({ tag: part.name, children: [] })
          else if (open.some((frame) => frame.name === part.name)) {
            while (open[open.length - 1]!.name !== part.name) closeTop()
            closeTop()
          }
        } else if (part.type === "text") literal = (literal ?? "") + part.value
        else {
          const { operand, call } = part.expression
          if (!call && operand?.kind === "literal") literal = (literal ?? "") + operand.value
          else {
            flush()
            pieces.push(text(evaluate(part.expression) ?? { x: 1, t: "{:}" }, f))
          }
        }
      }
      flush()
      while (open.length) closeTop()
      return rich ? pieces : (pieces as string[]).join("")
    }
    for (const declaration of message.declarations) {
      const value = evaluate(declaration.expression) ?? { x: 1 as const, t: "{:}" }
      scope.set(declaration.name, { ...value, t: "{$" + declaration.name + "}" })
    }
    const { matcher } = message
    if (!matcher) return pattern(message.parts)
    const selectors = matcher.selectors.map((selector) => selectKeys(scope.get(selector.name) ?? { x: 1, t: "" }, f))
    return pick(
      selectors,
      matcher.variants.map((variant): [(string | null)[], () => Out] => [
        variant.keys.map((key) => (key === null ? null : key.normalize("NFC"))),
        () => pattern(variant.parts),
      ]),
    )
  }
}
