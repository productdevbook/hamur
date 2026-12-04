import type { RichParts } from "../types.ts"

const MAX_ENTRIES = 256

type Out = string | RichParts
export type PluralCase = Out | ((count: string) => Out)

/** The formatter set `f` the compiled messages receive, bound to one locale. */
export interface Formatters {
  n(value: number | bigint | unknown, options?: Intl.NumberFormatOptions): string
  d(value: Date | number | unknown, options?: Intl.DateTimeFormatOptions): string
  p(value: unknown, offset: number, cases: Record<string, PluralCase>, ordinal: boolean): Out
  s(value: unknown, cases: Record<string, Out | (() => Out)>): Out
}

function cached<T>(cache: Map<string, T>, key: string, make: () => T): T {
  let value = cache.get(key)
  if (value === undefined) {
    if (cache.size >= MAX_ENTRIES) cache.clear()
    value = make()
    cache.set(key, value)
  }
  return value
}

const numberFormats = new Map<string, Intl.NumberFormat>()
const dateFormats = new Map<string, Intl.DateTimeFormat>()
const pluralRules = new Map<string, Intl.PluralRules>()

export const numberFormat = (language: string, options: Intl.NumberFormatOptions = {}): Intl.NumberFormat =>
  cached(numberFormats, `${language}\n${JSON.stringify(options)}`, () => new Intl.NumberFormat(language, options))

export const dateFormat = (language: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat =>
  cached(dateFormats, `${language}\n${JSON.stringify(options)}`, () => new Intl.DateTimeFormat(language, options))

export const pluralRule = (language: string, type: Intl.PluralRulesOptions["type"]): Intl.PluralRules =>
  cached(pluralRules, `${language}\n${type}`, () => new Intl.PluralRules(language, { type }))

/** The server's formatted text by `<kind>|<language>|<options>`, then by the value's key (a `Date` by its time, `-0` apart from `0`). */
export type FormattedTexts = Record<string, Record<string, string>>

export interface FormatterTexts {
  read(): FormattedTexts | undefined
  write: boolean
  /** Called on the first write when `read()` has no table yet. */
  create?(): FormattedTexts
}

const keyOf = (value: number | bigint) => (Object.is(value, -0) ? "-0" : String(value))

function recorded(texts: FormatterTexts | undefined, table: string, value: string, make: () => string): string {
  if (!texts) return make()
  const known = texts.read()?.[table]?.[value]
  if (known !== undefined) return known
  const text = make()
  if (texts.write) {
    const all = texts.read() ?? texts.create?.()
    if (all) (all[table] ??= {})[value] = text
  }
  return text
}

const run = <A extends unknown[]>(value: Out | ((...args: A) => Out), ...args: A): Out =>
  typeof value === "function" ? value(...args) : value

/**
 * `Intl` formatters are cached per language and options; `timeZone` is the config's unless a call's options set one.
 * With `texts`, `n`, `d` and the plural category read the server's text first.
 */
export function createFormatters(language: string, timeZone: string, texts?: FormatterTexts): Formatters {
  const f: Formatters = {
    n(value, options) {
      if (typeof value !== "number" && typeof value !== "bigint") return String(value)
      return recorded(texts, `n|${language}|${JSON.stringify(options ?? {})}`, keyOf(value), () =>
        numberFormat(language, options).format(value),
      )
    },
    d(value, options) {
      if (!(value instanceof Date) && typeof value !== "number") return String(value)
      const resolved = { timeZone, ...options }
      const at = value instanceof Date ? value.getTime() : value
      return recorded(texts, `d|${language}|${JSON.stringify(resolved)}`, String(at), () =>
        dateFormat(language, resolved).format(value),
      )
    },
    p(value, offset, cases, ordinal) {
      const count = typeof value === "bigint" ? Number(value) : value
      if (typeof count !== "number" || Number.isNaN(count)) return run(cases.other!, String(value))
      const exact = cases[`=${count}`]
      const shifted = count - offset
      const type = ordinal ? "ordinal" : "cardinal"
      const category =
        exact === undefined
          ? recorded(texts, `p|${language}|${type}`, keyOf(shifted), () => pluralRule(language, type).select(shifted))
          : undefined
      const chosen = exact ?? cases[category!] ?? cases.other!
      return typeof chosen === "function" ? chosen(f.n(shifted)) : chosen
    },
    s: (value, cases) => run(Object.hasOwn(cases, String(value)) ? cases[String(value)]! : cases.other!),
  }
  return f
}
